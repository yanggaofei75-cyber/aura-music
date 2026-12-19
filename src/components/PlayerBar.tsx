import React, { useState } from 'react';
import { AudioQuality, Lang, Palette, PlayMode, ThemeMode, Track } from '../types/music';
import { withAlpha } from '../utils/colorExtractor';
import { formatTime } from '../utils/lrcParser';
import { getDict } from '../i18n/translations';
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
  Disc3,
  Sliders,
  Check,
} from 'lucide-react';

interface PlayerBarProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playMode: PlayMode;
  quality: AudioQuality;
  actualQuality?: string | null;
  eqEnabled: boolean;
  isFavorite: boolean;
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
  currentTime,
  duration,
  volume,
  muted,
  playMode,
  quality,
  actualQuality,
  eqEnabled,
  isFavorite,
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

  const safeDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const pct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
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

  const trackBarColor = isLight ? 'rgba(29, 29, 31, 0.82)' : 'rgba(245, 245, 247, 0.88)';
  const trackRailColor = isLight ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.12)';

  return (
    <div className={`px-3 pb-3 pt-1 z-30 shrink-0 select-none ${immersiveOpen ? '' : 'aura-theme-scope'}`}>
      <footer
        style={dockStyle}
        className="h-[72px] px-4 rounded-2xl border backdrop-blur-2xl shadow-[0_12px_36px_rgba(0,0,0,0.22)] flex items-center justify-between gap-4 relative transition-colors duration-700"
      >
        {/* 左侧：曲目信息与封面 */}
        <div className="flex items-center gap-3 w-72 min-w-0">
          {!immersiveOpen && (
            <>
              <button
                onClick={onOpenImmersive}
                disabled={!currentTrack}
                className="group relative w-11 h-11 rounded-[10px] overflow-hidden shrink-0 flex items-center justify-center bg-white/[0.04] border border-white/[0.08]"
              >
                {currentTrack?.cover ? (
                  <img src={currentTrack.cover} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Disc3 className="w-5 h-5 text-white/30" strokeWidth={1.6} />
                )}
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
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400' : ''}`} strokeWidth={1.8} />
            </button>
          )}
        </div>

        {/* 中部：播放主控 + 悬停加粗进度条 */}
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

            {/* 高对比纯色实心圆播放键（无渐变、无霓虹外发光） */}
            <button
              onClick={onTogglePlay}
              style={{
                background: isLight ? '#1d1d1f' : '#f5f5f7',
                color: isLight ? '#ffffff' : '#0a0a0c',
              }}
              className="aura-press w-9 h-9 rounded-full flex items-center justify-center hover:scale-[1.04] shadow-sm"
            >
              {isPlaying ? (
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
            <span className="w-9 text-right">{formatTime(currentTime)}</span>
            <div className="aura-progress relative flex-1 h-4 flex items-center cursor-pointer">
              <div
                style={{ background: trackRailColor }}
                className="aura-progress-track relative w-full rounded-full overflow-visible"
              >
                <div
                  className="h-full rounded-full"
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
                value={Math.min(currentTime, safeDuration || 100)}
                onChange={(e) => onSeek(parseFloat(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
            <span className="w-9">{formatTime(safeDuration)}</span>
          </div>
        </div>

        {/* 右侧：音效 / 音质 / 细轨音量 / 播放队列 */}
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
            {eqEnabled && (
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: palette.primary }}
              />
            )}
            {!eqEnabled && <Sliders className="w-3 h-3" />}
            <span>EQ</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setQualityMenuOpen((v) => !v)}
              style={{ borderColor: 'var(--aura-border-base)' }}
              className="aura-press px-2 h-6 rounded-md border text-[10.5px] font-medium tracking-wide text-white/70 hover:text-white"
            >
              {displayQualityBadge}
            </button>

            {qualityMenuOpen && (
              <div className="glass-panel aura-fade-in absolute bottom-10 right-0 w-52 rounded-xl p-1.5 z-50 space-y-0.5">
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

          <div className="flex items-center gap-2 w-24 ml-1">
            <button
              onClick={onToggleMute}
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
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          <button
            onClick={onToggleQueue}
            className="aura-press p-1.5 rounded-lg text-white/55 hover:text-white hover:bg-black/10"
          >
            <ListMusic className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </footer>
    </div>
  );
};
