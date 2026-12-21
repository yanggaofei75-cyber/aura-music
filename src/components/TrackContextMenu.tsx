import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Lang, Track } from '../types/music';
import { Heart, ListEnd, ListPlus, Play } from 'lucide-react';

export interface ContextMenuState {
  x: number;
  y: number;
  track: Track;
  list?: Track[];
}

interface TrackContextMenuProps {
  menu: ContextMenuState | null;
  lang: Lang;
  isFavorite: boolean;
  onClose: () => void;
  onPlay: (track: Track, list?: Track[]) => void;
  onPlayNext: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onToggleFavorite: (id: string) => void;
}

export const TrackContextMenu: React.FC<TrackContextMenuProps> = ({
  menu,
  lang,
  isFavorite,
  onClose,
  onPlay,
  onPlayNext,
  onAddToQueue,
  onToggleFavorite,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!menu) return;
    const el = ref.current;
    const w = el?.offsetWidth || 184;
    const h = el?.offsetHeight || 168;
    const left = Math.min(window.innerWidth - w - 10, Math.max(10, menu.x));
    const top = Math.min(window.innerHeight - h - 10, Math.max(10, menu.y));
    setPos({ left, top });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onWheel = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const isEn = lang === 'en';
  const items = [
    {
      label: isEn ? 'Play now' : '立即播放',
      icon: <Play className="w-3.5 h-3.5 fill-current" />,
      action: () => onPlay(menu.track, menu.list),
    },
    {
      label: isEn ? 'Play next' : '下一首播放',
      icon: <ListPlus className="w-3.5 h-3.5" />,
      action: () => onPlayNext(menu.track),
    },
    {
      label: isEn ? 'Add to queue' : '加入播放队列',
      icon: <ListEnd className="w-3.5 h-3.5" />,
      action: () => onAddToQueue(menu.track),
    },
    {
      label: isFavorite
        ? isEn
          ? 'Remove favorite'
          : '取消喜欢'
        : isEn
          ? 'Favorite'
          : '喜欢',
      icon: <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-rose-400 text-rose-400' : ''}`} />,
      action: () => onToggleFavorite(menu.track.id),
    },
  ];

  return (
    <div
      ref={ref}
      style={{ left: pos.left, top: pos.top }}
      onContextMenu={(e) => e.preventDefault()}
      className="glass-panel aura-pop-in fixed z-[80] w-44 rounded-xl p-1.5 space-y-0.5 select-none"
    >
      <div className="px-2.5 py-1 text-[11px] font-medium text-white/40 truncate border-b border-white/[0.06] mb-1">
        {menu.track.title}
      </div>
      {items.map((it) => (
        <button
          key={it.label}
          onClick={() => {
            it.action();
            onClose();
          }}
          className="aura-press w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-white/85 hover:text-white hover:bg-white/[0.08]"
        >
          <span className="text-white/55">{it.icon}</span>
          <span>{it.label}</span>
        </button>
      ))}
    </div>
  );
};
