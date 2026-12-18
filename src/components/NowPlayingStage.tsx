import React, { useEffect, useMemo, useRef } from 'react';
import { AudioQuality, Lang, Palette, ThemeMode, Track } from '../types/music';
import { findActiveLrcIndex, parseLrc } from '../utils/lrcParser';
import { withAlpha } from '../utils/colorExtractor';
import { getDict } from '../i18n/translations';
import { Disc3, Maximize2, Sparkles } from 'lucide-react';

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
    const bars = 28;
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
        let target = 0.08;
        if (freq && isPlaying) {
          // 对数声学频段映射 + 高频能量补偿，让整个频谱从左到右饱满均衡
          const logFrac = Math.pow(i / Math.max(1, bars - 1), 1.85);
          const bin = Math.min(freq.length - 1, Math.max(1, Math.floor(logFrac * freq.length * 0.72)));
          const boost = 1 + (i / bars) * 0.85;
          target = Math.min(1, Math.max(0.08, (freq[bin] / 255) * boost));
        }
        smooth[i] += (target - smooth[i]) * 0.22;

        const barH = Math.max(3, smooth[i] * (h - 4));
        const x = i * (barW + gap);
        const y = (h - barH) / 2;

        ctx.fillStyle = withAlpha(palette.primary, 0.38 + smooth[i] * 0.6);
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 2);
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
      ? 'Hi-Res · SQ'
      : actualQuality === '320'
        ? 'HQ 320K'
        : quality.toUpperCase();

  return (
    <aside className="aura-island hidden xl:flex w-[296px] shrink-0 rounded-2xl p-4 flex-col justify-between overflow-hidden relative">
      <div
        className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-60 h-60 rounded-full blur-[70px] transition-colors duration-1000"
        style={{ background: withAlpha(palette.primary, 0.38) }}
      />

      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.2em] uppercase text-white/60">
          <Sparkles className="w-3 h-3" style={{ color: palette.primary }} />
          {t.vinylStageBadge}
        </div>
        {track && (
          <button
            onClick={onOpenImmersive}
            className="aura-accent-btn flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold"
          >
            <Maximize2 className="w-3 h-3" />
            {t.theaterShort}
          </button>
        )}
      </div>

      <div className="relative z-10 my-3 flex flex-col items-center">
        <div className="relative w-52 h-52 flex items-center justify-center">
          <div
            style={{ borderColor: withAlpha(palette.primary, 0.35) }}
            className="w-48 h-48 rounded-full p-2.5 bg-gradient-to-b from-white/15 to-black/15 border shadow-[0_20px_50px_rgba(0,0,0,0.45)] flex items-center justify-center"
          >
            <div
              className="w-full h-full rounded-full flex items-center justify-center relative shadow-inner"
              style={{
                background:
                  'repeating-radial-gradient(circle at center, #0d0e13 0px, #0d0e13 2.5px, #1f2230 3.5px, #0d0e13 5.5px)',
                animation: 'spin 20s linear infinite',
                animationPlayState: isPlaying ? 'running' : 'paused',
              }}
            >
              <div className="w-24 h-24 rounded-full overflow-hidden border-[3px] border-black/85 bg-white/10 flex items-center justify-center shadow-lg">
                {track?.cover ? (
                  <img src={track.cover} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Disc3 className="w-10 h-10 !text-white/40" />
                )}
              </div>
              <div className="absolute w-3 h-3 rounded-full bg-[#08090f] border border-white/40" />
            </div>
          </div>

          <svg
            viewBox="0 0 100 130"
            className="pointer-events-none absolute -top-1 -right-2 w-24 h-32 drop-shadow-[0_8px_12px_rgba(0,0,0,0.5)] transition-transform duration-700 ease-out"
            style={{
              transformOrigin: '74px 22px',
              transform: isPlaying ? 'rotate(22deg)' : 'rotate(0deg)',
            }}
          >
            <circle cx="74" cy="22" r="13" fill="rgba(180,185,205,0.3)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
            <circle cx="74" cy="22" r="6" fill="#d4d8e2" />
            <path
              d="M 74 22 L 72 78 Q 71 94 56 108"
              fill="none"
              stroke="#d8dce8"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <rect
              x="47"
              y="104"
              width="12"
              height="16"
              rx="2.5"
              transform="rotate(34 53 112)"
              fill="#f4f6fb"
            />
          </svg>
        </div>

        <div className="text-center mt-2 px-2 w-full">
          <div className="aura-tinted-box inline-block px-2 py-0.5 rounded-md text-[9px] font-bold tracking-wider text-white mb-1.5">
            {badge}
          </div>
          <h3 className="font-display text-base font-bold text-white truncate">
            {track ? track.title : t.waitingNeedle}
          </h3>
          <p className="text-xs text-white/55 truncate mt-0.5">
            {track ? `${track.artist} · ${track.album}` : t.waitingSub}
          </p>
        </div>

        <canvas ref={canvasRef} width={220} height={32} className="w-[220px] h-[32px] mt-3" />
      </div>

      <div
        onClick={() => track && onOpenImmersive()}
        className="aura-tinted-box relative z-10 rounded-xl p-3 min-h-[126px] flex flex-col justify-center cursor-pointer hover:brightness-105 transition"
      >
        {!track ? (
          <p className="text-center text-xs text-white/50">{t.stageLyricIdle}</p>
        ) : visibleLyrics.length === 0 ? (
          <p className="text-center text-xs text-white/50">{t.stageNoLyric}</p>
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
                    ? 'text-xs font-bold text-white scale-[1.02]'
                    : 'text-[11px] text-white/45 hover:text-white/80'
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
