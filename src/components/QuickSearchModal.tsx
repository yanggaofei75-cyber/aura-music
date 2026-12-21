import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lang, Palette, Track } from '../types/music';
import { formatTime } from '../utils/lrcParser';
import { ArrowRight, CornerDownLeft, Disc3, Search } from 'lucide-react';

interface QuickSearchModalProps {
  open: boolean;
  tracks: Track[];
  currentTrackId?: string;
  palette: Palette;
  lang: Lang;
  onClose: () => void;
  onPlayTrack: (track: Track) => void;
  onOpenFullSearch: () => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  tracks,
  currentTrackId,
  palette,
  lang,
  onClose,
  onPlayTrack,
  onOpenFullSearch,
}) => {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? tracks.filter(
          (tr) =>
            tr.title.toLowerCase().includes(q) ||
            tr.artist.toLowerCase().includes(q) ||
            (tr.album || '').toLowerCase().includes(q)
        )
      : tracks;
    return list.slice(0, 8);
  }, [tracks, query]);

  useEffect(() => {
    if (cursor >= matches.length) setCursor(0);
  }, [matches.length, cursor]);

  if (!open) return null;

  const isEn = lang === 'en';

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (matches.length > 0) setCursor((c) => (c + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (matches.length > 0) setCursor((c) => (c - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (matches[cursor]) {
        onPlayTrack(matches[cursor]);
        onClose();
      } else {
        onClose();
        onOpenFullSearch();
      }
    }
  };

  return (
    <div
      onClick={onClose}
      className="aura-backdrop-in fixed inset-0 z-[70] bg-black/45 backdrop-blur-sm flex items-start justify-center pt-[14vh] px-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="glass-panel aura-pop-in w-full max-w-lg rounded-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-white/45 shrink-0" strokeWidth={1.8} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isEn ? 'Search library & queue...' : '快速检索曲库与队列...'}
            className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
          />
          <kbd
            style={{ borderColor: 'var(--aura-border-base)' }}
            className="px-1.5 py-0.5 rounded border text-[10px] font-mono text-white/40 shrink-0"
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
          {matches.length === 0 ? (
            <div className="py-10 text-center text-xs text-white/40">
              {isEn ? 'No local matches' : '本地与队列中未找到匹配曲目'}
            </div>
          ) : (
            matches.map((tr, idx) => {
              const selected = idx === cursor;
              const active = tr.id === currentTrackId;
              return (
                <button
                  key={`${tr.id}-${idx}`}
                  onMouseEnter={() => setCursor(idx)}
                  onClick={() => {
                    onPlayTrack(tr);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors ${
                    selected ? 'aura-nav-active' : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg overflow-hidden bg-white/[0.05] shrink-0 flex items-center justify-center">
                    {tr.cover ? (
                      <img src={tr.cover} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Disc3 className="w-4 h-4 text-white/35" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-[13px] font-medium truncate text-white"
                      style={active ? { color: palette.primary } : undefined}
                    >
                      {tr.title}
                    </div>
                    <div className="text-[11.5px] text-white/45 truncate">
                      {tr.artist}
                      {tr.album ? ` · ${tr.album}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[11px] text-white/35 tabular-nums">
                    <span>{formatTime(tr.duration)}</span>
                    {selected && <CornerDownLeft className="w-3.5 h-3.5 text-white/60" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <button
          onClick={() => {
            onClose();
            onOpenFullSearch();
          }}
          className="w-full flex items-center justify-between px-4 py-2.5 border-t border-white/[0.08] text-xs text-white/60 hover:text-white hover:bg-white/[0.04] transition-colors"
        >
          <span>{isEn ? 'Open full search across all sources' : '前往聚合搜索'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
