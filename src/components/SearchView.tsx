import React, { useState } from 'react';
import { Lang, MusicSource, Palette, ProviderConfig, Track } from '../types/music';
import { neteaseProvider } from '../providers/neteaseProvider';
import { qqMusicProvider } from '../providers/qqMusicProvider';
import { appleProvider } from '../providers/appleProvider';
import { kugouProvider } from '../providers/kugouProvider';
import { kuwoProvider } from '../providers/kuwoProvider';
import { withAlpha } from '../utils/colorExtractor';
import { formatTime } from '../utils/lrcParser';
import { getDict } from '../i18n/translations';
import { Search, Disc3, Loader2, SlidersHorizontal, Heart } from 'lucide-react';

interface SearchViewProps {
  localTracks: Track[];
  providerConfig: ProviderConfig;
  palette: Palette;
  lang: Lang;
  currentTrackId?: string;
  favorites: Set<string>;
  onPlayTrack: (track: Track, list: Track[]) => void;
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

  const tabs: { id: MusicSource; label: string }[] = [
    { id: 'qqmusic', label: t.srcQQ },
    { id: 'netease', label: t.srcNcm },
    { id: 'apple', label: t.srcApple },
    { id: 'kuwo', label: t.srcKuwo },
    { id: 'kugou', label: t.srcKugou },
    { id: 'local', label: t.srcLocal },
  ];

  return (
    <div className="h-full flex flex-col px-7 py-6 overflow-hidden">
      <div className="mb-5 shrink-0">
        <h1 className="font-display text-2xl font-semibold text-white">{t.searchTitle}</h1>
        <p className="text-xs text-white/55 mt-1">{t.searchSub}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-5 shrink-0">
        <div
          style={{ borderColor: withAlpha(palette.primary, 0.35) }}
          className="aura-tinted-box flex-1 min-w-[260px] flex items-center gap-2.5 px-4 py-2.5 rounded-2xl transition"
        >
          <Search className="w-4 h-4 text-white/55 shrink-0" />
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            placeholder={t.searchInputPh}
            className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
          />
          <button
            onClick={() => runSearch()}
            disabled={loading}
            className="aura-accent-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-50 shrink-0"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t.searchBtn}
          </button>
        </div>

        <div className="aura-tinted-box flex items-center p-1 rounded-xl">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              onClick={() => {
                setSource(tb.id);
                if (keyword.trim()) runSearch(tb.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs transition ${
                source === tb.id
                  ? 'aura-accent-btn font-semibold'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-between gap-3 text-xs text-amber-200 shrink-0">
          <span>{errorMsg}</span>
          {source !== 'local' && (
            <button
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 text-white shrink-0 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {t.goConfigAccount}
            </button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto pr-1 space-y-1.5 pb-6">
        {results.map((track) => {
          const active = track.id === currentTrackId;
          const isFav = favorites.has(track.id);
          return (
            <div
              key={track.id}
              onClick={() => onPlayTrack(track, results)}
              style={
                active
                  ? {
                      background: `linear-gradient(90deg, ${withAlpha(palette.primary, 0.36)}, ${withAlpha(palette.secondary, 0.14)})`,
                      borderColor: withAlpha(palette.primary, 0.55),
                    }
                  : undefined
              }
              className={`aura-card group flex items-center justify-between gap-4 px-3.5 py-2.5 rounded-xl cursor-pointer transition ${
                active ? 'shadow-md' : 'hover:brightness-105'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="aura-tinted-box w-10 h-10 rounded-lg overflow-hidden shrink-0 flex items-center justify-center">
                  {track.cover ? (
                    <img src={track.cover} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Disc3 className="w-5 h-5 text-white/40" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className={`text-sm truncate ${active ? 'font-semibold text-white' : 'text-white/95'}`}>
                    {track.title}
                  </div>
                  <div className="text-xs text-white/55 truncate mt-0.5">
                    {track.artist} · {track.album}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 text-xs text-white/50 tabular-nums">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(track.id);
                  }}
                  className={isFav ? 'text-rose-400' : 'text-white/35 hover:text-white'}
                >
                  <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-400' : ''}`} />
                </button>
                <span>{formatTime(track.duration)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
