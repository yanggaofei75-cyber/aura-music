import { AudioQuality, MusicProvider, OnlinePlaylist, ProviderConfig, Track } from '../types/music';

function mapQQSong(s: any): Track | null {
  if (!s || !(s.mid || s.songmid)) return null;
  const mid = String(s.mid || s.songmid);
  const albumMid = s.album?.mid || s.albummid;
  const cover = albumMid
    ? `https://y.gtimg.cn/music/photo_new/T002R300x300M000${albumMid}.jpg`
    : undefined;
  return {
    id: `qqmusic:${mid}`,
    source: 'qqmusic',
    sourceId: mid,
    title: String(s.name || s.songname || '未知曲目').replace(/<\/?em>/g, ''),
    artist: Array.isArray(s.singer)
      ? s.singer.map((a: any) => a.name).filter(Boolean).join(' / ')
      : '未知艺术家',
    album: s.album?.name || s.albumname || 'QQ 音乐',
    duration: Number(s.interval || 0),
    cover,
    format: 'QQ',
  };
}

export const qqMusicProvider: MusicProvider & {
  getAudioUrlWithQuality: (
    track: Track,
    config: ProviderConfig,
    quality: AudioQuality
  ) => Promise<{ url: string | null; quality: string | null }>;
  getUserPlaylists: (config: ProviderConfig) => Promise<{ ok: boolean; playlists: OnlinePlaylist[]; message?: string }>;
  getPlaylistTracks: (playlistId: string, config: ProviderConfig) => Promise<Track[]>;
  getRecommendTracks: (type: number, config: ProviderConfig) => Promise<Track[]>;
} = {
  id: 'qqmusic',
  name: 'QQ 音乐',

  async testConnection(config: ProviderConfig) {
    if (!window.auraAPI?.qq) {
      return { ok: false, message: '内置 QQ 音乐引擎仅在桌面端可用' };
    }
    const cookie = config.qqmusic.cookie?.trim();
    if (!cookie) {
      return {
        ok: true,
        message: '内置 QQ 音乐引擎已就绪（未登录账号，可搜索与试听；点击下方扫码登录即可播放 VIP / 无损曲目）',
      };
    }
    const res = await window.auraAPI.qq.loginStatus(cookie);
    if (!res.ok) {
      return { ok: false, message: res.message || '校验登录状态失败' };
    }
    if (res.data?.isLogin) {
      const nick = res.data.nickname || res.data.uin || '已登录用户';
      const vipTag = res.data.vip?.vipStatus === 'vip' ? '（绿钻 VIP）' : '';
      return { ok: true, message: `已登录 QQ 音乐：${nick}${vipTag}` };
    }
    return { ok: false, message: '当前 Cookie 已失效或未登录，请重新扫码登录' };
  },

  async search(keyword: string, config: ProviderConfig): Promise<Track[]> {
    if (!keyword.trim() || !window.auraAPI?.qq) return [];
    const res = await window.auraAPI.qq.search(keyword.trim(), config.qqmusic.cookie?.trim());
    if (!res.ok || !Array.isArray(res.list)) return [];
    return res.list.map(mapQQSong).filter((x): x is Track => x !== null);
  },

  async getAudioUrl(track: Track, config: ProviderConfig): Promise<string | null> {
    const r = await this.getAudioUrlWithQuality(track, config, 'flac');
    return r.url;
  },

  async getAudioUrlWithQuality(track: Track, config: ProviderConfig, quality: AudioQuality) {
    if (!track.sourceId || !window.auraAPI?.qq) return { url: null, quality: null };
    const res = await window.auraAPI.qq.songUrl(track.sourceId, config.qqmusic.cookie?.trim(), quality);
    return { url: res.ok && res.url ? res.url : null, quality: res.quality || null };
  },

  async getLyrics(track: Track, config: ProviderConfig): Promise<string | null> {
    if (!track.sourceId || !window.auraAPI?.qq) return null;
    const res = await window.auraAPI.qq.lyric(track.sourceId, config.qqmusic.cookie?.trim());
    return res.ok && res.lyric ? res.lyric : null;
  },

  async getUserPlaylists(config: ProviderConfig) {
    if (!window.auraAPI?.qq) return { ok: false, playlists: [], message: '仅桌面端支持' };
    return window.auraAPI.qq.userPlaylists(config.qqmusic.cookie?.trim());
  },

  async getPlaylistTracks(playlistId: string, config: ProviderConfig): Promise<Track[]> {
    if (!window.auraAPI?.qq) return [];
    const res = await window.auraAPI.qq.playlistTracks(playlistId, config.qqmusic.cookie?.trim());
    if (!res.ok || !Array.isArray(res.songs)) return [];
    return res.songs.map(mapQQSong).filter((x): x is Track => x !== null);
  },

  async getRecommendTracks(type: number, config: ProviderConfig): Promise<Track[]> {
    if (!window.auraAPI?.qq) return [];
    const res = await window.auraAPI.qq.recommend(type, config.qqmusic.cookie?.trim());
    if (!res.ok || !Array.isArray(res.songs)) return [];
    return res.songs.map(mapQQSong).filter((x): x is Track => x !== null);
  },
};
