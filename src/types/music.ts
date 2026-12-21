export type MusicSource = 'local' | 'netease' | 'qqmusic' | 'apple' | 'kugou' | 'kuwo';

export type AudioQuality = 'flac' | '320' | '128';

export type StageMode = 'cover' | 'vinyl' | 'wave';

export type ThemeMode = 'dark' | 'light';

export type Lang = 'zh' | 'en';

export interface OnlinePlaylist {
  id: string;
  source: 'qqmusic' | 'netease';
  name: string;
  cover?: string;
  trackCount: number;
}

export interface Track {
  id: string;
  source: MusicSource;
  sourceId?: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // 秒
  cover?: string;
  audioUrl?: string;
  previewUrl?: string;
  matchedFrom?: string;
  filePath?: string;
  lrc?: string;
  format?: string;
  bitrate?: number;
  lossless?: boolean;
}

export interface ProviderConfig {
  netease: {
    enabled: boolean;
    apiBaseUrl: string;
    cookie: string;
  };
  qqmusic: {
    enabled: boolean;
    apiBaseUrl: string;
    cookie: string;
  };
  apple: {
    enabled: boolean;
    country: 'HK' | 'US' | 'CN' | 'JP';
    userToken: string;
  };
  kugou: {
    enabled: boolean;
    apiBaseUrl: string;
    cookie: string;
  };
  kuwo: {
    enabled: boolean;
    cookie: string;
  };
}

export interface EqSettings {
  enabled: boolean;
  preset: string;
  /** 10 段增益（dB，范围 -12 到 +12）：32, 64, 125, 250, 500, 1k, 2k, 4k, 8k, 16k */
  gains: number[];
}

export interface AppSettings {
  // 外观主题与语言
  theme: ThemeMode;
  lang: Lang;
  // 常规与启动
  autoLaunch: boolean;
  autoResume: boolean;
  preventSleep: boolean;
  // 播放与音频
  fadeEnabled: boolean;
  fadeDurationMs: number;
  replayGain: boolean;
  quality: AudioQuality;
  outputDeviceId: string; // '' 表示系统默认
  // 歌词与视觉
  ambientChrome: boolean; // 上下栏随专辑封面颜色同步
  ambientIntensity: number; // 0.3 ~ 1.0
  lyricFontSize: 'sm' | 'md' | 'lg';
  lyricAlign: 'left' | 'center';
  defaultStage: StageMode;
  // 快捷键
  hotkeysEnabled: boolean;
  // 10 段均衡器
  eq: EqSettings;
}

export type PlayMode = 'sequence' | 'single' | 'shuffle';

export interface LrcWord {
  text: string;
  start: number; // 秒
  duration: number; // 秒
}

export interface LrcLine {
  time: number;
  endTime?: number;
  text: string;
  trans?: string;
  words?: LrcWord[];
}

export interface Palette {
  primary: string;
  secondary: string;
  tertiary: string;
}

export interface MusicProvider {
  readonly id: MusicSource;
  readonly name: string;
  testConnection(config: ProviderConfig): Promise<{ ok: boolean; message: string }>;
  search(keyword: string, config: ProviderConfig): Promise<Track[]>;
  getAudioUrl(track: Track, config: ProviderConfig): Promise<string | null>;
  getLyrics(track: Track, config: ProviderConfig): Promise<string | null>;
}

