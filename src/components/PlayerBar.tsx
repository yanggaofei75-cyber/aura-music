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

  const dockStyle: React.CSSProperties = ambientChrome
    ? {
        background: immersiveOpen
          ? `linear-gradient(95deg, ${withAlpha(palette.primary, 0.34)} 0%, ${withAlpha(palette.secondary, 0.28)} 60%, rgba(12, 14, 24, 0.5) 100%)`
          : isLight
            ? `linear-gradient(95deg, ${withAlpha(palette.primary, 0.25)} 0%, ${withAlpha(palette.secondary, 0.18)} 55%, rgba(255, 255, 255, 0.82) 100%)`
            : `linear-gradient(95deg, ${withAlpha(palette.primary, 0.44)} 0%, ${withAlpha(palette.secondary, 0.32)} 55%, rgba(12, 14, 24, 0.82) 100%)`,
        borderColor: withAlpha(palette.primary, isLight ? 0.35 : 0.45),
      }
    : {
        background: isLight ? 'rgba(255, 255, 255, 0.85)' : 'rgba(14, 16, 24, 0.84)',
        borderColor: isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.12)',
      };

  return (
    <div className={`px-3 pb-3 pt-1 z-30 shrink-0 ${immersiveOpen ? '' : 'aura-theme-scope'}`}>
      <footer
        style={dockStyle}
        className="h-[76px] px-5 rounded-2xl border backdrop-blur-3xl shadow-[0_20px_50px_rgba(0,0,0,0.28)] flex items-center justify-between gap-4 relative transition-all duration-1000"
      >
        <div className="flex items-center gap-3.5 w-72 min-w-0">
          {!immersiveOpen && (
            <>
              <button
                onClick={onOpenImmersive}
                disabled={!currentTrack}
                className="aura-tinted-box group relative w-12 h-12 rounded-xl overflow-hidden shrink-0 flex items-center justify-center shadow-lg"
              >
                {currentTrack?.cover ? (
                  <img src={currentTrack.cover} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Disc3 className={`w-6 h-6 ${isPlaying ? 'animate-spin-slow' : ''}`} style={{ color: palette.primary }} />
                )}
                {currentTrack && (
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition">
                    <Maximize2 className="w-4 h-4 !text-white" />
                  </div>
                )}
              </button>

              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-white truncate">
                  {currentTrack ? currentTrack.title : 'Aura Music'}
                </div>
                <div className="text-xs text-white/60 truncate mt-0.5">
                  {currentTrack ? currentTrack.artist : t.idleSub}
                </div>
              </div>
            </>
          )}

          {currentTrack && (
            <button
              onClick={onToggleFavorite}
              className={`p-2 rounded-xl transition ${
                isFavorite ? 'text-rose-400 bg-rose-500/15' : 'text-white/55 hover:text-white hover:bg-white/10'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400' : ''}`} />
            </button>
          )}
        </div>

        <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-4">
            <button
              onClick={onCyclePlayMode}
              title={playMode === 'sequence' ? t.modeSeq : playMode === 'single' ? t.modeSingle : t.modeShuffle}
              className="text-white/60 hover:text-white transition"
            >
              {playMode === 'single' ? (
                <Repeat1 className="w-4 h-4" style={{ color: palette.primary }} />
              ) : playMode === 'shuffle' ? (
                <Shuffle className="w-4 h-4" style={{ color: palette.primary }} />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>

            <button onClick={onPrev} className="text-white/80 hover:text-white active:scale-90 transition">
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              onClick={onTogglePlay}
              className="aura-accent-btn w-10 h-10 rounded-full flex items-center justify-center hover:scale-105 active:scale-95"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-white" />
              ) : (
                <Play className="w-4 h-4 fill-white ml-0.5" />
              )}
            </button>

            <button onClick={onNext} className="text-white/80 hover:text-white active:scale-90 transition">
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              onClick={onOpenImmersive}
              disabled={!currentTrack}
              className="text-white/60 hover:text-white disabled:opacity-30 transition"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          <div className="w-full flex items-center gap-2.5 text-[11px] text-white/60 tabular-nums">
            <span className="w-9 text-right">{formatTime(currentTime)}</span>
            <div className="relative flex-1 h-4 flex items-center cursor-pointer">
              <div className="w-full h-1.5 rounded-full bg-black/20 overflow-hidden">
                <div
                  className="h-full rounded-full transition-colors duration-1000"
                  style={{
                    width: `${pct}%`,
                    background: `linear-gradient(90deg, ${palette.primary}, ${palette.tertiary})`,
                  }}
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

        <div className="w-72 flex items-center justify-end gap-2">
          <button
            onClick={onOpenEq}
            className={`px-2 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1 transition ${
              eqEnabled
                ? 'aura-accent-btn'
                : 'aura-tinted-box text-white/75 hover:text-white'
            }`}
          >
            <Sliders className="w-3 h-3" />
            EQ
          </button>

          <div className="relative">
            <button
              onClick={() => setQualityMenuOpen((v) => !v)}
              className="aura-tinted-box px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white hover:brightness-110 transition"
            >
              {displayQualityBadge}
            </button>

            {qualityMenuOpen && (
              <div className="glass-panel absolute bottom-12 right-0 w-52 rounded-xl p-1.5 shadow-2xl z-50 space-y-0.5">
                <div className="px-2.5 py-1 text-[10px] uppercase tracking-wider text-white/45">
                  {t.prefQuality}
                </div>
                {qualityOptions.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      onChangeQuality(opt.id);
                      setQualityMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg transition ${
                      quality === opt.id
                        ? 'aura-accent-btn'
                        : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-medium flex items-center justify-between">
                      <span>{opt.label}</span>
                    </div>
                    <div className="text-[10px] opacity-75 mt-0.5">{opt.desc}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 w-24">
            <button onClick={onToggleMute} className="text-white/65 hover:text-white transition">
              {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
              style={{ accentColor: palette.primary }}
              className="w-full h-1 cursor-pointer"
            />
          </div>

          <button
            onClick={onToggleQueue}
            className="p-2 rounded-lg text-white/65 hover:text-white hover:bg-black/10 transition"
          >
            <ListMusic className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};
