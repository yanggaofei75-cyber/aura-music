import React from 'react';
import { Lang, Palette, Track } from '../types/music';
import { withAlpha } from '../utils/colorExtractor';
import { formatTime } from '../utils/lrcParser';
import { getDict } from '../i18n/translations';
import { Heart, Play, FolderPlus, FileAudio, Disc3, Sparkles } from 'lucide-react';

interface LibraryViewProps {
  title: string;
  subtitle: string;
  heroCover?: string;
  palette: Palette;
  lang: Lang;
  tracks: Track[];
  currentTrackId?: string;
  isPlaying: boolean;
  favorites: Set<string>;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onToggleFavorite: (id: string) => void;
  onImportFolder: () => void;
  onImportFiles: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  title,
  subtitle,
  heroCover,
  palette,
  lang,
  tracks,
  currentTrackId,
  isPlaying,
  favorites,
  onPlayTrack,
  onToggleFavorite,
  onImportFolder,
  onImportFiles,
}) => {
  const t = getDict(lang);
  const coverSrc = heroCover || tracks.find((tr) => tr.cover)?.cover;

  const sourceBadge: Record<string, { label: string; cls: string }> = {
    local: { label: 'LOCAL', cls: 'aura-tinted-box text-white/85' },
    netease: { label: t.srcNcm, cls: 'bg-rose-500/20 text-rose-300 border border-rose-400/25' },
    qqmusic: { label: t.srcQQ, cls: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/25' },
    apple: { label: 'APPLE', cls: 'bg-pink-500/20 text-pink-200 border border-pink-400/25' },
    kugou: { label: t.srcKugou, cls: 'bg-sky-500/20 text-sky-200 border border-sky-400/25' },
    kuwo: { label: t.srcKuwo, cls: 'bg-amber-500/20 text-amber-200 border border-amber-400/25' },
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 跟随专辑色彩变幻的杂志感 Hero 专辑横幅 */}
      <div className="relative px-7 pt-6 pb-5 shrink-0 overflow-hidden border-b border-white/10">
        {coverSrc && (
          <img
            src={coverSrc}
            alt=""
            className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-110 blur-[60px] opacity-28"
          />
        )}
        <div
          className="pointer-events-none absolute inset-0 transition-all duration-1000"
          style={{
            background: `linear-gradient(120deg, ${withAlpha(palette.primary, 0.38)}, ${withAlpha(palette.secondary, 0.18)} 60%, transparent)`,
          }}
        />
        <div className="relative flex items-end justify-between gap-4">
          <div className="flex items-center gap-5 min-w-0">
            <div className="aura-tinted-box w-20 h-20 rounded-2xl overflow-hidden shadow-2xl shrink-0 flex items-center justify-center">
              {coverSrc ? (
                <img src={coverSrc} alt="" className="w-full h-full object-cover" />
              ) : (
                <Disc3 className="w-9 h-9" style={{ color: palette.primary }} />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.22em] text-white/55 font-semibold">
                {t.collectionBadge}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white truncate mt-0.5">
                {title}
              </h1>
              <p className="text-xs text-white/60 mt-1 truncate">{subtitle}</p>
            </div>
          </div>

          {tracks.length > 0 && (
            <button
              onClick={() => onPlayTrack(tracks[0], tracks)}
              className="aura-accent-btn flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold hover:scale-105 active:scale-95 shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              {t.playAll}
            </button>
          )}
        </div>
      </div>

      {tracks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 pb-8">
          {/* 跟随专辑色的发光中心徽标框 */}
          <div className="aura-tinted-box w-16 h-16 rounded-2xl flex items-center justify-center mb-4 shadow-lg">
            <Sparkles className="w-7 h-7" style={{ color: palette.primary }} />
          </div>
          <h2 className="text-base font-semibold text-white/95">{t.emptyTitle}</h2>
          <p className="text-xs text-white/55 mt-1.5 max-w-sm leading-relaxed">{t.emptyDesc}</p>
          <div className="flex items-center gap-3 mt-6">
            <button
              onClick={onImportFolder}
              className="aura-accent-btn flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold"
            >
              <FolderPlus className="w-4 h-4" />
              {t.scanFolderBtn}
            </button>
            <button
              onClick={onImportFiles}
              className="aura-tinted-box flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium text-white/90 hover:brightness-110 transition"
            >
              <FileAudio className="w-4 h-4" />
              {t.pickFilesBtn}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-1.5">
          {tracks.map((track, idx) => {
            const active = track.id === currentTrackId;
            const isFav = favorites.has(track.id);
            const badge = sourceBadge[track.source] || sourceBadge.local;

            return (
              <div
                key={track.id}
                onClick={() => onPlayTrack(track, tracks)}
                style={
                  active
                    ? {
                        background: `linear-gradient(90deg, ${withAlpha(palette.primary, 0.36)}, ${withAlpha(palette.secondary, 0.14)})`,
                        borderColor: withAlpha(palette.primary, 0.55),
                      }
                    : undefined
                }
                className={`group grid grid-cols-[36px_1fr_170px_76px_68px] gap-3 items-center px-3.5 py-2.5 rounded-2xl border cursor-pointer transition-all duration-200 ${
                  active
                    ? 'text-white shadow-lg'
                    : 'border-transparent hover:bg-white/10 text-white/85'
                }`}
              >
                <div className="flex items-center justify-center text-xs tabular-nums text-white/45">
                  {active && isPlaying ? (
                    <div className="flex items-end gap-[2px] h-3.5">
                      <span className="w-[3px] h-full rounded-full eq-1" style={{ background: palette.primary }} />
                      <span className="w-[3px] h-full rounded-full eq-2" style={{ background: palette.secondary }} />
                      <span className="w-[3px] h-full rounded-full eq-3" style={{ background: palette.tertiary }} />
                    </div>
                  ) : (
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                  )}
                </div>

                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="aura-tinted-box w-11 h-11 rounded-xl overflow-hidden shrink-0 flex items-center justify-center shadow">
                    {track.cover ? (
                      <img src={track.cover} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Disc3 className="w-5 h-5 text-white/40" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className={`text-sm truncate ${active ? 'text-white font-semibold' : 'text-white/95'}`}>
                      {track.title}
                    </div>
                    <div className="text-xs text-white/55 truncate mt-0.5">{track.artist}</div>
                  </div>
                </div>

                <div className="text-xs text-white/50 truncate">{track.album}</div>

                <div>
                  {track.lossless ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 border border-amber-400/30 font-semibold">
                      SQ
                    </span>
                  ) : (
                    <span className={`text-[10px] px-2 py-0.5 rounded-md font-medium ${badge.cls}`}>
                      {track.format && track.source === 'local' ? track.format : badge.label}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 text-xs tabular-nums text-white/50">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(track.id);
                    }}
                    className={`transition ${
                      isFav ? 'text-rose-400 opacity-100' : 'text-white/35 opacity-0 group-hover:opacity-100 hover:text-white'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-400' : ''}`} />
                  </button>
                  <span>{formatTime(track.duration)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
