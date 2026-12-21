import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppSettings, AudioQuality, OnlinePlaylist, Palette, PlayMode, ProviderConfig, Track } from './types/music';
import {
  clearAppCache,
  EQ_FREQUENCIES,
  loadFavorites,
  loadLocalTracks,
  loadProviderConfig,
  loadSettings,
  loadVolume,
  saveFavorites,
  saveLocalTracks,
  saveProviderConfig,
  saveSettings,
  saveVolume,
} from './store/playerStore';
import { DEFAULT_PALETTE, extractPalette, withAlpha } from './utils/colorExtractor';
import { getDict } from './i18n/translations';
import { neteaseProvider } from './providers/neteaseProvider';
import { qqMusicProvider } from './providers/qqMusicProvider';
import { appleProvider } from './providers/appleProvider';
import { kugouProvider } from './providers/kugouProvider';
import { kuwoProvider } from './providers/kuwoProvider';
import { TitleBar } from './components/TitleBar';
import { SplashScreen } from './components/SplashScreen';
import { NavTab, Sidebar } from './components/Sidebar';
import { ExploreView } from './components/ExploreView';
import { NowPlayingStage } from './components/NowPlayingStage';
import { LibraryView } from './components/LibraryView';
import { SearchView } from './components/SearchView';
import { PlayerBar } from './components/PlayerBar';
import { ImmersiveView } from './components/ImmersiveView';
import { SettingsTab, SettingsView } from './components/SettingsView';
import { QueueDrawer } from './components/QueueDrawer';
import { ContextMenuState, TrackContextMenu } from './components/TrackContextMenu';
import { QuickSearchModal } from './components/QuickSearchModal';
import { UploadCloud } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('explore');
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [splashKey, setSplashKey] = useState<number>(0);
  const [stageVisible, setStageVisible] = useState<boolean>(true);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('accounts');

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [localTracks, setLocalTracks] = useState<Track[]>(() => loadLocalTracks());
  const [favoritesList, setFavoritesList] = useState<string[]>(() => loadFavorites());
  const [providerConfig, setProviderConfig] = useState<ProviderConfig>(() => loadProviderConfig());

  const [onlinePlaylists, setOnlinePlaylists] = useState<OnlinePlaylist[]>([]);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const [selectedPlaylist, setSelectedPlaylist] = useState<OnlinePlaylist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<Track[]>([]);
  const [playlistTracksLoading, setPlaylistTracksLoading] = useState(false);

  const [queue, setQueue] = useState<Track[]>(() => loadLocalTracks());
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [bufferedTime, setBufferedTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState<number>(() => loadVolume());
  const [muted, setMuted] = useState(false);
  const [playMode, setPlayMode] = useState<PlayMode>('sequence');
  const [actualQuality, setActualQuality] = useState<string | null>(null);

  const [palette, setPalette] = useState<Palette>(DEFAULT_PALETTE);
  const [immersiveOpen, setImmersiveOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const playReqIdRef = useRef(0);
  const dragDepthRef = useRef(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const eqFiltersRef = useRef<BiquadFilterNode[]>([]);
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  const fadeGainRef = useRef<GainNode | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const t = getDict(settings.lang);
  const favoritesSet = useMemo(() => new Set(favoritesList), [favoritesList]);
  const qqLoggedIn = Boolean(providerConfig.qqmusic.cookie?.trim());
  const neteaseLoggedIn = Boolean(providerConfig.netease.cookie?.trim());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  // 同步 HTML data-theme 与全局专辑光谱 CSS 变量（让侧栏、主画布、按钮、占位框全部跟随专辑变色）
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    const isLight = settings.theme === 'light';
    const k = settings.ambientChrome ? settings.ambientIntensity : 0.25;

    root.style.setProperty('--aura-accent-1', palette.primary);
    root.style.setProperty('--aura-accent-2', palette.tertiary);
    root.style.setProperty('--aura-accent-glow', withAlpha(palette.primary, isLight ? 0.16 : 0.22));
    root.style.setProperty('--aura-tint-strong', withAlpha(palette.primary, (isLight ? 0.1 : 0.14) * k));
    root.style.setProperty('--aura-tint-soft', withAlpha(palette.primary, (isLight ? 0.06 : 0.09) * k));
    root.style.setProperty('--aura-tint-card', withAlpha(palette.primary, (isLight ? 0.05 : 0.07) * k));
    root.style.setProperty('--aura-tint-border', withAlpha(palette.primary, isLight ? 0.14 : 0.18));
  }, [palette, settings.theme, settings.ambientChrome, settings.ambientIntensity]);

  useEffect(() => {
    window.auraAPI?.setPreventSleep(settings.preventSleep);
    return window.auraAPI?.onFullscreenChanged((val) => {
      setIsFullscreen(val);
      if (val) setImmersiveOpen(true);
    });
  }, []);

  useEffect(() => {
    const audio = audioRef.current as any;
    if (audio && typeof audio.setSinkId === 'function') {
      audio.setSinkId(settings.outputDeviceId || '').catch(() => {});
    }
  }, [settings.outputDeviceId]);

  useEffect(() => {
    const filters = eqFiltersRef.current;
    if (filters.length !== 10) return;
    filters.forEach((f, idx) => {
      f.gain.value = settings.eq.enabled ? settings.eq.gains[idx] ?? 0 : 0;
    });
  }, [settings.eq]);

  useEffect(() => {
    const comp = compressorRef.current;
    if (!comp) return;
    if (settings.replayGain) {
      comp.threshold.value = -20;
      comp.ratio.value = 6;
      comp.attack.value = 0.005;
      comp.release.value = 0.2;
    } else {
      comp.threshold.value = 0;
      comp.ratio.value = 1;
    }
  }, [settings.replayGain]);

  const toggleFullscreen = useCallback(() => {
    const next = !isFullscreen;
    if (next) setImmersiveOpen(true);
    window.auraAPI?.setFullscreen(next);
  }, [isFullscreen]);

  const refreshAllPlaylists = useCallback(
    async (cfg = providerConfig) => {
      const hasQQ = Boolean(cfg.qqmusic.cookie?.trim());
      const hasNcm = Boolean(cfg.netease.cookie?.trim());
      if (!hasQQ && !hasNcm) {
        setOnlinePlaylists([]);
        return;
      }
      setPlaylistsLoading(true);
      try {
        const merged: OnlinePlaylist[] = [];
        if (hasQQ) {
          const r = await qqMusicProvider.getUserPlaylists(cfg);
          if (r.ok) merged.push(...r.playlists);
        }
        if (hasNcm) {
          const r = await neteaseProvider.getUserPlaylists(cfg);
          if (r.ok) merged.push(...r.playlists);
        }
        setOnlinePlaylists(merged);
      } finally {
        setPlaylistsLoading(false);
      }
    },
    [providerConfig]
  );

  useEffect(() => {
    refreshAllPlaylists(providerConfig);
  }, [providerConfig.qqmusic.cookie, providerConfig.netease.cookie]);

  const handleSelectPlaylist = async (pl: OnlinePlaylist) => {
    setSelectedPlaylist(pl);
    setActiveTab('playlist');
    setImmersiveOpen(false);
    // 切换歌单时若尚未播放歌曲，也可以顺手让界面先吸取歌单封面的主色调！
    if (!currentTrack && pl.cover) {
      extractPalette(pl.cover).then(setPalette);
    }
    setPlaylistTracksLoading(true);
    try {
      const tracks =
        pl.source === 'qqmusic'
          ? await qqMusicProvider.getPlaylistTracks(pl.id, providerConfig)
          : await neteaseProvider.getPlaylistTracks(pl.id, providerConfig);
      setPlaylistTracks(tracks);
    } finally {
      setPlaylistTracksLoading(false);
    }
  };

  const ensureAudioGraph = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audioCtxRef.current) {
      const ctx = new AudioContext();
      const source = ctx.createMediaElementSource(audio);

      const filters = EQ_FREQUENCIES.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = 1.4;
        f.gain.value = settings.eq.enabled ? settings.eq.gains[idx] ?? 0 : 0;
        return f;
      });
      eqFiltersRef.current = filters;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = settings.replayGain ? -20 : 0;
      comp.ratio.value = settings.replayGain ? 6 : 1;
      compressorRef.current = comp;

      const fadeGain = ctx.createGain();
      fadeGain.gain.value = 1;
      fadeGainRef.current = fadeGain;

      const node = ctx.createAnalyser();
      node.fftSize = 256;
      node.smoothingTimeConstant = 0.82;

      let prev: AudioNode = source;
      for (const f of filters) {
        prev.connect(f);
        prev = f;
      }
      prev.connect(comp);
      comp.connect(fadeGain);
      fadeGain.connect(node);
      node.connect(ctx.destination);

      audioCtxRef.current = ctx;
      setAnalyser(node);
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
  }, [settings.eq, settings.replayGain]);

  const fadeInAudio = useCallback(() => {
    const ctx = audioCtxRef.current;
    const gain = fadeGainRef.current;
    if (!ctx || !gain) return;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    if (settings.fadeEnabled) {
      gain.gain.setValueAtTime(0.02, now);
      gain.gain.linearRampToValueAtTime(1, now + settings.fadeDurationMs / 1000);
    } else {
      gain.gain.setValueAtTime(1, now);
    }
  }, [settings.fadeEnabled, settings.fadeDurationMs]);

  useEffect(() => {
    let active = true;
    if (currentTrack?.cover) {
      extractPalette(currentTrack.cover).then((p) => {
        if (active) setPalette(p);
      });
    }
    return () => {
      active = false;
    };
  }, [currentTrack?.cover]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
    saveVolume(volume);
  }, [volume, muted]);

  // 智能按需高帧率同步：仅在沉浸歌词页开启高频 rAF 驱动逐字流光；普通浏览页按 250ms 低耗同步，彻底消除全树重渲染卡顿
  useEffect(() => {
    if (!isPlaying || !immersiveOpen) return;
    let raf = 0;
    const tick = () => {
      if (audioRef.current && !audioRef.current.paused) {
        setCurrentTime(audioRef.current.currentTime);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, immersiveOpen]);

  const playTrack = useCallback(
    async (track: Track, list?: Track[], overrideQuality?: AudioQuality, startAt = 0) => {
      const reqId = ++playReqIdRef.current;
      if (list && list.length > 0) setQueue(list);
      else {
        setQueue((prev) => (prev.some((x) => x.id === track.id) ? prev : [...prev, track]));
      }
      setCurrentTrack(track);
      setCurrentTime(startAt);
      setBufferedTime(0);
      setDuration(track.duration || 0);
      setActualQuality(null);
      setIsLoading(true);

      let playUrl = overrideQuality ? undefined : track.audioUrl;
      let resolvedTrack = track;
      const targetQ = overrideQuality || settings.quality;

      if (track.source !== 'local') {
        const providerMap = {
          qqmusic: qqMusicProvider,
          netease: neteaseProvider,
          apple: appleProvider,
          kugou: kugouProvider,
          kuwo: kuwoProvider,
        } as const;
        const provider = providerMap[track.source];

        let fetchedCover: string | undefined;
        let fetchedQuality: string | null = null;
        let fetchedLrc: string | undefined;
        let fetchedDuration: number | undefined;
        let matchedFrom: string | undefined;

        if (!playUrl) {
          const res: any = await provider.getAudioUrlWithQuality(track, providerConfig, targetQ);
          if (reqId !== playReqIdRef.current) return;
          if (!res.url) {
            const reason =
              res.error === '需要付费'
                ? settings.lang === 'en'
                  ? `"${track.title}" requires VIP on KuGou`
                  : `《${track.title}》为酷狗 VIP 曲目，可在设置中配置 KuGouMusicApi 或切换 QQ/酷我音源播放`
                : settings.lang === 'en'
                  ? `Cannot stream "${track.title}". Check account login.`
                  : `无法获取《${track.title}》播放地址，请检查账号登录或尝试其他音源`;
            showToast(reason);
            setIsPlaying(false);
            setIsLoading(false);
            return;
          }
          playUrl = res.url;
          fetchedQuality = res.quality || null;
          fetchedCover = res.cover;
          fetchedLrc = res.lrc;
          fetchedDuration = res.duration;
          matchedFrom = res.matchedFrom;

          if (track.source === 'apple' && matchedFrom) {
            const qTag = fetchedQuality === 'flac' ? 'SQ 无损' : fetchedQuality === '320' ? 'HQ 320K' : fetchedQuality?.toUpperCase() || '';
            showToast(
              fetchedQuality === 'try'
                ? settings.lang === 'en'
                  ? 'Playing Apple Music 30s preview (no full match found)'
                  : '未匹配到完整音源，当前播放 Apple Music 官方试听片段'
                : settings.lang === 'en'
                  ? `Matched full track via ${matchedFrom} (${qTag})`
                  : `已自动跨源匹配完整版（${matchedFrom}${qTag ? ' · ' + qTag : ''}）`
            );
          }
        }

        setActualQuality(fetchedQuality);
        const lrc =
          track.lrc || fetchedLrc || (await provider.getLyrics(track, providerConfig)) || undefined;
        if (reqId !== playReqIdRef.current) return;
        resolvedTrack = {
          ...track,
          audioUrl: playUrl,
          cover: track.cover || fetchedCover,
          duration: fetchedDuration || track.duration,
          matchedFrom,
          lrc,
          lossless: fetchedQuality === 'flac' || track.lossless,
        };
        setCurrentTrack(resolvedTrack);
      }

      if (!playUrl || !audioRef.current) {
        if (reqId === playReqIdRef.current) setIsLoading(false);
        return;
      }
      ensureAudioGraph();
      audioRef.current.src = playUrl;
      if (startAt > 0) audioRef.current.currentTime = startAt;
      fadeInAudio();
      audioRef.current.play().then(
        () => {
          if (reqId !== playReqIdRef.current) return;
          setIsPlaying(true);
          setIsLoading(false);
        },
        () => {
          if (reqId !== playReqIdRef.current) return;
          setIsPlaying(false);
          setIsLoading(false);
          showToast(settings.lang === 'en' ? 'Playback failed' : `播放《${track.title}》失败`);
        }
      );
    },
    [ensureAudioGraph, fadeInAudio, providerConfig, settings.lang, settings.quality, showToast]
  );

  const handleChangeQuality = useCallback(
    (q: AudioQuality) => {
      updateSettings({ quality: q });
      const label = q === 'flac' ? 'SQ FLAC' : q === '320' ? 'HQ 320K' : '128K';
      showToast(settings.lang === 'en' ? `Quality: ${label}` : `已切换音质偏好：${label}`);
      if (currentTrack && currentTrack.source !== 'local') {
        const resumeAt = audioRef.current?.currentTime || 0;
        playTrack({ ...currentTrack, audioUrl: undefined }, undefined, q, resumeAt);
      }
    },
    [currentTrack, playTrack, settings.lang, showToast, updateSettings]
  );

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentTrack) {
      if (queue.length > 0) playTrack(queue[0], queue);
      return;
    }
    ensureAudioGraph();
    if (isPlaying) {
      if (settings.fadeEnabled && audioCtxRef.current && fadeGainRef.current) {
        const now = audioCtxRef.current.currentTime;
        fadeGainRef.current.gain.cancelScheduledValues(now);
        fadeGainRef.current.gain.setValueAtTime(fadeGainRef.current.gain.value, now);
        fadeGainRef.current.gain.linearRampToValueAtTime(0.01, now + 0.22);
        setTimeout(() => {
          audio.pause();
          setIsPlaying(false);
        }, 210);
      } else {
        audio.pause();
        setIsPlaying(false);
      }
    } else {
      fadeInAudio();
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }, [currentTrack, ensureAudioGraph, fadeInAudio, isPlaying, playTrack, queue, settings.fadeEnabled]);

  const handleNext = useCallback(() => {
    if (queue.length === 0) return;
    const idx = currentTrack ? queue.findIndex((tr) => tr.id === currentTrack.id) : -1;
    let nextIdx = 0;
    if (playMode === 'shuffle' && queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * queue.length);
      } while (nextIdx === idx);
    } else {
      nextIdx = idx >= 0 ? (idx + 1) % queue.length : 0;
    }
    playTrack(queue[nextIdx]);
  }, [currentTrack, playMode, playTrack, queue]);

  const handlePrev = useCallback(() => {
    if (queue.length === 0) return;
    const idx = currentTrack ? queue.findIndex((tr) => tr.id === currentTrack.id) : 0;
    const prevIdx = (idx - 1 + queue.length) % queue.length;
    playTrack(queue[prevIdx]);
  }, [currentTrack, playTrack, queue]);

  const handleSeek = useCallback((sec: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = sec;
    setCurrentTime(sec);
  }, []);

  // 同步 Windows 任务栏悬停小播放器按钮状态 + 系统媒体中心 (SMTC)
  useEffect(() => {
    window.auraAPI?.updatePlaybackState({
      isPlaying,
      title: currentTrack?.title,
      artist: currentTrack?.artist,
    });

    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      if (currentTrack) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: currentTrack.album,
          artwork: currentTrack.cover ? [{ src: currentTrack.cover }] : [],
        });
      }
    }
  }, [isPlaying, currentTrack]);

  useEffect(() => {
    const unsub = window.auraAPI?.onMediaControl((action) => {
      if (action === 'toggle') handleTogglePlay();
      else if (action === 'prev') handlePrev();
      else if (action === 'next') handleNext();
    });

    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => handleTogglePlay());
      navigator.mediaSession.setActionHandler('pause', () => handleTogglePlay());
      navigator.mediaSession.setActionHandler('previoustrack', () => handlePrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => handleNext());
    }

    return () => {
      unsub?.();
    };
  }, [handleNext, handlePrev, handleTogglePlay]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((v) => !v);
        return;
      }
      if (!settings.hotkeysEnabled) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight' && audioRef.current) {
        handleSeek(Math.min(duration, audioRef.current.currentTime + 5));
      } else if (e.code === 'ArrowLeft' && audioRef.current) {
        handleSeek(Math.max(0, audioRef.current.currentTime - 5));
      } else if (e.code === 'KeyF' && currentTrack) {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.code === 'KeyM') {
        setMuted((m) => !m);
      } else if (e.code === 'Escape' && isFullscreen) {
        window.auraAPI?.setFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTrack, duration, handleSeek, handleTogglePlay, isFullscreen, settings.hotkeysEnabled, toggleFullscreen]);

  const handlePlayNextInQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        const filtered = prev.filter((x) => x.id !== track.id);
        const idx = currentTrack ? filtered.findIndex((x) => x.id === currentTrack.id) : -1;
        if (idx >= 0) {
          filtered.splice(idx + 1, 0, track);
          return filtered;
        }
        return [track, ...filtered];
      });
      showToast(settings.lang === 'en' ? `Queued next: ${track.title}` : `已设为下一首播放：《${track.title}》`);
    },
    [currentTrack, settings.lang, showToast]
  );

  const handleAddToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => (prev.some((x) => x.id === track.id) ? prev : [...prev, track]));
      showToast(settings.lang === 'en' ? `Added to queue: ${track.title}` : `已加入队列：《${track.title}》`);
    },
    [settings.lang, showToast]
  );

  const handleRemoveFromQueue = useCallback((id: string) => {
    setQueue((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const handleClearQueue = useCallback(() => {
    setQueue(currentTrack ? [currentTrack] : []);
  }, [currentTrack]);

  const handleReorderQueue = useCallback((fromIdx: number, toIdx: number) => {
    setQueue((prev) => {
      if (fromIdx < 0 || toIdx < 0 || fromIdx >= prev.length || toIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  }, []);

  const handleTrackContextMenu = useCallback(
    (e: React.MouseEvent, track: Track, list?: Track[]) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenu({ x: e.clientX, y: e.clientY, track, list });
    },
    []
  );

  const mergeLocalTracks = useCallback(
    (incoming: Track[]) => {
      if (incoming.length === 0) return;
      setLocalTracks((prev) => {
        const map = new Map<string, Track>();
        for (const tr of prev) map.set(tr.id, tr);
        for (const tr of incoming) map.set(tr.id, tr);
        const merged = Array.from(map.values());
        saveLocalTracks(merged);
        return merged;
      });
      // 若尚未播放，吸取新导入曲目的封面色
      const withCover = incoming.find((x) => x.cover);
      if (!currentTrack && withCover?.cover) {
        extractPalette(withCover.cover).then(setPalette);
      }
      showToast(
        settings.lang === 'en'
          ? `Imported ${incoming.length} local tracks`
          : `已成功导入 ${incoming.length} 首本地曲目`
      );
    },
    [currentTrack, settings.lang, showToast]
  );

  const handleImportFolder = async () => {
    const res = await window.auraAPI?.pickFolder();
    if (res?.tracks && res.tracks.length > 0) {
      mergeLocalTracks(res.tracks);
      setActiveTab('library');
    } else if (res?.folder) {
      showToast(settings.lang === 'en' ? 'No supported audio files found' : '所选文件夹中未发现支持的音频文件');
    }
  };

  const handleImportFiles = async () => {
    const tracks = await window.auraAPI?.pickFiles();
    if (tracks && tracks.length > 0) {
      mergeLocalTracks(tracks);
      setActiveTab('library');
    }
  };

  const handleToggleFavorite = (id: string) => {
    setFavoritesList((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveFavorites(next);
      return next;
    });
  };

  const openSettingsAt = (sub: SettingsTab) => {
    setImmersiveOpen(false);
    setSettingsTab(sub);
    setActiveTab('settings');
  };

  const favoriteTracks = useMemo(() => {
    const pool = [...localTracks, ...playlistTracks];
    const map = new Map<string, Track>();
    for (const tr of pool) {
      if (favoritesSet.has(tr.id)) map.set(tr.id, tr);
    }
    return Array.from(map.values());
  }, [localTracks, playlistTracks, favoritesSet]);

  const quickSearchPool = useMemo(() => {
    const map = new Map<string, Track>();
    for (const tr of [...queue, ...localTracks, ...playlistTracks]) {
      if (!map.has(tr.id)) map.set(tr.id, tr);
    }
    return Array.from(map.values());
  }, [queue, localTracks, playlistTracks]);

  const updateBuffered = useCallback(() => {
    const a = audioRef.current;
    if (!a || !a.buffered || a.buffered.length === 0) return;
    try {
      const tCur = a.currentTime;
      for (let i = 0; i < a.buffered.length; i++) {
        if (a.buffered.start(i) <= tCur && a.buffered.end(i) >= tCur) {
          setBufferedTime(a.buffered.end(i));
          return;
        }
      }
      setBufferedTime(a.buffered.end(a.buffered.length - 1));
    } catch {}
  }, []);

  const handleWindowDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFiles(true);
  };

  const handleWindowDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
  };

  const handleWindowDragLeave = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDraggingFiles(false);
  };

  const handleWindowDrop = async (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFiles(false);
    const files = Array.from(e.dataTransfer.files || []);
    const paths = files
      .map((f) => window.auraAPI?.getPathForFile?.(f) || (f as any).path || '')
      .filter(Boolean);
    if (paths.length === 0 || !window.auraAPI?.importPaths) return;
    const tracks = await window.auraAPI.importPaths(paths);
    if (tracks && tracks.length > 0) {
      mergeLocalTracks(tracks);
      setActiveTab('library');
    } else {
      showToast(settings.lang === 'en' ? 'No supported audio files found' : '未识别到支持的音频文件');
    }
  };

  const isLight = settings.theme === 'light';

  return (
    <div
      onDragEnter={handleWindowDragEnter}
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
      className="aura-noise relative w-full h-full flex flex-col overflow-hidden transition-colors duration-500"
    >
      {/* 全局动态专辑光谱画布（移除重型大面积 CSS 位移动画，改用轻量硬件合成静态渐变，零 GPU 掉帧） */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        {currentTrack?.cover && settings.ambientChrome && (
          <img
            src={currentTrack.cover}
            alt=""
            style={{ opacity: settings.ambientIntensity * (isLight ? 0.14 : 0.22), willChange: 'opacity' }}
            className="absolute inset-0 w-full h-full object-cover scale-125 blur-[90px] saturate-[1.1] transition-opacity duration-700"
          />
        )}
        <div
          className="absolute -top-40 -left-32 w-[560px] h-[560px] rounded-full blur-[140px] transition-colors duration-1000"
          style={{ background: palette.primary, opacity: settings.ambientIntensity * (isLight ? 0.16 : 0.22) }}
        />
        <div
          className="absolute top-1/3 -right-24 w-[520px] h-[520px] rounded-full blur-[140px] transition-colors duration-1000"
          style={{ background: palette.secondary, opacity: settings.ambientIntensity * (isLight ? 0.12 : 0.16) }}
        />
        <div
          className="absolute -bottom-40 left-1/3 w-[520px] h-[520px] rounded-full blur-[140px] transition-colors duration-1000"
          style={{ background: palette.tertiary, opacity: settings.ambientIntensity * (isLight ? 0.1 : 0.14) }}
        />
      </div>

      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        onTimeUpdate={() => {
          setCurrentTime(audioRef.current?.currentTime || 0);
          updateBuffered();
        }}
        onProgress={updateBuffered}
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => setIsLoading(false)}
        onLoadedMetadata={() => {
          setDuration(audioRef.current?.duration || 0);
          updateBuffered();
        }}
        onEnded={() => {
          if (playMode === 'single' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          } else {
            handleNext();
          }
        }}
      />

      {!isFullscreen && (
        <TitleBar
          palette={palette}
          theme={settings.theme}
          lang={settings.lang}
          ambientChrome={settings.ambientChrome}
          immersiveOpen={immersiveOpen}
          stageVisible={stageVisible}
          onToggleTheme={() =>
            updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          onToggleLang={() =>
            updateSettings({ lang: settings.lang === 'zh' ? 'en' : 'zh' })
          }
          onToggleStage={() => setStageVisible((v) => !v)}
          onOpenSearch={() => {
            setQuickSearchOpen(true);
          }}
          onOpenSettings={() => openSettingsAt('general')}
          onReplaySplash={() => {
            setSplashKey((k) => k + 1);
            setShowSplash(true);
          }}
        />
      )}

      <div className={`aura-theme-scope flex-1 flex min-h-0 gap-3 px-3 pt-2.5 pb-1.5 overflow-hidden relative ${immersiveOpen ? 'invisible' : ''}`}>
        <Sidebar
          activeTab={activeTab}
          activePlaylistKey={selectedPlaylist ? `${selectedPlaylist.source}:${selectedPlaylist.id}` : null}
          palette={palette}
          lang={settings.lang}
          onSelectTab={(tab) => {
            setImmersiveOpen(false);
            setActiveTab(tab);
          }}
          onSelectPlaylist={handleSelectPlaylist}
          localCount={localTracks.length}
          favCount={favoriteTracks.length}
          qqLoggedIn={qqLoggedIn}
          neteaseLoggedIn={neteaseLoggedIn}
          playlists={onlinePlaylists}
          playlistsLoading={playlistsLoading}
          onRefreshPlaylists={() => refreshAllPlaylists()}
          onImportFolder={handleImportFolder}
          onImportFiles={handleImportFiles}
        />

        <main className="aura-island flex-1 min-w-0 h-full rounded-2xl overflow-hidden">
          <div key={activeTab === 'playlist' ? `pl:${selectedPlaylist?.id}` : activeTab} className="aura-fade-in h-full">
          {activeTab === 'explore' && (
            <ExploreView
              palette={palette}
              lang={settings.lang}
              providerConfig={providerConfig}
              playlists={onlinePlaylists}
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              favorites={favoritesSet}
              onPlayTrack={playTrack}
              onPlayNext={handlePlayNextInQueue}
              onTrackContextMenu={handleTrackContextMenu}
              onSelectPlaylist={handleSelectPlaylist}
              onToggleFavorite={handleToggleFavorite}
              onOpenImmersive={() => currentTrack && setImmersiveOpen(true)}
              onOpenAccounts={() => openSettingsAt('accounts')}
            />
          )}

          {activeTab === 'library' && (
            <LibraryView
              title={t.localLibTitle}
              subtitle={t.localLibSub(localTracks.length)}
              palette={palette}
              lang={settings.lang}
              tracks={localTracks}
              currentTrackId={currentTrack?.id}
              isPlaying={isPlaying}
              favorites={favoritesSet}
              onPlayTrack={playTrack}
              onPlayNext={handlePlayNextInQueue}
              onTrackContextMenu={handleTrackContextMenu}
              onToggleFavorite={handleToggleFavorite}
              onImportFolder={handleImportFolder}
              onImportFiles={handleImportFiles}
            />
          )}

          {activeTab === 'favorites' && (
            <LibraryView
              title={t.favLibTitle}
              subtitle={t.favLibSub(favoriteTracks.length)}
              palette={palette}
              lang={settings.lang}
              tracks={favoriteTracks}
              currentTrackId={currentTrack?.id}
              isPlaying={isPlaying}
              favorites={favoritesSet}
              onPlayTrack={playTrack}
              onPlayNext={handlePlayNextInQueue}
              onTrackContextMenu={handleTrackContextMenu}
              onToggleFavorite={handleToggleFavorite}
              onImportFolder={handleImportFolder}
              onImportFiles={handleImportFiles}
            />
          )}

          {activeTab === 'playlist' && selectedPlaylist && (
            <LibraryView
              title={selectedPlaylist.name}
              subtitle={
                playlistTracksLoading
                  ? t.playlistLoadingSub
                  : t.playlistSub(selectedPlaylist.source === 'qqmusic' ? t.srcQQ : t.srcNcm, playlistTracks.length)
              }
              heroCover={selectedPlaylist.cover}
              loading={playlistTracksLoading}
              palette={palette}
              lang={settings.lang}
              tracks={playlistTracks}
              currentTrackId={currentTrack?.id}
              isPlaying={isPlaying}
              favorites={favoritesSet}
              onPlayTrack={playTrack}
              onPlayNext={handlePlayNextInQueue}
              onTrackContextMenu={handleTrackContextMenu}
              onToggleFavorite={handleToggleFavorite}
              onImportFolder={handleImportFolder}
              onImportFiles={handleImportFiles}
            />
          )}

          {activeTab === 'search' && (
            <SearchView
              localTracks={localTracks}
              providerConfig={providerConfig}
              palette={palette}
              lang={settings.lang}
              currentTrackId={currentTrack?.id}
              favorites={favoritesSet}
              onPlayTrack={playTrack}
              onPlayNext={handlePlayNextInQueue}
              onTrackContextMenu={handleTrackContextMenu}
              onToggleFavorite={handleToggleFavorite}
              onOpenSettings={() => openSettingsAt('accounts')}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              initialTab={settingsTab}
              settings={settings}
              providerConfig={providerConfig}
              palette={palette}
              onUpdateSettings={updateSettings}
              onUpdateProviderConfig={(cfg) => {
                setProviderConfig(cfg);
                saveProviderConfig(cfg);
                refreshAllPlaylists(cfg);
              }}
              onClearCache={() => {
                clearAppCache();
                setLocalTracks([]);
                showToast(settings.lang === 'en' ? 'Local cache cleared' : '本地索引缓存已清理');
              }}
            />
          )}
          </div>
        </main>

        {!immersiveOpen && !isFullscreen && (
          <NowPlayingStage
            visible={stageVisible}
            track={currentTrack}
            isPlaying={isPlaying}
            isLoading={isLoading}
            currentTime={currentTime}
            quality={settings.quality}
            actualQuality={actualQuality}
            palette={palette}
            theme={settings.theme}
            lang={settings.lang}
            analyser={analyser}
            onSeek={handleSeek}
            onOpenImmersive={() => setImmersiveOpen(true)}
          />
        )}
      </div>

      {!isFullscreen && (
        <QueueDrawer
          open={queueOpen}
          queue={queue}
          currentTrackId={currentTrack?.id}
          isPlaying={isPlaying}
          palette={palette}
          lang={settings.lang}
          title={t.queueTitle(queue.length)}
          onClose={() => setQueueOpen(false)}
          onPlayTrack={(tr) => playTrack(tr)}
          onRemoveTrack={handleRemoveFromQueue}
          onClearQueue={handleClearQueue}
          onReorder={handleReorderQueue}
        />
      )}

      <ImmersiveView
        open={immersiveOpen}
        isFullscreen={isFullscreen}
        track={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        settings={settings}
        actualQuality={actualQuality}
        isFavorite={currentTrack ? favoritesSet.has(currentTrack.id) : false}
        palette={palette}
        analyser={analyser}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onToggleFavorite={() => currentTrack && handleToggleFavorite(currentTrack.id)}
        onToggleFullscreen={toggleFullscreen}
        onClose={() => setImmersiveOpen(false)}
      />

      {!isFullscreen && (
        <PlayerBar
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          isLoading={isLoading}
          currentTime={currentTime}
          bufferedTime={bufferedTime}
          duration={duration}
          volume={volume}
          muted={muted}
          playMode={playMode}
          quality={settings.quality}
          actualQuality={actualQuality}
          eqEnabled={settings.eq.enabled}
          isFavorite={currentTrack ? favoritesSet.has(currentTrack.id) : false}
          queueOpen={queueOpen}
          queueCount={queue.length}
          palette={palette}
          theme={settings.theme}
          lang={settings.lang}
          ambientChrome={settings.ambientChrome}
          immersiveOpen={immersiveOpen}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onSeek={handleSeek}
          onVolumeChange={(v) => {
            setMuted(false);
            setVolume(v);
          }}
          onToggleMute={() => setMuted((m) => !m)}
          onCyclePlayMode={() =>
            setPlayMode((m) => (m === 'sequence' ? 'single' : m === 'single' ? 'shuffle' : 'sequence'))
          }
          onChangeQuality={handleChangeQuality}
          onToggleFavorite={() => currentTrack && handleToggleFavorite(currentTrack.id)}
          onToggleQueue={() => setQueueOpen((o) => !o)}
          onOpenImmersive={() => currentTrack && setImmersiveOpen((o) => !o)}
          onOpenEq={() => openSettingsAt('eq')}
        />
      )}

      <TrackContextMenu
        menu={contextMenu}
        lang={settings.lang}
        isFavorite={contextMenu ? favoritesSet.has(contextMenu.track.id) : false}
        onClose={() => setContextMenu(null)}
        onPlay={(tr, list) => playTrack(tr, list)}
        onPlayNext={handlePlayNextInQueue}
        onAddToQueue={handleAddToQueue}
        onToggleFavorite={handleToggleFavorite}
      />

      <QuickSearchModal
        open={quickSearchOpen}
        tracks={quickSearchPool}
        currentTrackId={currentTrack?.id}
        palette={palette}
        lang={settings.lang}
        onClose={() => setQuickSearchOpen(false)}
        onPlayTrack={(tr) => playTrack(tr)}
        onOpenFullSearch={() => {
          setImmersiveOpen(false);
          setActiveTab('search');
        }}
      />

      {isDraggingFiles && (
        <div className="aura-backdrop-in pointer-events-none fixed inset-0 z-[90] bg-black/55 backdrop-blur-md flex items-center justify-center p-8">
          <div
            style={{ borderColor: palette.primary }}
            className="glass-panel rounded-3xl border-2 border-dashed px-14 py-12 flex flex-col items-center gap-3 text-white"
          >
            <UploadCloud className="w-10 h-10" style={{ color: palette.primary }} strokeWidth={1.6} />
            <div className="text-base font-semibold">
              {settings.lang === 'en' ? 'Drop audio files or folders' : '松手导入音频文件或文件夹'}
            </div>
            <div className="text-xs text-white/50">
              FLAC / WAV / MP3 / M4A / OGG / AAC
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[60]">
          <div className="glass-panel aura-fade-in px-4 py-2 rounded-full text-xs font-medium text-[color:var(--aura-fg)] whitespace-nowrap">
            {toast}
          </div>
        </div>
      )}

      {showSplash && <SplashScreen key={splashKey} onDone={() => setShowSplash(false)} />}
    </div>
  );
}
