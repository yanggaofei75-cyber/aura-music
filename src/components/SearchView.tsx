import React, { useMemo, useState } from 'react';
import { Lang, MusicSource, Palette, ProviderConfig, Track } from '../types/music';
import { neteaseProvider } from '../providers/neteaseProvider';
import { qqMusicProvider } from '../providers/qqMusicProvider';
import { appleProvider } from '../providers/appleProvider';
import { kugouProvider } from '../providers/kugouProvider';
import { kuwoProvider } from '../providers/kuwoProvider';
import { formatTime } from '../utils/lrcParser';
import { getDict } from '../i18n/translations';
import { SegmentedControl } from './SegmentedControl';
import { Search, Disc3, Loader2, SlidersHorizontal, Heart, ListPlus } from 'lucide-react';

interface SearchViewProps {
  localTracks: Track[];
  providerConfig: ProviderConfig;
  palette: Palette;
  lang: Lang;
  currentTrackId?: string;
  favorites: Set<string>;
  onPlayTrack: (track: Track, list: Track[]) => void;
  onPlayNext: (track: Track) => void;
  onTrackContextMenu: (e: React.MouseEvent, track: Track, list?: Track[]) => void;
  onToggleFavorite: (id: string) => void;
  onOpenSettings: () => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  localTracks,
  providerConfig,
  palette,
  lang,
  currentTrackId,
  favorites,
  onPlayTrack,
  onPlayNext,
  onTrackContextMenu,
  onToggleFavorite,
  onOpenSettings,
}) => {
  const t = getDict(lang);
  const [source, setSource] = useState<MusicSource>('qqmusic');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Track[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runSearch = async (targetSource = source) => {
    const q = keyword.trim();
    setErrorMsg(null);
    if (!q) {
      setResults([]);
      return;
    }

    if (targetSource === 'local') {
      const lower = q.toLowerCase();
      setResults(
        localTracks.filter(
          (tr) =>
            tr.title.toLowerCase().includes(lower) ||
            tr.artist.toLowerCase().includes(lower) ||
            tr.album.toLowerCase().includes(lower)
        )
      );
      return;
    }

    setLoading(true);
    try {
      let list: Track[] = [];
      if (targetSource === 'qqmusic') list = await qqMusicProvider.search(q, providerConfig);
      else if (targetSource === 'netease') list = await neteaseProvider.search(q, providerConfig);
      else if (targetSource === 'apple') list = await appleProvider.search(q, providerConfig);
      else if (targetSource === 'kugou') list = await kugouProvider.search(q, providerConfig);
      else if (targetSource === 'kuwo') list = await kuwoProvider.search(q, providerConfig);

      setResults(list);
      if (list.length === 0) {
        setErrorMsg(t.searchEmptyErr);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.searchEmptyErr);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const tabs = useMemo(
    () => [
      { id: 'qqmusic' as MusicSource, label: t.srcQQ },
      { id: 'netease' as MusicSource, label: t.srcNcm },
      { id: 'apple' as MusicSource, label: t.srcApple },
      { id: 'kuwo' as MusicSource, label: t.srcKuwo },
      { id: 'kugou' as MusicSource, label: t.srcKugou },
      { id: 'local' as MusicSource, label: t.srcLocal },
    ],
    [t]
  );

  return (
    <div className="h-full flex flex-col px-6 py-5 overflow-hidden select-none">
      <div className="mb-4 shrink-0">
        <h1 className="font-display text-[22px] font-semibold tracking-tight text-white">
          {t.searchTitle}
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4 shrink-0">
        <div
          style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
          className="flex-1 min-w-[260px] flex items-center gap-2.5 px-3.5 py-2 rounded-xl border focus-within:border-[color:var(--aura-border-strong)] transition-colors"
        >
          <Search className="w-4 h-4 text-white/45 shrink-0" strokeWidth={1.8} />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            placeholder={t.searchInputPh}
            className="w-full bg-transparent text-[13px] text-white placeholder:text-white/40 focus:outline-none"
          />
          <button
            onClick={() => runSearch()}
            disabled={loading}
            className="aura-accent-btn aura-press px-3.5 py-1 rounded-lg text-xs font-medium disabled:opacity-50 shrink-0"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t.searchBtn}
          </button>
        </div>

        <SegmentedControl
          options={tabs}
          value={source}
          onChange={(id) => {
            setSource(id);
            if (keyword.trim()) runSearch(id);
          }}
          itemClassName="px-2.5 py-1.5 text-xs"
        />
      </div>

      {errorMsg && (
        <div
          style={{ background: 'var(--aura-card-bg)', borderColor: 'var(--aura-border-base)' }}
          className="mb-3 px-4 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs text-white/70 shrink-0"
        >
          <span>{errorMsg}</span>
          {source !== 'local' && (
            <button
              onClick={onOpenSettings}
              className="aura-card aura-press flex items-center gap-1.5 px-3 py-1 rounded-lg text-white shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {t.goConfigAccount}
            </button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto pr-0.5 space-y-0.5 pb-4">
        {loading ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2">
              <div className="aura-skeleton w-10 h-10 rounded-lg shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="aura-skeleton h-3.5 w-1/2 rounded" />
                <div className="aura-skeleton h-3 w-1/3 rounded" />
              </div>
              <div className="aura-skeleton h-3 w-9 rounded shrink-0" />
            </div>
          ))
        ) : (
          results.map((track) => {
            const active = track.id === currentTrackId;
            const isFav = favorites.has(track.id);
            return (
              <div
                key={track.id}
                onClick={() => onPlayTrack(track, results)}
                onContextMenu={(e) => onTrackContextMenu(e, track, results)}
                className={`group flex items-center justify-between gap-4 px-3 py-2 rounded-xl cursor-pointer transition-colors ${
                  active ? 'aura-nav-active' : 'hover:bg-white/[0.04]'
                }`}
              >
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
                    <div className="text-xs text-white/45 truncate mt-0.5">
                      {track.artist}
                      {track.album ? ` · ${track.album}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 text-xs text-white/40 tabular-nums">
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
                      isFav ? 'text-rose-400' : 'text-white/35 opacity-0 group-hover:opacity-100 hover:text-white'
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
  );
};
