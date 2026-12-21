import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface SegmentOption<T extends string | number> {
  id: T;
  label: React.ReactNode;
}

interface SegmentedControlProps<T extends string | number> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  itemClassName?: string;
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  className = '',
  itemClassName = 'px-2.5 py-1 text-xs',
  fullWidth = false,
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Map<T, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState<{ left: number; width: number; top: number; height: number; ready: boolean }>({
    left: 0,
    width: 0,
    top: 0,
    height: 0,
    ready: false,
  });

  const updateIndicator = () => {
    const container = containerRef.current;
    const btn = btnRefs.current.get(value);
    if (!container || !btn) return;
    setIndicator({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      top: btn.offsetTop,
      height: btn.offsetHeight,
      ready: true,
    });
  };

  useLayoutEffect(() => {
    updateIndicator();
  }, [value, options.length]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateIndicator);
    ro.observe(container);
    return () => ro.disconnect();
  }, [value, options.length]);

  return (
    <div
      ref={containerRef}
      style={{ background: 'var(--aura-input-bg)', borderColor: 'var(--aura-border-base)' }}
      className={`relative ${fullWidth ? 'flex w-full' : 'inline-flex flex-wrap'} items-center gap-0.5 p-0.5 rounded-[10px] border ${className}`}
    >
      <span
        aria-hidden
        style={{
          transform: `translate(${indicator.left}px, ${indicator.top}px)`,
          width: `${indicator.width}px`,
          height: `${indicator.height}px`,
          opacity: indicator.ready ? 1 : 0,
          transition: indicator.ready
            ? 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), width 0.28s cubic-bezier(0.22, 1, 0.36, 1), height 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease'
            : 'none',
        }}
        className="aura-seg-active pointer-events-none absolute left-0 top-0 rounded-[7px]"
      />
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={String(opt.id)}
            type="button"
            ref={(el) => {
              if (el) btnRefs.current.set(opt.id, el);
              else btnRefs.current.delete(opt.id);
            }}
            onClick={() => onChange(opt.id)}
            className={`aura-press relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[7px] whitespace-nowrap ${
              fullWidth ? 'flex-1' : ''
            } ${itemClassName} ${
              active ? 'font-medium text-white' : 'text-white/55 hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
