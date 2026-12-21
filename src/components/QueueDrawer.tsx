import React, { useEffect, useRef, useState } from 'react';
import { Lang, Palette, Track } from '../types/music';
import { formatTime } from '../utils/lrcParser';
import { Disc3, GripVertical, Trash2, X } from 'lucide-react';

interface QueueDrawerProps {
  open: boolean;
  queue: Track[];
  currentTrackId?: string;
  isPlaying: boolean;
  palette: Palette;
  lang: Lang;
  title: string;
  onClose: () => void;
  onPlayTrack: (track: Track) => void;
  onRemoveTrack: (id: string) => void;
  onClearQueue: () => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  open,
  queue,
  currentTrackId,
  isPlaying,
  palette,
  lang,
  title,
  onClose,
  onPlayTrack,
  onRemoveTrack,
  onClearQueue,
  onReorder,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const activeItemRef = useRef<HTMLDivElement | null>(null);

  // 打开抽屉时自动将当前播放曲目滚至可视区
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      activeItemRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 200);
    return () => window.clearTimeout(id);
  }, [open, currentTrackId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleDrop = (targetIdx: number) => {
    if (dragIdx !== null && dragIdx !== targetIdx) {
      onReorder(dragIdx, targetIdx);
    }
    setDragIdx(null);
    setOverIdx(null);
  };

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="aura-backdrop-in fixed inset-0 z-20 bg-black/25 backdrop-blur-[1px]"
        />
      )}

      <aside
        className={`glass-panel aura-drawer fixed top-[54px] right-3 bottom-[88px] w-80 rounded-2xl p-4 z-30 flex flex-col select-none ${
          open ? 'is-open' : ''
        }`}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08] shrink-0">
          <span className="text-[13.5px] font-semibold text-white">{title}</span>
          <div className="flex items-center gap-1">
            {queue.length > 0 && (
              <button
                onClick={onClearQueue}
                title={lang === 'en' ? 'Clear queue' : '清空队列'}
                className="aura-press p-1.5 rounded-lg text-white/45 hover:text-rose-400 hover:bg-white/[0.06]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="aura-press p-1.5 rounded-lg text-white/45 hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto mt-2 space-y-0.5 pr-0.5">
          {queue.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-white/35 text-xs">
              <Disc3 className="w-8 h-8 mb-2 opacity-40" strokeWidth={1.4} />
              <span>{lang === 'en' ? 'Queue is empty' : '播放队列为空'}</span>
            </div>
          ) : (
            queue.map((tr, idx) => {
              const active = tr.id === currentTrackId;
              const isDragging = dragIdx === idx;
              const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;
              return (
                <div
                  key={`${tr.id}-${idx}`}
                  ref={active ? activeItemRef : null}
                  draggable
                  onDragStart={(e) => {
                    setDragIdx(idx);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (overIdx !== idx) setOverIdx(idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDrop(idx);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setOverIdx(null);
                  }}
                  onClick={() => onPlayTrack(tr)}
                  style={
                    isOver
                      ? { boxShadow: `inset 0 2px 0 ${palette.primary}` }
                      : undefined
                  }
                  className={`group flex items-center gap-2 p-2 rounded-xl cursor-pointer transition-colors ${
                    active ? 'aura-nav-active' : 'hover:bg-white/[0.05]'
                  } ${isDragging ? 'opacity-40' : ''}`}
                >
                  <GripVertical className="w-3.5 h-3.5 text-white/20 group-hover:text-white/45 shrink-0 cursor-grab active:cursor-grabbing" />

                  <div className="relative w-8 h-8 rounded-lg overflow-hidden bg-white/[0.05] shrink-0 flex items-center justify-center">
                    {tr.cover ? (
                      <img src={tr.cover} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Disc3 className="w-4 h-4 text-white/35" />
                    )}
                    {active && isPlaying && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <div className="flex items-end gap-[2px] h-3">
                          <span className="w-[2px] h-full rounded-full eq-1" style={{ background: '#ffffff' }} />
                          <span className="w-[2px] h-full rounded-full eq-2" style={{ background: '#ffffff' }} />
                          <span className="w-[2px] h-full rounded-full eq-3" style={{ background: '#ffffff' }} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className="text-xs font-medium truncate text-white"
                      style={active ? { color: palette.primary } : undefined}
                    >
                      {tr.title}
                    </div>
                    <div className="text-[11px] text-white/45 truncate">{tr.artist}</div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10.5px] text-white/35 tabular-nums group-hover:hidden">
                      {formatTime(tr.duration)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveTrack(tr.id);
                      }}
                      title={lang === 'en' ? 'Remove' : '移除'}
                      className="aura-press hidden group-hover:flex p-1 rounded-md text-white/45 hover:text-rose-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </>
  );
};
