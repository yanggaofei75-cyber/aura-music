import React, { useEffect, useMemo, useRef } from 'react';
import { AudioQuality, Lang, Palette, ThemeMode, Track } from '../types/music';
import { findActiveLrcIndex, parseLrc } from '../utils/lrcParser';
import { withAlpha } from '../utils/colorExtractor';
import { getDict } from '../i18n/translations';
import { Disc3, Maximize2 } from 'lucide-react';

interface NowPlayingStageProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  quality: AudioQuality;
  actualQuality?: string | null;
  palette: Palette;
  theme: ThemeMode;
  lang: Lang;
  analyser: AnalyserNode | null;
  onSeek: (t: number) => void;
  onOpenImmersive: () => void;
}

export const NowPlayingStage: React.FC<NowPlayingStageProps> = ({
  track,
  isPlaying,
  currentTime,
  quality,
  actualQuality,
  palette,
  theme,
  lang,
  analyser,
  onSeek,
  onOpenImmersive,
}) => {
  const t = getDict(lang);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lrcLines = useMemo(() => parseLrc(track?.lrc), [track?.lrc]);
  const activeIdx = useMemo(() => findActiveLrcIndex(lrcLines, currentTime), [lrcLines, currentTime]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const bars = 32;
    const smooth = new Float32Array(bars);
    const freq = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (analyser && freq && isPlaying) {
        analyser.getByteFrequencyData(freq);
      }

      const gap = 3;
      const barW = (w - gap * (bars - 1)) / bars;
      for (let i = 0; i < bars; i++) {
        let target = 0.06;
        if (freq && isPlaying) {
          const logFrac = Math.pow(i / Math.max(1, bars - 1), 1.85);
          const bin = Math.min(freq.length - 1, Math.max(1, Math.floor(logFrac * freq.length * 0.72)));
          const boost = 1 + (i / bars) * 0.85;
          target = Math.min(1, Math.max(0.06, (freq[bin] / 255) * boost));
        }
        smooth[i] += (target - smooth[i]) * 0.2;

        const barH = Math.max(2, smooth[i] * (h - 6));
        const x = i * (barW + gap);
        const y = (h - barH) / 2;

        ctx.fillStyle = withAlpha(palette.primary, 0.26 + smooth[i] * 0.55);
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 1.5);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [analyser, isPlaying, palette.primary, theme]);

  const visibleLyrics = useMemo(() => {
    if (lrcLines.length === 0) return [];
    const center = activeIdx < 0 ? 0 : activeIdx;
    const start = Math.max(0, center - 1);
    return lrcLines.slice(start, start + 5).map((line, idx) => ({
      ...line,
      isCurrent: start + idx === activeIdx,
    }));
  }, [lrcLines, activeIdx]);

  const badge =
    actualQuality === 'flac' || track?.lossless
      ? 'LOSSLESS'
      : actualQuality === '320'
        ? 'HQ 320K'
        : quality.toUpperCase();

  return (
    <aside className="aura-island hidden xl:flex w-[280px] shrink-0 rounded-2xl p-4 flex-col justify-between overflow-hidden relative select-none">
      <div
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full blur-[80px] transition-colors duration-1000"
        style={{ background: withAlpha(palette.primary, 0.18) }}
      />

      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[11px] font-medium text-white/45">
          {t.vinylStageBadge}
        </span>
        {track && (
          <button
            onClick={onOpenImmersive}
            title={t.theaterShort}
            className="aura-press p-1.5 rounded-md text-white/50 hover:text-white hover:bg-white/[0.06]"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="relative z-10 my-2 flex flex-col items-center">
        {/* 精致专辑封面展示（取代塑料感粗线条假唱臂） */}
        <div
          onClick={() => track && onOpenImmersive()}
          className={`relative w-48 h-48 rounded-2xl overflow-hidden bg-white/[0.04] ring-1 ring-white/10 shadow-[0_18px_40px_rgba(0,0,0,0.35)] flex items-center justify-center ${
            track ? 'cursor-pointer group' : ''
          }`}
        >
          {track?.cover ? (
            <img
              src={track.cover}
              alt=""
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
            />
          ) : (
            <Disc3 className="w-12 h-12 text-white/20" strokeWidth={1.4} />
          )}
        </div>

        <div className="text-center mt-4 px-2 w-full">
          {track && (
            <div
              style={{ borderColor: 'var(--aura-border-base)' }}
              className="inline-block px-2 py-0.5 rounded border text-[9.5px] font-medium tracking-wider text-white/55 mb-2"
            >
              {badge}
            </div>
          )}
          <h3 className="font-display text-[15px] font-semibold text-white truncate">
            {track ? track.title : t.waitingNeedle}
          </h3>
          <p className="text-xs text-white/45 truncate mt-0.5">
            {track ? `${track.artist}${track.album ? ' · ' + track.album : ''}` : t.waitingSub}
          </p>
        </div>

        <canvas ref={canvasRef} width={208} height={26} className="w-[208px] h-[26px] mt-3 opacity-90" />
      </div>

      <div
        onClick={() => track && onOpenImmersive()}
        className="relative z-10 rounded-xl px-2 py-3 min-h-[120px] flex flex-col justify-center border-t border-white/[0.06] cursor-pointer"
      >
        {!track ? (
          <p className="text-center text-xs text-white/35">{t.stageLyricIdle}</p>
        ) : visibleLyrics.length === 0 ? (
          <p className="text-center text-xs text-white/40">{t.stageNoLyric}</p>
        ) : (
          <div className="space-y-1.5">
            {visibleLyrics.map((l, idx) => (
              <button
                key={`${l.time}-${idx}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(l.time);
                }}
                className={`block w-full text-center truncate transition-all duration-300 ${
                  l.isCurrent
                    ? 'text-xs font-semibold text-white'
                    : 'text-[11px] text-white/40 hover:text-white/75'
                }`}
              >
                {l.text}
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
