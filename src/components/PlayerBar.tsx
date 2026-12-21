import React, { useEffect, useRef, useState } from 'react';
import { AudioQuality, Lang, Palette, PlayMode, ThemeMode, Track } from '../types/music';
import { withAlpha } from '../utils/colorExtractor';
import { formatTime } from '../utils/lrcParser';
import { getDict } from '../i18n/translations';
import { CrossfadeCover } from './CrossfadeCover';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  Shuffle,
  Volume2,
  VolumeX,
  ListMusic,
  Maximize2,
  Heart,
  Sliders,
  Check,
  Loader2,
} from 'lucide-react';

interface PlayerBarProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  isLoading?: boolean;
  currentTime: number;
  bufferedTime?: number;
  duration: number;
  volume: number;
  muted: boolean;
  playMode: PlayMode;
  quality: AudioQuality;
  actualQuality?: string | null;
  eqEnabled: boolean;
  isFavorite: boolean;
  queueOpen?: boolean;
  queueCount?: number;
  palette: Palette;
  theme: ThemeMode;
  lang: Lang;
  ambientChrome: boolean;
  immersiveOpen: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onCyclePlayMode: () => void;
  onChangeQuality: (q: AudioQuality) => void;
  onToggleFavorite: () => void;
  onToggleQueue: () => void;
  onOpenImmersive: () => void;
  onOpenEq: () => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  currentTrack,
  isPlaying,
  isLoading = false,
  currentTime,
  bufferedTime = 0,
  duration,
  volume,
  muted,
  playMode,
  quality,
  actualQuality,
  eqEnabled,
  isFavorite,
  queueOpen = false,
  queueCount = 0,
  palette,
  theme,
  lang,
  ambientChrome,
  immersiveOpen,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onCyclePlayMode,
  onChangeQuality,
  onToggleFavorite,
  onToggleQueue,
  onOpenImmersive,
  onOpenEq,
}) => {
  const t = getDict(lang);
  const isLight = theme === 'light' && !immersiveOpen;
  const [qualityMenuOpen, setQualityMenuOpen] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{ pct: number; time: number } | null>(null);
  const [volTip, setVolTip] = useState(false);

  const qualityWrapRef = useRef<HTMLDivElement | null>(null);
  const progressWrapRef = useRef<HTMLDivElement | null>(null);
  const volTipTimerRef = useRef<number | null>(null);

  // 点击外部或按 Esc 自动收起音质菜单
  useEffect(() => {
    if (!qualityMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (qualityWrapRef.current && !qualityWrapRef.current.contains(e.target as Node)) {
        setQualityMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQualityMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [qualityMenuOpen]);

  useEffect(() => {
    return () => {
      if (volTipTimerRef.current !== null) window.clearTimeout(volTipTimerRef.current);
    };
  }, []);

  const safeDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const displayTime = scrubbing && scrubTime !== null ? scrubTime : currentTime;
  const pct = safeDuration > 0 ? Math.min(100, Math.max(0, (displayTime / safeDuration) * 100)) : 0;
  const bufferedPct = safeDuration > 0 ? Math.min(100, Math.max(pct, (bufferedTime / safeDuration) * 100)) : 0;
  const volPct = Math.min(100, Math.max(0, (muted ? 0 : volume) * 100));

  const qualityOptions: { id: AudioQuality; short: string; label: string; desc: string }[] = [
    { id: 'flac', short: 'SQ', label: t.qFlac, desc: t.qFlacDesc },
    { id: '320', short: 'HQ', label: t.q320, desc: t.q320Desc },
    { id: '128', short: '128K', label: t.q128, desc: t.q128Desc },
  ];

  const currentQualityMeta = qualityOptions.find((q) => q.id === quality) || qualityOptions[0];
  const displayQualityBadge =
    actualQuality === 'flac'
      ? 'SQ'
      : actualQuality === '320'
        ? 'HQ'
        : actualQuality === 'try'
          ? 'TRY'
          : currentQualityMeta.short;

  const dockStyle: React.CSSProperties = immersiveOpen
    ? {
        background: 'rgba(14, 14, 18, 0.52)',
        borderColor: 'rgba(255, 255, 255, 0.08)',
      }
    : {
        background:
          ambientChrome && currentTrack
            ? isLight
              ? `linear-gradient(90deg, ${withAlpha(palette.primary, 0.09)} 0%, rgba(255, 255, 255, 0.86) 48%)`
              : `linear-gradient(90deg, ${withAlpha(palette.primary, 0.12)} 0%, rgba(20, 20, 24, 0.86) 48%)`
            : 'var(--aura-surface-base)',
        borderColor: 'var(--aura-border-base)',
      };

  const trackBarColor = isLight ? 'rgba(29, 29, 31, 0.85)' : 'rgba(245, 245, 247, 0.9)';
  const trackBufColor = isLight ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.18)';
  const trackRailColor = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.1)';

  const handleProgressMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressWrapRef.current || safeDuration <= 0) return;
    const rect = progressWrapRef.current.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    setHoverInfo({ pct: frac * 100, time: frac * safeDuration });
  };

  const flashVolTip = () => {
    setVolTip(true);
    if (volTipTimerRef.current !== null) window.clearTimeout(volTipTimerRef.current);
    volTipTimerRef.current = window.setTimeout(() => setVolTip(false), 900);
  };

  const handleVolumeWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.05 : -0.05;
    const base = muted ? 0 : volume;
    const next = Math.min(1, Math.max(0, Math.round((base + step) * 100) / 100));
    onVolumeChange(next);
    flashVolTip();
  };

  return (
    <div className={`px-3 pb-3 pt-1 z-30 shrink-0 select-none ${immersiveOpen ? '' : 'aura-theme-scope'}`}>
      <footer
        style={dockStyle}
        className="h-[72px] px-4 rounded-2xl border backdrop-blur-2xl shadow-[0_12px_36px_rgba(0,0,0,0.22)] flex items-center justify-between gap-4 relative transition-colors duration-700"
      >
        {/* 左侧：曲目信息与交叉淡入封面 */}
        <div className="flex items-center gap-3 w-72 min-w-0">
          {!immersiveOpen && (
            <>
              <button
                onClick={onOpenImmersive}
                disabled={!currentTrack}
                className="aura-press group relative w-11 h-11 rounded-[10px] overflow-hidden shrink-0 border border-white/[0.08]"
              >
                <CrossfadeCover
                  src={currentTrack?.cover}
                  className="w-full h-full"
                  iconClassName="w-5 h-5 text-white/30"
                />
                {currentTrack && (
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <Maximize2 className="w-3.5 h-3.5 !text-white" />
                  </div>
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-medium text-white truncate">
                  {currentTrack ? currentTrack.title : t.idleTitle}
                </div>
                <div className="text-xs text-white/45 truncate mt-0.5">
                  {currentTrack ? currentTrack.artist : t.idleSub}
                </div>
              </div>
            </>
          )}

          {currentTrack && (
            <button
              onClick={onToggleFavorite}
              className={`aura-press p-1.5 rounded-lg ${
                isFavorite ? 'text-rose-400' : 'text-white/45 hover:text-white'
              }`}
            >
              <Heart
                className={`w-4 h-4 transition-transform duration-200 ${isFavorite ? 'fill-rose-400 scale-105' : ''}`}
                strokeWidth={1.8}
              />
            </button>
          )}
        </div>

        {/* 中部：播放主控 + 带缓冲轨与悬停时间气泡的进度条 */}
        <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-5">
            <button
              onClick={onCyclePlayMode}
              title={playMode === 'sequence' ? t.modeSeq : playMode === 'single' ? t.modeSingle : t.modeShuffle}
              className="aura-press text-white/45 hover:text-white"
            >
              {playMode === 'single' ? (
                <Repeat1 className="w-3.5 h-3.5" style={{ color: palette.primary }} />
              ) : playMode === 'shuffle' ? (
                <Shuffle className="w-3.5 h-3.5" style={{ color: palette.primary }} />
              ) : (
                <Repeat className="w-3.5 h-3.5" />
              )}
            </button>

            <button onClick={onPrev} className="aura-press text-white/75 hover:text-white">
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            {/* 高对比纯色实心圆播放键（支持缓冲加载态旋转环） */}
            <button
              onClick={onTogglePlay}
              style={{
                background: isLight ? '#1d1d1f' : '#f5f5f7',
                color: isLight ? '#ffffff' : '#0a0a0c',
              }}
              className="aura-press relative w-9 h-9 rounded-full flex items-center justify-center hover:scale-[1.04] shadow-sm"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 aura-spin-ring" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button onClick={onNext} className="aura-press text-white/75 hover:text-white">
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              onClick={onOpenImmersive}
              disabled={!currentTrack}
              className="aura-press text-white/45 hover:text-white disabled:opacity-25"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5 text-[11px] text-white/45 tabular-nums">
            <span className="w-9 text-right">{formatTime(displayTime)}</span>
            <div
              ref={progressWrapRef}
              onMouseMove={handleProgressMove}
              onMouseLeave={() => setHoverInfo(null)}
              className={`aura-progress relative flex-1 h-4 flex items-center cursor-pointer ${
                scrubbing ? 'is-scrubbing' : ''
              }`}
            >
              {/* 悬停时间预览气泡 */}
              {(hoverInfo || (scrubbing && scrubTime !== null)) && safeDuration > 0 && (
                <div
                  style={{
                    left: `${Math.min(96, Math.max(4, scrubbing ? pct : hoverInfo!.pct))}%`,
                  }}
                  className="pointer-events-none absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded-md text-[10px] font-medium tabular-nums bg-[#18181d]/95 text-white border border-white/10 shadow-lg backdrop-blur-md whitespace-nowrap"
                >
                  {formatTime(scrubbing && scrubTime !== null ? scrubTime : hoverInfo!.time)}
                </div>
              )}

              <div
                style={{ background: trackRailColor }}
                className="aura-progress-track relative w-full rounded-full overflow-visible"
              >
                {/* 缓冲进度轨道 */}
                <div
                  className="absolute left-0 top-0 h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${bufferedPct}%`,
                    background: trackBufColor,
                  }}
                />
                {/* 当前播放进度 */}
                <div
                  className="relative h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    background: trackBarColor,
                  }}
                />
                <span
                  style={{
                    left: `${pct}%`,
                    background: isLight ? '#1d1d1f' : '#ffffff',
                  }}
                  className="aura-progress-thumb pointer-events-none absolute top-1/2 w-2.5 h-2.5 rounded-full shadow"
                />
              </div>
              <input
                type="range"
                min={0}
                max={safeDuration || 100}
                step={0.1}
                value={Math.min(displayTime, safeDuration || 100)}
                onPointerDown={() => setScrubbing(true)}
                onPointerUp={(e) => {
                  const v = parseFloat((e.target as HTMLInputElement).value);
                  setScrubbing(false);
                  setScrubTime(null);
                  onSeek(v);
                }}
                onPointerCancel={() => {
                  setScrubbing(false);
                  setScrubTime(null);
                }}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (scrubbing) setScrubTime(v);
                  else onSeek(v);
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="w-9">{formatTime(safeDuration)}</span>
          </div>
        </div>

        {/* 右侧：音效 / 音质 / 滚轮细轨音量 / 播放队列 */}
        <div className="w-72 flex items-center justify-end gap-2">
          <button
            onClick={onOpenEq}
            style={{
              background: eqEnabled ? 'var(--aura-card-hover)' : 'transparent',
              borderColor: 'var(--aura-border-base)',
            }}
            className={`aura-press px-2 h-6 rounded-md text-[10.5px] font-medium border flex items-center gap-1.5 ${
              eqEnabled ? 'text-white' : 'text-white/55 hover:text-white'
            }`}
          >
            {eqEnabled ? (
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: palette.primary }}
              />
            ) : (
              <Sliders className="w-3 h-3" />
            )}
            <span>EQ</span>
          </button>

          <div ref={qualityWrapRef} className="relative">
            <button
              onClick={() => setQualityMenuOpen((v) => !v)}
              style={{ borderColor: 'var(--aura-border-base)' }}
              className={`aura-press px-2 h-6 rounded-md border text-[10.5px] font-medium tracking-wide ${
                qualityMenuOpen ? 'aura-nav-active text-white' : 'text-white/70 hover:text-white'
              }`}
            >
              {displayQualityBadge}
            </button>

            {qualityMenuOpen && (
              <div className="glass-panel aura-pop-in absolute bottom-10 right-0 w-52 rounded-xl p-1.5 z-50 space-y-0.5">
                <div className="px-2.5 py-1 text-[11px] font-medium text-white/45">
                  {t.prefQuality}
                </div>
                {qualityOptions.map((opt) => {
                  const selected = quality === opt.id;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => {
                        onChangeQuality(opt.id);
                        setQualityMenuOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg transition-colors ${
                        selected
                          ? 'aura-nav-active text-white'
                          : 'text-white/70 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-medium flex items-center justify-between">
                        <span>{opt.label}</span>
                        {selected && <Check className="w-3.5 h-3.5" style={{ color: palette.primary }} />}
                      </div>
                      <div className="text-[10.5px] text-white/45 mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div
            onWheel={handleVolumeWheel}
            className="relative flex items-center gap-2 w-24 ml-1"
          >
            {volTip && (
              <div className="pointer-events-none absolute -top-7 right-0 px-1.5 py-0.5 rounded-md text-[10px] font-medium tabular-nums bg-[#18181d]/95 text-white border border-white/10 shadow-lg">
                {Math.round(volPct)}%
              </div>
            )}
            <button
              onClick={() => {
                onToggleMute();
                flashVolTip();
              }}
              className="aura-press text-white/55 hover:text-white shrink-0"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Volume2 className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>
            <div className="aura-progress relative flex-1 h-4 flex items-center cursor-pointer">
              <div
                style={{ background: trackRailColor }}
                className="aura-progress-track relative w-full rounded-full overflow-visible"
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${volPct}%`,
                    background: trackBarColor,
                  }}
                />
                <span
                  style={{
                    left: `${volPct}%`,
                    background: isLight ? '#1d1d1f' : '#ffffff',
                  }}
                  className="aura-progress-thumb pointer-events-none absolute top-1/2 w-2.5 h-2.5 rounded-full shadow"
                />
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  onVolumeChange(parseFloat(e.target.value));
                  flashVolTip();
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          <button
            onClick={onToggleQueue}
            className={`aura-press relative p-1.5 rounded-lg ${
              queueOpen
                ? 'aura-nav-active text-white'
                : 'text-white/55 hover:text-white hover:bg-black/10'
            }`}
          >
            <ListMusic className="w-4 h-4" strokeWidth={1.75} />
            {queueCount > 0 && (
              <span
                className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full transition-colors duration-500"
                style={{ background: queueOpen ? palette.primary : 'rgba(255,255,255,0.4)' }}
              />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
};
