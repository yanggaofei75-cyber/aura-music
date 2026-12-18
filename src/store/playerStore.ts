import { AppSettings, ProviderConfig, Track } from '../types/music';

const KEYS = {
  tracks: 'aura.local.tracks.v1',
  favorites: 'aura.favorites.v1',
  providers: 'aura.providers.v1',
  volume: 'aura.volume.v1',
  settings: 'aura.settings.v2',
};

export const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export const EQ_PRESETS: Record<string, { label: string; gains: number[] }> = {
  flat: { label: '纯净原声', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  bass: { label: '澎湃低音', gains: [6, 5, 4, 2, 0, 0, 1, 2, 3, 2] },
  vocal: { label: '通透人声', gains: [-2, -1, 0, 2, 4, 4, 3, 2, 0, -1] },
  night: { label: '深夜氛围', gains: [3, 2, 1, 0, -1, 0, 2, 3, 2, 1] },
  electronic: { label: '电子脉动', gains: [5, 4, 2, 0, -1, 1, 3, 4, 5, 4] },
  cinema: { label: '影院环绕', gains: [4, 3, 1, 1, 2, 1, 2, 4, 5, 4] },
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  lang: 'zh',
  autoLaunch: false,
  autoResume: false,
  preventSleep: false,
  fadeEnabled: true,
  fadeDurationMs: 450,
  replayGain: false,
  quality: 'flac',
  outputDeviceId: '',
  ambientChrome: true,
  ambientIntensity: 0.72,
  lyricFontSize: 'lg',
  lyricAlign: 'left',
  defaultStage: 'cover',
  hotkeysEnabled: true,
  eq: {
    enabled: false,
    preset: 'flat',
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
};

export const DEFAULT_PROVIDER_CONFIG: ProviderConfig = {
  netease: {
    enabled: true,
    apiBaseUrl: '',
    cookie: '',
  },
  qqmusic: {
    enabled: true,
    apiBaseUrl: '',
    cookie: '',
  },
  apple: {
    enabled: true,
    country: 'HK',
    userToken: '',
  },
  kugou: {
    enabled: true,
    apiBaseUrl: '',
    cookie: '',
  },
  kuwo: {
    enabled: true,
    cookie: '',
  },
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      eq: {
        ...DEFAULT_SETTINGS.eq,
        ...(parsed.eq || {}),
        gains:
          Array.isArray(parsed.eq?.gains) && parsed.eq.gains.length === 10
            ? parsed.eq.gains
            : DEFAULT_SETTINGS.eq.gains,
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: AppSettings) {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export function loadLocalTracks(): Track[] {
  try {
    const raw = localStorage.getItem(KEYS.tracks);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalTracks(tracks: Track[]) {
  try {
    localStorage.setItem(KEYS.tracks, JSON.stringify(tracks.slice(0, 200)));
  } catch {
    try {
      const slim = tracks.slice(0, 200).map(({ cover: _c, ...rest }) => rest);
      localStorage.setItem(KEYS.tracks, JSON.stringify(slim));
    } catch {
      // ignore
    }
  }
}

export function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(KEYS.favorites);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(ids: string[]) {
  try {
    localStorage.setItem(KEYS.favorites, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadProviderConfig(): ProviderConfig {
  try {
    const raw = localStorage.getItem(KEYS.providers);
    if (!raw) return DEFAULT_PROVIDER_CONFIG;
    const parsed = JSON.parse(raw);
    return {
      netease: { ...DEFAULT_PROVIDER_CONFIG.netease, ...(parsed.netease || {}) },
      qqmusic: { ...DEFAULT_PROVIDER_CONFIG.qqmusic, ...(parsed.qqmusic || {}) },
      apple: { ...DEFAULT_PROVIDER_CONFIG.apple, ...(parsed.apple || {}) },
      kugou: { ...DEFAULT_PROVIDER_CONFIG.kugou, ...(parsed.kugou || {}) },
      kuwo: { ...DEFAULT_PROVIDER_CONFIG.kuwo, ...(parsed.kuwo || {}) },
    };
  } catch {
    return DEFAULT_PROVIDER_CONFIG;
  }
}

export function saveProviderConfig(cfg: ProviderConfig) {
  try {
    localStorage.setItem(KEYS.providers, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadVolume(): number {
  try {
    const v = parseFloat(localStorage.getItem(KEYS.volume) || '0.8');
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.8;
  } catch {
    return 0.8;
  }
}

export function saveVolume(v: number) {
  try {
    localStorage.setItem(KEYS.volume, String(v));
  } catch {
    // ignore
  }
}

export function clearAppCache() {
  localStorage.removeItem(KEYS.tracks);
}
