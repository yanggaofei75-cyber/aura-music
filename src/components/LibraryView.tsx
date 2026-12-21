import React, { useMemo, useState } from 'react';
import { Lang, Palette, Track } from '../types/music';
import { formatTime } from '../utils/lrcParser';
import { getDict } from '../i18n/translations';
import { Heart, Play, FolderPlus, FileAudio, Disc3, Search, X, ListPlus } from 'lucide-react';

interface LibraryViewProps {
  title: string;
  subtitle: string;
  heroCover?: string;
  loading?: boolean;
  palette: Palette;
  lang: Lang;
  tracks: Track[];
  currentTrackId?: string;
  isPlaying: boolean;
  favorites: Set<string>;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onPlayNext: (track: Track) => void;
  onTrackContextMenu: (e: React.MouseEvent, track: Track, list?: Track[]) => void;
  onToggleFavorite: (id: string) => void;
  onImportFolder: () => void;
  onImportFiles: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  title,
  subtitle,
  heroCover,
  loading = false,
  palette,
  lang,
  tracks,
  currentTrackId,
  isPlaying,
  favorites,
  onPlayTrack,
  onPlayNext,
  onTrackContextMenu,
  onToggleFavorite,
  onImportFolder,
  onImportFiles,
}) => {
  const t = getDict(lang);
  const [filterText, setFilterText] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const coverSrc = heroCover || tracks.find((tr) => tr.cover)?.cover;

  const filteredTracks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (tr) =>
        tr.title.toLowerCase().includes(q) ||
        tr.artist.toLowerCase().includes(q) ||
        (tr.album || '').toLowerCase().includes(q)
    );
  }, [tracks, filterText]);

  const sourceLabel: Record<string, string> = {
    local: 'LOCAL',
    netease: t.srcNcm,
    qqmusic: t.srcQQ,
    apple: 'Apple',
    kugou: t.srcKugou,
    kuwo: t.srcKuwo,
  };

  return (
    <div className="h-full overflow-y-auto select-none relative">
      {/* 顶部歌单/曲库头部 */}
      <div className="relative px-6 pt-5 pb-5 shrink-0 overflow-hidden border-b border-white/[0.06]">
        {coverSrc && (
          <img
            src={coverSrc}
            alt=""
            className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-[0.14]"
          />
        )}
        <div className="relative flex items-end justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div
              style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
              className="w-20 h-20 rounded-xl overflow-hidden border shadow-md shrink-0 flex items-center justify-center"
            >
              {coverSrc ? (
                <img src={coverSrc} alt="" className="w-full h-full object-cover" />
              ) : (
                <Disc3 className="w-8 h-8 text-white/30" strokeWidth={1.5} />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white truncate">
                {title}
              </h1>
              <p className="text-xs text-white/50 mt-1 truncate">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tracks.length > 0 && (
              <>
                {filterOpen || filterText ? (
                  <div
                    style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
                    className="aura-pop-in flex items-center gap-1.5 px-2.5 h-8 rounded-full border w-44"
                  >
                    <Search className="w-3.5 h-3.5 text-white/45 shrink-0" />
                    <input
                      autoFocus
                      value={filterText}
                      onChange={(e) => setFilterText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setFilterText('');
                          setFilterOpen(false);
                        }
                      }}
                      placeholder={lang === 'en' ? 'Filter...' : '筛选...'}
                      className="w-full bg-transparent text-xs text-white placeholder:text-white/40 focus:outline-none"
                    />
                    <button
                      onClick={() => {
                        setFilterText('');
                        setFilterOpen(false);
                      }}
                      className="text-white/45 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setFilterOpen(true)}
                    title={lang === 'en' ? 'Filter tracks' : '筛选曲目'}
                    className="aura-card aura-press w-8 h-8 rounded-full flex items-center justify-center text-white/65 hover:text-white"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => filteredTracks.length > 0 && onPlayTrack(filteredTracks[0], filteredTracks)}
                  className="aura-accent-btn aura-press flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {t.playAll}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="px-5 py-4 space-y-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="grid grid-cols-[36px_1fr_160px_72px_68px] gap-3 items-center px-3 py-2">
              <div className="aura-skeleton h-3 w-5 rounded mx-auto" />
              <div className="flex items-center gap-3">
                <div className="aura-skeleton w-10 h-10 rounded-lg shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="aura-skeleton h-3.5 w-1/2 rounded" />
                  <div className="aura-skeleton h-3 w-1/3 rounded" />
                </div>
              </div>
              <div className="aura-skeleton h-3 w-24 rounded" />
              <div className="aura-skeleton h-4 w-10 rounded" />
              <div className="aura-skeleton h-3 w-9 rounded ml-auto" />
            </div>
          ))}
        </div>
      ) : tracks.length === 0 ? (
        <div className="h-[calc(100%-130px)] flex flex-col items-center justify-center text-center px-6 pb-8">
          <div
            style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
            className="w-14 h-14 rounded-2xl border flex items-center justify-center mb-4"
          >
            <Disc3 className="w-6 h-6 text-white/35" strokeWidth={1.6} />
          </div>
          <h2 className="text-[15px] font-semibold text-white/90">{t.emptyTitle}</h2>
          <p className="text-xs text-white/45 mt-1.5 max-w-sm leading-relaxed">{t.emptyDesc}</p>
          <div className="flex items-center gap-2.5 mt-5">
            <button
              onClick={onImportFolder}
              className="aura-accent-btn aura-press flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              {t.scanFolderBtn}
            </button>
            <button
              onClick={onImportFiles}
              className="aura-card aura-press flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium text-white/80 hover:text-white"
            >
              <FileAudio className="w-3.5 h-3.5 text-white/55" />
              {t.pickFilesBtn}
            </button>
          </div>
        </div>
      ) : (
        <div>
          {/* 吸顶毛玻璃表头 */}
          <div className="aura-sticky-head sticky top-0 z-10 grid grid-cols-[36px_1fr_150px_68px_84px] gap-3 items-center px-8 py-2 text-[11px] font-medium text-white/35 border-b border-white/[0.06]">
            <span className="text-center">#</span>
            <span>{lang === 'en' ? 'Title' : '标题'}</span>
            <span>{lang === 'en' ? 'Album' : '专辑'}</span>
            <span>{lang === 'en' ? 'Format' : '格式'}</span>
            <span className="text-right">{lang === 'en' ? 'Time' : '时长'}</span>
          </div>

          <div className="px-5 py-2 space-y-0.5 pb-6">
            {filteredTracks.length === 0 ? (
              <div className="py-16 text-center text-xs text-white/40">
                {lang === 'en' ? 'No matching tracks' : '未匹配到曲目'}
              </div>
            ) : (
              filteredTracks.map((track, idx) => {
                const active = track.id === currentTrackId;
                const isFav = favorites.has(track.id);
                const tagText = track.lossless
                  ? 'SQ'
                  : track.format && track.source === 'local'
                    ? track.format
                    : sourceLabel[track.source] || 'LOCAL';

                return (
                  <div
                    key={track.id}
                    onClick={() => onPlayTrack(track, filteredTracks)}
                    onContextMenu={(e) => onTrackContextMenu(e, track, filteredTracks)}
                    className={`group grid grid-cols-[36px_1fr_150px_68px_84px] gap-3 items-center px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                      active ? 'aura-nav-active' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-center text-xs tabular-nums text-white/40">
                      {active && isPlaying ? (
                        <div className="flex items-end gap-[2px] h-3">
                          <span className="w-[2.5px] h-full rounded-full eq-1" style={{ background: palette.primary }} />
                          <span className="w-[2.5px] h-full rounded-full eq-2" style={{ background: palette.primary }} />
                          <span className="w-[2.5px] h-full rounded-full eq-3" style={{ background: palette.primary }} />
                        </div>
                      ) : (
                        <>
                          <span className="group-hover:hidden">{String(idx + 1).padStart(2, '0')}</span>
                          <Play className="w-3.5 h-3.5 hidden group-hover:block fill-current text-white/80 ml-0.5" />
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-white/[0.04] ring-1 ring-white/[0.08] flex items-center justify-center">
                        {track.cover ? (
                          <img src={track.cover} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Disc3 className="w-4 h-4 text-white/30" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div
                          className="text-[13px] font-medium truncate text-white"
                          style={active ? { color: palette.primary } : undefined}
                        >
                          {track.title}
                        </div>
                        <div className="text-xs text-white/45 truncate mt-0.5">{track.artist}</div>
                      </div>
                    </div>

                    <div className="text-xs text-white/45 truncate">{track.album}</div>

                    <div>
                      <span
                        style={{
                          background: 'var(--aura-input-bg)',
                          borderColor: 'var(--aura-border-base)',
                        }}
                        className="inline-block text-[10px] px-1.5 py-0.5 rounded border font-medium text-white/55"
                      >
                        {tagText}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-1 text-xs tabular-nums text-white/40">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayNext(track);
                        }}
                        title={lang === 'en' ? 'Play next' : '下一首播放'}
                        className="aura-press p-1 rounded-md text-white/35 opacity-0 group-hover:opacity-100 hover:text-white"
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(track.id);
                        }}
                        className={`aura-press p-1 rounded-md ${
                          isFav ? 'text-rose-400 opacity-100' : 'text-white/35 opacity-0 group-hover:opacity-100 hover:text-white'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-400' : ''}`} />
                      </button>
                      <span className="w-9 text-right">{formatTime(track.duration)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
