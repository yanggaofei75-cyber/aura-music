import { contextBridge, ipcRenderer, webUtils } from 'electron';

export interface NetResponse {
  ok: boolean;
  status: number;
  json: any;
  text: string;
}

contextBridge.exposeInMainWorld('auraAPI', {
  platform: process.platform,
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  close: () => ipcRenderer.send('window:close'),
  setFullscreen: (flag: boolean) => ipcRenderer.send('window:set-fullscreen', flag),
  setAutoLaunch: (enabled: boolean) => ipcRenderer.invoke('app:set-auto-launch', enabled),
  getAutoLaunch: () => ipcRenderer.invoke('app:get-auto-launch'),
  setPreventSleep: (enabled: boolean) => ipcRenderer.invoke('app:set-prevent-sleep', enabled),
  openExternal: (url: string) => ipcRenderer.invoke('app:open-external', url),
  onMaximizedChanged: (cb: (isMax: boolean) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, val: boolean) => cb(val);
    ipcRenderer.on('window:maximized-changed', listener);
    return () => ipcRenderer.removeListener('window:maximized-changed', listener);
  },
  onFullscreenChanged: (cb: (isFull: boolean) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, val: boolean) => cb(val);
    ipcRenderer.on('window:fullscreen-changed', listener);
    return () => ipcRenderer.removeListener('window:fullscreen-changed', listener);
  },
  updatePlaybackState: (payload: { isPlaying: boolean; title?: string; artist?: string }) =>
    ipcRenderer.send('media:playback-state', payload),
  onMediaControl: (cb: (action: 'prev' | 'toggle' | 'next') => void) => {
    const listener = (_e: Electron.IpcRendererEvent, action: 'prev' | 'toggle' | 'next') => cb(action);
    ipcRenderer.on('media:control', listener);
    return () => ipcRenderer.removeListener('media:control', listener);
  },
  pickFolder: () => ipcRenderer.invoke('local:pick-folder'),
  pickFiles: () => ipcRenderer.invoke('local:pick-files'),
  importPaths: (paths: string[]) => ipcRenderer.invoke('local:import-paths', paths),
  getPathForFile: (file: File) => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },
  request: (payload: {
    url: string;
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  }): Promise<NetResponse> => ipcRenderer.invoke('net:request', payload),
  qq: {
    recommend: (type = 5, cookie?: string) => ipcRenderer.invoke('qq:recommend', { type, cookie }),
    search: (keyword: string, cookie?: string) => ipcRenderer.invoke('qq:search', { keyword, cookie }),
    songUrl: (mid: string, cookie?: string, quality?: 'flac' | '320' | '128') =>
      ipcRenderer.invoke('qq:song-url', { mid, cookie, quality }),
    lyric: (mid: string, cookie?: string) => ipcRenderer.invoke('qq:lyric', { mid, cookie }),
    userPlaylists: (cookie?: string) => ipcRenderer.invoke('qq:user-playlists', { cookie }),
    playlistTracks: (id: string, cookie?: string) => ipcRenderer.invoke('qq:playlist-tracks', { id, cookie }),
    qrCreate: (type: 'qq' | 'wx') => ipcRenderer.invoke('qq:qr-create', { type }),
    qrCheck: (payload: {
      type: 'qq' | 'wx';
      qrsig?: string;
      ptqrtoken?: string | number;
      uuid?: string;
      guid?: string;
    }) => ipcRenderer.invoke('qq:qr-check', payload),
    loginStatus: (cookie?: string) => ipcRenderer.invoke('qq:login-status', { cookie }),
  },
  netease: {
    search: (keyword: string, cookie?: string) => ipcRenderer.invoke('netease:search', { keyword, cookie }),
    songUrl: (id: string, cookie?: string, quality?: 'flac' | '320' | '128') =>
      ipcRenderer.invoke('netease:song-url', { id, cookie, quality }),
    lyric: (id: string, cookie?: string) => ipcRenderer.invoke('netease:lyric', { id, cookie }),
    userPlaylists: (cookie?: string) => ipcRenderer.invoke('netease:user-playlists', { cookie }),
    playlistTracks: (id: string, cookie?: string) =>
      ipcRenderer.invoke('netease:playlist-tracks', { id, cookie }),
    qrCreate: () => ipcRenderer.invoke('netease:qr-create'),
    qrCheck: (key: string) => ipcRenderer.invoke('netease:qr-check', { key }),
    loginStatus: (cookie?: string) => ipcRenderer.invoke('netease:login-status', { cookie }),
  },
  apple: {
    search: (keyword: string, country?: string) => ipcRenderer.invoke('apple:search', { keyword, country }),
    lyric: (title: string, artist: string, duration?: number) =>
      ipcRenderer.invoke('apple:lyric', { title, artist, duration }),
  },
  kugou: {
    search: (keyword: string) => ipcRenderer.invoke('kugou:search', { keyword }),
    songInfo: (payload: { hash: string; albumId?: string; apiBaseUrl?: string; cookie?: string }) =>
      ipcRenderer.invoke('kugou:song-info', payload),
    lyric: (hash: string, duration?: number) => ipcRenderer.invoke('kugou:lyric', { hash, duration }),
  },
  kuwo: {
    search: (keyword: string) => ipcRenderer.invoke('kuwo:search', { keyword }),
    songUrl: (rid: string, quality?: 'flac' | '320' | '128', cookie?: string) =>
      ipcRenderer.invoke('kuwo:song-url', { rid, quality, cookie }),
    lyric: (title: string, artist: string, duration?: number) =>
      ipcRenderer.invoke('kuwo:lyric', { title, artist, duration }),
  },
});
