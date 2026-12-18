import { AudioQuality, MusicProvider, ProviderConfig, Track } from '../types/music';
import { qqMusicProvider } from './qqMusicProvider';
import { neteaseProvider } from './neteaseProvider';
import { kuwoProvider } from './kuwoProvider';
import { kugouProvider } from './kugouProvider';

function norm(s: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]|（.*?）|【.*?】/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .trim();
}

// 计算候选曲目与 Apple Music 原曲目的匹配度（歌名 + 歌手 + 时长高度一致优先，拒绝错配翻唱/DJ版）
function scoreCandidate(target: Track, cand: Track): number {
  let score = 0;
  const tTitle = norm(target.title);
  const cTitle = norm(cand.title);
  if (!cTitle) return -999;

  if (cTitle === tTitle) score += 60;
  else if (cTitle.includes(tTitle) || tTitle.includes(cTitle)) score += 35;
  else return -100;

  const tArtist = norm(target.artist);
  const cArtist = norm(cand.artist);
  if (tArtist && cArtist) {
    if (cArtist === tArtist || cArtist.includes(tArtist) || tArtist.includes(cArtist)) {
      score += 45;
    } else {
      // 多歌手拆分命中任意主唱
      const tokens = target.artist
        .split(/[/,&、feat\.ft\.]+/i)
        .map(norm)
        .filter((x) => x.length > 1);
      if (tokens.some((tk) => cArtist.includes(tk))) score += 30;
      else score -= 20;
    }
  }

  // 时长一致性权重（排除 30s 片段或长度相差过大的 Remix）
  if (target.duration > 40 && cand.duration > 40) {
    const diff = Math.abs(target.duration - cand.duration);
    if (diff <= 3) score += 40;
    else if (diff <= 8) score += 25;
    else if (diff <= 18) score += 8;
    else score -= 35;
  }

  return score;
}

export const appleProvider: MusicProvider & {
  getAudioUrlWithQuality: (
    track: Track,
    config: ProviderConfig,
    quality: AudioQuality
  ) => Promise<{
    url: string | null;
    quality: string | null;
    cover?: string;
    lrc?: string;
    duration?: number;
    matchedFrom?: string;
  }>;
} = {
  id: 'apple',
  name: 'Apple Music',

  async testConnection(config: ProviderConfig) {
    if (!window.auraAPI?.apple) return { ok: false, message: '仅桌面端可用' };
    const res = await window.auraAPI.apple.search('Coldplay', config.apple.country);
    if (res.ok && res.list.length > 0) {
      return {
        ok: true,
        message: `Apple Music (${config.apple.country} 区) 已连通 · 已启用自动跨源匹配完整无损音源与逐字歌词`,
      };
    }
    return { ok: false, message: '连接 Apple Music 目录失败，请检查网络或代理' };
  },

  async search(keyword: string, config: ProviderConfig): Promise<Track[]> {
    if (!keyword.trim() || !window.auraAPI?.apple) return [];
    const res = await window.auraAPI.apple.search(keyword.trim(), config.apple.country);
    if (!res.ok || !Array.isArray(res.list)) return [];

    return res.list
      .filter((s: any) => s && s.trackId)
      .map((s: any) => {
        const cover = s.artworkUrl100
          ? String(s.artworkUrl100).replace('100x100bb', '600x600bb')
          : undefined;
        return {
          id: `apple:${s.trackId}`,
          source: 'apple' as const,
          sourceId: String(s.trackId),
          title: s.trackName || 'Unknown Track',
          artist: s.artistName || 'Unknown Artist',
          album: s.collectionName || 'Apple Music',
          duration: Math.round((s.trackTimeMillis || 0) / 1000),
          cover,
          // audioUrl 留空，以便点击播放时自动触发跨源完整版无损匹配；previewUrl 作为兜底
          previewUrl: s.previewUrl || undefined,
          format: 'APPLE',
        };
      });
  },

  async getAudioUrl(track: Track, config: ProviderConfig) {
    const r = await this.getAudioUrlWithQuality(track, config, 'flac');
    return r.url;
  },

  async getAudioUrlWithQuality(track: Track, config: ProviderConfig, quality: AudioQuality) {
    const query = `${track.title} ${track.artist}`.trim();

    // 按账号登录态动态排定跨源匹配优先级：已登录的会员平台优先拿 SQ 无损 + 逐字歌词
    const hasQQ = Boolean(config.qqmusic.cookie?.trim());
    const hasNcm = Boolean(config.netease.cookie?.trim());

    const pipeline: Array<{
      label: string;
      provider: typeof qqMusicProvider | typeof neteaseProvider | typeof kuwoProvider | typeof kugouProvider;
    }> = [];

    if (hasQQ) pipeline.push({ label: 'QQ 音乐', provider: qqMusicProvider });
    if (hasNcm) pipeline.push({ label: '网易云', provider: neteaseProvider });
    pipeline.push({ label: '酷我', provider: kuwoProvider });
    if (!hasQQ) pipeline.push({ label: 'QQ 音乐', provider: qqMusicProvider });
    if (!hasNcm) pipeline.push({ label: '网易云', provider: neteaseProvider });
    pipeline.push({ label: '酷狗', provider: kugouProvider });

    for (const step of pipeline) {
      try {
        const candidates = await step.provider.search(query, config);
        if (!candidates || candidates.length === 0) continue;

        const ranked = candidates
          .map((c) => ({ c, s: scoreCandidate(track, c) }))
          .filter((x) => x.s >= 45)
          .sort((a, b) => b.s - a.s)
          .slice(0, 2);

        for (const { c } of ranked) {
          const streamRes = await step.provider.getAudioUrlWithQuality(c, config, quality);
          // 跳过 30 秒试听流（quality === 'try'），继续寻找真正完整版
          if (streamRes?.url && streamRes.quality !== 'try') {
            const lrc = (await step.provider.getLyrics(c, config)) || undefined;
            return {
              url: streamRes.url,
              quality: streamRes.quality || '320',
              lrc,
              duration: c.duration || track.duration,
              matchedFrom: step.label,
            };
          }
        }
      } catch {
        // 单个源超时或异常时无缝尝试下一个源
      }
    }

    // 所有完整源均未命中时，兜底回退到 Apple Music 官方 256kbps AAC 试听流
    if (track.previewUrl) {
      return {
        url: track.previewUrl,
        quality: 'try',
        matchedFrom: 'Apple 试听',
      };
    }

    return { url: null, quality: null };
  },

  async getLyrics(track: Track): Promise<string | null> {
    if (!window.auraAPI?.apple) return null;
    const res = await window.auraAPI.apple.lyric(track.title, track.artist, track.duration);
    return res.ok && res.lyric ? res.lyric : null;
  },
};