declare global {
  interface Window {
    auraAPI?: {
      minimize: () => void;
      toggleMaximize: () => void;
      close: () => void;
      setFullscreen: (flag: boolean) => void;
      onMaximizedChanged: (cb: (isMax: boolean) => void) => () => void;
      onFullscreenChanged: (cb: (isFull: boolean) => void) => () => void;
      updatePlaybackState: (payload: { isPlaying: boolean; title?: string; artist?: string }) => void;
      onMediaControl: (cb: (action: 'prev' | 'toggle' | 'next') => void) => () => void;
      platform?: string;
      setAutoLaunch: (enabled: boolean) => Promise<boolean>;
      getAutoLaunch: () => Promise<boolean>;
      setPreventSleep: (enabled: boolean) => Promise<boolean>;
      openExternal: (url: string) => Promise<void>;
      pickFolder: () => Promise<{ folder: string | null; tracks: Track[] }>;
      pickFiles: () => Promise<Track[]>;
      importPaths?: (paths: string[]) => Promise<Track[]>;
      getPathForFile?: (file: File) => string;
      request: (payload: {
        url: string;
        method?: string;
        headers?: Record<string, string>;
        body?: string;
      }) => Promise<{ ok: boolean; status: number; json: any; text: string }>;
      qq: {
        recommend: (type?: number, cookie?: string) => Promise<{ ok: boolean; songs: any[]; message?: string }>;
        search: (keyword: string, cookie?: string) => Promise<{ ok: boolean; list: any[]; message?: string }>;
        songUrl: (
          mid: string,
          cookie?: string,
          quality?: AudioQuality
        ) => Promise<{ ok: boolean; url: string | null; quality: string | null }>;
        lyric: (mid: string, cookie?: string) => Promise<{ ok: boolean; lyric: string | null }>;
        userPlaylists: (
          cookie?: string
        ) => Promise<{ ok: boolean; playlists: OnlinePlaylist[]; message?: string }>;
        playlistTracks: (
          id: string,
          cookie?: string
        ) => Promise<{ ok: boolean; songs: any[]; message?: string }>;
        qrCreate: (type: 'qq' | 'wx') => Promise<{ ok: boolean; data?: any; message?: string }>;
        qrCheck: (payload: {
          type: 'qq' | 'wx';
          qrsig?: string;
          ptqrtoken?: string | number;
          uuid?: string;
          guid?: string;
        }) => Promise<{ ok: boolean; data?: any; message?: string }>;
        loginStatus: (cookie?: string) => Promise<{ ok: boolean; data?: any; message?: string }>;
      };
      netease: {
        search: (keyword: string, cookie?: string) => Promise<{ ok: boolean; list: any[]; message?: string }>;
        songUrl: (
          id: string,
          cookie?: string,
          quality?: AudioQuality
        ) => Promise<{ ok: boolean; url: string | null; quality: string | null }>;
        lyric: (id: string, cookie?: string) => Promise<{ ok: boolean; lyric: string | null }>;
        userPlaylists: (
          cookie?: string
        ) => Promise<{ ok: boolean; playlists: OnlinePlaylist[]; message?: string }>;
        playlistTracks: (
          id: string,
          cookie?: string
        ) => Promise<{ ok: boolean; songs: any[]; message?: string }>;
        qrCreate: () => Promise<{ ok: boolean; key?: string; qrimg?: string; message?: string }>;
        qrCheck: (
          key: string
        ) => Promise<{ ok: boolean; code?: number; message?: string; cookie?: string }>;
        loginStatus: (
          cookie?: string
        ) => Promise<{ ok: boolean; isLogin?: boolean; nickname?: string; userId?: number; vipType?: number; message?: string }>;
      };
      apple: {
        search: (keyword: string, country?: string) => Promise<{ ok: boolean; list: any[]; message?: string }>;
        lyric: (title: string, artist: string, duration?: number) => Promise<{ ok: boolean; lyric: string | null }>;
      };
      kugou: {
        search: (keyword: string) => Promise<{ ok: boolean; list: any[]; message?: string }>;
        songInfo: (payload: {
          hash: string;
          albumId?: string;
          apiBaseUrl?: string;
          cookie?: string;
        }) => Promise<{ ok: boolean; url: string | null; cover?: string; quality?: string | null; error?: string | null }>;
        lyric: (hash: string, duration?: number) => Promise<{ ok: boolean; lyric: string | null }>;
      };
      kuwo: {
        search: (keyword: string) => Promise<{ ok: boolean; list: any[]; message?: string }>;
        songUrl: (
          rid: string,
          quality?: AudioQuality,
          cookie?: string
        ) => Promise<{ ok: boolean; url: string | null; quality: string | null }>;
        lyric: (title: string, artist: string, duration?: number) => Promise<{ ok: boolean; lyric: string | null }>;
      };
    };
  }
}
