import { AudioQuality, MusicProvider, OnlinePlaylist, ProviderConfig, Track } from '../types/music';

function mapNeteaseSong(s: any): Track | null {
  if (!s || !s.id) return null;
  return {
    id: `netease:${s.id}`,
    source: 'netease',
    sourceId: String(s.id),
    title: s.name || '未知曲目',
    artist: Array.isArray(s.ar) ? s.ar.map((a: any) => a.name).filter(Boolean).join(' / ') : '未知艺术家',
    album: s.al?.name || '网易云音乐',
    duration: Math.round((s.dt || 0) / 1000),
    cover: s.al?.picUrl ? `${s.al.picUrl}?param=500y500` : undefined,
    format: 'NCM',
  };
}

export const neteaseProvider: MusicProvider & {
  getAudioUrlWithQuality: (
    track: Track,
    config: ProviderConfig,
    quality: AudioQuality
  ) => Promise<{ url: string | null; quality: string | null }>;
  getUserPlaylists: (config: ProviderConfig) => Promise<{ ok: boolean; playlists: OnlinePlaylist[]; message?: string }>;
  getPlaylistTracks: (playlistId: string, config: ProviderConfig) => Promise<Track[]>;
} = {
  id: 'netease',
  name: '网易云音乐',

  async testConnection(config: ProviderConfig) {
    if (!window.auraAPI?.netease) {
      return { ok: false, message: '内置网易云引擎仅在桌面端可用' };
    }
    const cookie = config.netease.cookie?.trim();
    if (!cookie) {
      return { ok: true, message: '内置网易云引擎已就绪（点击下方扫码登录即可同步歌单与听会员曲目）' };
    }
    const res = await window.auraAPI.netease.loginStatus(cookie);
    if (!res.ok) return { ok: false, message: res.message || '校验登录状态失败' };
    if (res.isLogin) {
      const vip = res.vipType && res.vipType > 0 ? '（黑胶 VIP）' : '';
      return { ok: true, message: `已登录网易云音乐：${res.nickname || res.userId}${vip}` };
    }
    return { ok: false, message: '当前网易云 Cookie 已失效，请重新扫码登录' };
  },

  async search(keyword: string, config: ProviderConfig): Promise<Track[]> {
    if (!keyword.trim() || !window.auraAPI?.netease) return [];
    const res = await window.auraAPI.netease.search(keyword.trim(), config.netease.cookie?.trim());
    if (!res.ok || !Array.isArray(res.list)) return [];
    return res.list.map(mapNeteaseSong).filter((x): x is Track => x !== null);
  },

  async getAudioUrl(track: Track, config: ProviderConfig): Promise<string | null> {
    const r = await this.getAudioUrlWithQuality(track, config, 'flac');
    return r.url;
  },

  async getAudioUrlWithQuality(track: Track, config: ProviderConfig, quality: AudioQuality) {
    if (!track.sourceId || !window.auraAPI?.netease) return { url: null, quality: null };
    const res = await window.auraAPI.netease.songUrl(track.sourceId, config.netease.cookie?.trim(), quality);
    return { url: res.ok && res.url ? res.url : null, quality: res.quality || null };
  },

  async getLyrics(track: Track, config: ProviderConfig): Promise<string | null> {
    if (!track.sourceId || !window.auraAPI?.netease) return null;
    const res = await window.auraAPI.netease.lyric(track.sourceId, config.netease.cookie?.trim());
    return res.ok && res.lyric ? res.lyric : null;
  },

  async getUserPlaylists(config: ProviderConfig) {
    if (!window.auraAPI?.netease) return { ok: false, playlists: [], message: '仅桌面端支持' };
    return window.auraAPI.netease.userPlaylists(config.netease.cookie?.trim());
  },

  async getPlaylistTracks(playlistId: string, config: ProviderConfig): Promise<Track[]> {
    if (!window.auraAPI?.netease) return [];
    const res = await window.auraAPI.netease.playlistTracks(playlistId, config.netease.cookie?.trim());
    if (!res.ok || !Array.isArray(res.songs)) return [];
    return res.songs.map(mapNeteaseSong).filter((x): x is Track => x !== null);
  },
};
