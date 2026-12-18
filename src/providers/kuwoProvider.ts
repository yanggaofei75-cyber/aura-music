import { AudioQuality, MusicProvider, ProviderConfig, Track } from '../types/music';

export const kuwoProvider: MusicProvider & {
  getAudioUrlWithQuality: (
    track: Track,
    config: ProviderConfig,
    quality: AudioQuality
  ) => Promise<{ url: string | null; quality: string | null; cover?: string }>;
} = {
  id: 'kuwo',
  name: '酷我音乐',

  async testConnection() {
    if (!window.auraAPI?.kuwo) return { ok: false, message: '仅桌面端可用' };
    const res = await window.auraAPI.kuwo.search('晴天');
    return res.ok && res.list.length > 0
      ? { ok: true, message: '内置酷我音乐引擎已连通（支持搜索、高清封面、320K 直链与同步歌词）' }
      : { ok: false, message: '酷我音乐接口连接失败' };
  },

  async search(keyword: string): Promise<Track[]> {
    if (!keyword.trim() || !window.auraAPI?.kuwo) return [];
    const res = await window.auraAPI.kuwo.search(keyword.trim());
    if (!res.ok || !Array.isArray(res.list)) return [];

    return res.list
      .filter((s: any) => s && (s.DC_TARGETID || s.MUSICRID))
      .map((s: any) => {
        const rid = String(s.DC_TARGETID || String(s.MUSICRID || '').replace('MUSIC_', ''));
        const picShort = s.web_albumpic_short || '';
        const cover = picShort
          ? `https://img2.kuwo.cn/star/albumcover/${String(picShort).replace(/^120\//, '500/')}`
          : undefined;
        return {
          id: `kuwo:${rid}`,
          source: 'kuwo' as const,
          sourceId: rid,
          title: String(s.SONGNAME || s.NAME || '未知曲目').replace(/&nbsp;/g, ' '),
          artist: String(s.ARTIST || '未知艺术家').replace(/&nbsp;/g, ' '),
          album: String(s.ALBUM || '酷我音乐').replace(/&nbsp;/g, ' '),
          duration: Number(s.DURATION || 0),
          cover,
          format: 'KW',
        };
      });
  },

  async getAudioUrl(track: Track, config: ProviderConfig) {
    const r = await this.getAudioUrlWithQuality(track, config, '320');
    return r.url;
  },

  async getAudioUrlWithQuality(track: Track, config: ProviderConfig, quality: AudioQuality) {
    if (!track.sourceId || !window.auraAPI?.kuwo) return { url: null, quality: null };
    const res = await window.auraAPI.kuwo.songUrl(track.sourceId, quality, config.kuwo.cookie);
    return { url: res.ok && res.url ? res.url : null, quality: res.quality || null };
  },

  async getLyrics(track: Track): Promise<string | null> {
    if (!window.auraAPI?.kuwo) return null;
    const res = await window.auraAPI.kuwo.lyric(track.title, track.artist, track.duration);
    return res.ok && res.lyric ? res.lyric : null;
  },
};
