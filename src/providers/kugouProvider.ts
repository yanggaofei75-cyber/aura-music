import { AudioQuality, MusicProvider, ProviderConfig, Track } from '../types/music';

export const kugouProvider: MusicProvider & {
  getAudioUrlWithQuality: (
    track: Track,
    config: ProviderConfig,
    quality: AudioQuality
  ) => Promise<{ url: string | null; quality: string | null; cover?: string; error?: string | null }>;
} = {
  id: 'kugou',
  name: '酷狗音乐',

  async testConnection(config: ProviderConfig) {
    if (!window.auraAPI?.kugou) return { ok: false, message: '仅桌面端可用' };
    const base = config.kugou.apiBaseUrl?.trim();
    if (base) {
      const r = await window.auraAPI.request({ url: `${base.replace(/\/+$/, '')}/login/qr/key` });
      if (r.ok) {
        return { ok: true, message: `已连通自托管 KuGouMusicApi (${base})，支持 VIP 曲目播放` };
      }
      return { ok: false, message: `自托管 KuGouMusicApi (${base}) 未响应，将回退使用内置公开引擎` };
    }
    const res = await window.auraAPI.kugou.search('晴天');
    return res.ok
      ? { ok: true, message: '内置酷狗公开搜索与歌词引擎已就绪（VIP 付费曲目可配置本地 KuGouMusicApi 或 Cookie）' }
      : { ok: false, message: '酷狗接口连接异常' };
  },

  async search(keyword: string): Promise<Track[]> {
    if (!keyword.trim() || !window.auraAPI?.kugou) return [];
    const res = await window.auraAPI.kugou.search(keyword.trim());
    if (!res.ok || !Array.isArray(res.list)) return [];

    return res.list
      .filter((s: any) => s && s.hash)
      .map((s: any) => ({
        id: `kugou:${s.hash}`,
        source: 'kugou' as const,
        sourceId: String(s.hash),
        title: String(s.songname || s.filename || '未知曲目').replace(/<\/?em>/g, ''),
        artist: String(s.singername || '未知艺术家').replace(/<\/?em>/g, ''),
        album: s.album_name || '酷狗音乐',
        duration: Number(s.duration || 0),
        format: s.sqhash ? 'SQ' : 'KG',
      }));
  },

  async getAudioUrl(track: Track, config: ProviderConfig) {
    const r = await this.getAudioUrlWithQuality(track, config, '320');
    return r.url;
  },

  async getAudioUrlWithQuality(track: Track, config: ProviderConfig) {
    if (!track.sourceId || !window.auraAPI?.kugou) return { url: null, quality: null };
    const res = await window.auraAPI.kugou.songInfo({
      hash: track.sourceId,
      apiBaseUrl: config.kugou.apiBaseUrl,
      cookie: config.kugou.cookie,
    });
    return {
      url: res.ok && res.url ? res.url : null,
      quality: res.quality || null,
      cover: res.cover,
      error: res.error,
    };
  },

  async getLyrics(track: Track): Promise<string | null> {
    if (!track.sourceId || !window.auraAPI?.kugou) return null;
    const res = await window.auraAPI.kugou.lyric(track.sourceId, track.duration);
    return res.ok && res.lyric ? res.lyric : null;
  },
};
