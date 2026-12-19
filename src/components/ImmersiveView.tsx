import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppSettings, LrcLine, Palette, Track } from '../types/music';
import { findActiveLrcIndex, formatTime, parseLrc } from '../utils/lrcParser';
import { withAlpha } from '../utils/colorExtractor';
import { getDict } from '../i18n/translations';
import {
  ChevronDown,
  Disc3,
  Image as ImageIcon,
  Radio,
  Maximize,
  Minimize,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Heart,
} from 'lucide-react';

interface ImmersiveViewProps {
  open: boolean;
  isFullscreen: boolean;
  track: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  settings: AppSettings;
  actualQuality?: string | null;
  isFavorite: boolean;
  palette: Palette;
  analyser: AnalyserNode | null;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (time: number) => void;
  onToggleFavorite: () => void;
  onToggleFullscreen: () => void;
  onClose: () => void;
}

// 渲染单行逐字流光歌词（支持毫秒级字内渐变扫光 + 轻盈微浮）
const KaraokeWords: React.FC<{ line: LrcLine; currentTime: number; active: boolean }> = ({
  line,
  currentTime,
  active,
}) => {
  if (!active || !line.words || line.words.length === 0) {
    return <>{line.text}</>;
  }

  return (
    <span className="inline">
      {line.words.map((w, idx) => {
        const rawP = (currentTime - w.start) / Math.max(0.05, w.duration);
        const pct = Math.max(0, Math.min(1, rawP)) * 100;
        const singing = rawP > 0 && rawP < 1.15;
        return (
          <span
            key={`${w.start}-${idx}`}
            style={{
              backgroundImage: `linear-gradient(90deg, #ffffff ${pct.toFixed(1)}%, rgba(255,255,255,0.34) ${pct.toFixed(1)}%)`,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              transform: singing ? 'translateY(-1.5px)' : 'translateY(0)',
              filter: pct > 5 ? 'drop-shadow(0 3px 16px rgba(255,255,255,0.28))' : 'none',
            }}
            className="inline-block whitespace-pre-wrap transition-transform duration-150"
          >
            {w.text}
          </span>
        );
      })}
    </span>
  );
};

export const ImmersiveView: React.FC<ImmersiveViewProps> = ({
  open,
  isFullscreen,
  track,
  isPlaying,
  currentTime,
  duration,
  settings,
  actualQuality,
  isFavorite,
  palette,
  analyser,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleFavorite,
  onToggleFullscreen,
  onClose,
}) => {
  const [stage, setStage] = useState(settings.defaultStage);
  const [hudVisible, setHudVisible] = useState(true);
  const [userScrolling, setUserScrolling] = useState(false);

  // 3D 光学视差封面状态
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });

  const hideTimerRef = useRef<number | null>(null);
  const scrollResumeTimerRef = useRef<number | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ringCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lyricScrollRef = useRef<HTMLDivElement | null>(null);
  const visualRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  // 弹簧物理滚动状态
  const targetScrollRef = useRef<number>(0);
  const currentScrollRef = useRef<number>(0);

  const t = getDict(settings.lang);

  useEffect(() => {
    setStage(settings.defaultStage);
  }, [settings.defaultStage]);

  const lrcLines = useMemo(() => parseLrc(track?.lrc), [track?.lrc]);
  const activeIdx = useMemo(() => findActiveLrcIndex(lrcLines, currentTime), [lrcLines, currentTime]);

  const safeDuration = duration > 0 ? duration : track?.duration || 0;
  const pct = safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;

  const pokeHud = () => {
    setHudVisible(true);
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    if (isFullscreen) {
      hideTimerRef.current = window.setTimeout(() => setHudVisible(false), 3200);
    }
  };

  useEffect(() => {
    if (!isFullscreen) {
      setHudVisible(true);
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    } else {
      pokeHud();
    }
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, [isFullscreen]);

  // 像素级动态计算：让当前激活歌词的垂直中心与左侧黑胶唱片/封面的横向直径精确平行
  useEffect(() => {
    if (!open || userScrolling || activeIdx < 0) return;
    const container = lyricScrollRef.current;
    const el = lineRefs.current.get(activeIdx);
    if (!container || !el) return;
    let anchorY = container.clientHeight * 0.5;
    if (visualRef.current) {
      const vRect = visualRef.current.getBoundingClientRect();
      const cRect = container.getBoundingClientRect();
      const measured = vRect.top + vRect.height / 2 - cRect.top;
      if (measured > 60 && measured < container.clientHeight - 60) {
        anchorY = measured;
      }
    }
    const target = el.offsetTop - anchorY + el.clientHeight / 2;
    targetScrollRef.current = Math.max(0, target);
  }, [activeIdx, open, isFullscreen, stage, userScrolling, lrcLines.length]);

  // 120Hz 统一渲染循环：弹簧歌词阻尼推进 + GPU 低开销液态极光流体画布（含低频鼓点呼吸） + 对数声学频谱
  useEffect(() => {
    if (!open || !track) return;
    let rafId = 0;
    const bars = 48;
    const smoothed = new Float32Array(bars);
    let bassSmooth = 0;
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const render = (now: number) => {
      // 1. 弹簧阻尼平滑推进歌词滚动（Apple Music 级丝滑惯性）
      const sc = lyricScrollRef.current;
      if (sc && !userScrolling) {
        const diff = targetScrollRef.current - currentScrollRef.current;
        if (Math.abs(diff) > 0.35) {
          currentScrollRef.current += diff * 0.11;
          sc.scrollTop = currentScrollRef.current;
        }
      } else if (sc && userScrolling) {
        currentScrollRef.current = sc.scrollTop;
      }

      // 2. 采样 FFT 数据（对数声学分布 + 超低频鼓点能量提取）
      if (analyser && freqData && isPlaying) {
        analyser.getByteFrequencyData(freqData);
        let bassSum = 0;
        for (let b = 1; b <= 6; b++) bassSum += freqData[b] || 0;
        const bassTarget = bassSum / (6 * 255);
        bassSmooth += (bassTarget - bassSmooth) * 0.14;
      } else {
        bassSmooth += (0 - bassSmooth) * 0.08;
      }

      for (let i = 0; i < bars; i++) {
        let target = 0.04;
        if (freqData && isPlaying) {
          const logFrac = Math.pow(i / Math.max(1, bars - 1), 1.85);
          const bin = Math.min(freqData.length - 1, Math.max(1, Math.floor(logFrac * freqData.length * 0.72)));
          const boost = 1 + (i / bars) * 0.88;
          target = Math.min(1, Math.max(0.05, (freqData[bin] / 255) * boost));
        }
        smoothed[i] += (target - smoothed[i]) * 0.2;
      }

      // 3. 高帧率低分辨率 GPU 双线性插值液态极光画布（丝滑不掉帧 + 随鼓点微呼吸）
      const bg = bgCanvasRef.current;
      if (bg) {
        const bctx = bg.getContext('2d');
        if (bctx) {
          const bw = bg.width;
          const bh = bg.height;
          bctx.fillStyle = '#06070d';
          bctx.fillRect(0, 0, bw, bh);

          const tSec = now * 0.00028;
          const intensity = settings.ambientIntensity;
          const pulse = 1 + bassSmooth * 0.22;

          const blobs = [
            {
              x: bw * (0.28 + Math.cos(tSec * 1.1) * 0.22),
              y: bh * (0.32 + Math.sin(tSec * 0.9) * 0.22),
              r: bw * 0.62 * pulse,
              col: withAlpha(palette.primary, Math.min(0.92, (0.52 + bassSmooth * 0.2) * intensity)),
            },
            {
              x: bw * (0.74 + Math.sin(tSec * 0.85) * 0.2),
              y: bh * (0.36 + Math.cos(tSec * 1.15) * 0.22),
              r: bw * 0.58 * pulse,
              col: withAlpha(palette.secondary, Math.min(0.88, 0.46 * intensity)),
            },
            {
              x: bw * (0.48 + Math.cos(tSec * 0.75 + 2) * 0.24),
              y: bh * (0.76 + Math.sin(tSec * 1.05 + 1) * 0.18),
              r: bw * 0.64 * pulse,
              col: withAlpha(palette.tertiary, Math.min(0.88, (0.44 + bassSmooth * 0.16) * intensity)),
            },
          ];

          bctx.globalCompositeOperation = 'screen';
          for (const b of blobs) {
            const g = bctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, b.r);
            g.addColorStop(0, b.col);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            bctx.fillStyle = g;
            bctx.fillRect(0, 0, bw, bh);
          }
          bctx.globalCompositeOperation = 'source-over';
        }
      }

      // 4. 底部饱满对数声学频谱（带专辑主色流光渐变）
      const scv = specCanvasRef.current;
      if (scv && stage !== 'wave') {
        const ctx = scv.getContext('2d');
        if (ctx) {
          const w = scv.width;
          const h = scv.height;
          ctx.clearRect(0, 0, w, h);
          const gap = 3.5;
          const barW = (w - gap * (bars - 1)) / bars;
          for (let i = 0; i < bars; i++) {
            const v = smoothed[i];
            const barH = Math.max(3.5, v * (h - 8));
            const x = i * (barW + gap);
            const y = (h - barH) / 2;
            const grad = ctx.createLinearGradient(0, y, 0, y + barH);
            grad.addColorStop(0, 'rgba(255,255,255,0.95)');
            grad.addColorStop(0.5, withAlpha(palette.primary, 0.85));
            grad.addColorStop(1, 'rgba(255,255,255,0.28)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(x, y, barW, barH, 2.5);
            ctx.fill();
          }
        }
      }

      // 5. 环形脉冲声波舞台
      const rc = ringCanvasRef.current;
      if (rc && stage === 'wave') {
        const rctx = rc.getContext('2d');
        if (rctx) {
          const rw = rc.width;
          const rh = rc.height;
          rctx.clearRect(0, 0, rw, rh);
          const cx = rw / 2;
          const cy = rh / 2;
          const baseR = rw * (0.33 + bassSmooth * 0.025);
          const count = 72;
          for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
            const idx = i < count / 2 ? i : count - 1 - i;
            const v = smoothed[Math.min(bars - 1, Math.floor((idx / (count / 2)) * bars))];
            const len = 7 + v * (rw * 0.14);
            const x1 = cx + Math.cos(angle) * baseR;
            const y1 = cy + Math.sin(angle) * baseR;
            const x2 = cx + Math.cos(angle) * (baseR + len);
            const y2 = cy + Math.sin(angle) * (baseR + len);
            rctx.strokeStyle = `rgba(255,255,255,${0.32 + v * 0.65})`;
            rctx.lineWidth = 3;
            rctx.lineCap = 'round';
            rctx.beginPath();
            rctx.moveTo(x1, y1);
            rctx.lineTo(x2, y2);
            rctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [open, track, analyser, isPlaying, stage, palette, settings.ambientIntensity, userScrolling]);

  if (!track) return null;

  const handleCoverMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - ny) * 16,
      ry: (nx - 0.5) * 16,
      gx: nx * 100,
      gy: ny * 100,
      hovering: true,
    });
  };

  const handleCoverLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });
  };

  const handleManualWheel = () => {
    setUserScrolling(true);
    if (scrollResumeTimerRef.current !== null) window.clearTimeout(scrollResumeTimerRef.current);
    scrollResumeTimerRef.current = window.setTimeout(() => {
      setUserScrolling(false);
    }, 2600);
  };

  const baseQLabel =
    actualQuality === 'flac'
      ? 'SQ LOSSLESS'
      : actualQuality === '320'
        ? 'HQ 320K'
        : actualQuality === 'try'
          ? 'PREVIEW'
          : track.lossless
            ? 'SQ LOSSLESS'
            : settings.quality.toUpperCase();
  const qLabel = track.matchedFrom ? `APPLE · ${track.matchedFrom} · ${baseQLabel}` : baseQLabel;

  const fontClasses =
    settings.lyricFontSize === 'sm'
      ? { active: isFullscreen ? 'text-2xl' : 'text-xl', near: 'text-base', far: 'text-sm' }
      : settings.lyricFontSize === 'md'
        ? { active: isFullscreen ? 'text-3xl' : 'text-2xl', near: 'text-lg', far: 'text-base' }
        : {
            active: isFullscreen ? 'text-[38px]' : 'text-[30px]',
            near: isFullscreen ? 'text-2xl' : 'text-xl',
            far: 'text-lg',
          };

  const cycleStage = () =>
    setStage((s) => (s === 'cover' ? 'vinyl' : s === 'vinyl' ? 'wave' : 'cover'));

  return (
    <div
      onMouseMove={pokeHud}
      className={`aura-spring fixed inset-0 overflow-hidden flex flex-col transition-all duration-500 ${
        isFullscreen ? 'z-50' : 'z-20 pt-12 pb-[88px]'
      } ${
        open
          ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 scale-[0.96] translate-y-5 pointer-events-none'
      }`}
    >
      {/* 120Hz GPU 声学呼吸流体画布背景 */}
      <div className="fixed inset-0 bg-[#05060b] -z-10 overflow-hidden">
        <canvas
          ref={bgCanvasRef}
          width={96}
          height={64}
          className="w-full h-full object-cover scale-105"
        />
        <div className="aura-noise absolute inset-0 bg-gradient-to-b from-black/20 via-black/15 to-black/45" />
      </div>

      {/* 顶部控制栏 */}
      <div
        className={`flex items-center justify-between px-8 pt-4 pb-2 shrink-0 transition-opacity duration-500 ${
          hudVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          onClick={() => {
            if (isFullscreen) onToggleFullscreen();
            onClose();
          }}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 backdrop-blur-md text-xs !text-white transition"
        >
          <ChevronDown className="w-4 h-4" />
          {t.backGallery}
        </button>

        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] tracking-widest font-semibold !text-white/90">
            {qLabel}
          </span>

          <button
            onClick={cycleStage}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 backdrop-blur-md text-xs !text-white transition"
          >
            {stage === 'cover' ? (
              <ImageIcon className="w-3.5 h-3.5" />
            ) : stage === 'vinyl' ? (
              <Disc3 className="w-3.5 h-3.5" />
            ) : (
              <Radio className="w-3.5 h-3.5" />
            )}
            {stage === 'cover' ? t.stageCover : stage === 'vinyl' ? t.stageVinyl : t.stageWave}
          </button>

          <button
            onClick={onToggleFullscreen}
            className="aura-press flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/15 backdrop-blur-md text-xs font-medium !text-white"
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5" />}
            {isFullscreen ? t.exitFull : t.enterFull}
          </button>
        </div>
      </div>

      {/* 主视觉舞台 */}
      <div
        className={`flex-1 grid grid-cols-1 lg:grid-cols-[0.95fr_1.22fr] gap-12 items-center overflow-hidden ${
          isFullscreen ? 'px-16 pb-6 pt-2' : 'px-12 pb-4 pt-1'
        }`}
      >
        <div className="flex flex-col items-center justify-center gap-6" style={{ perspective: '1100px' }}>
          <div ref={visualRef} className="flex items-center justify-center">
          {stage === 'vinyl' ? (
            <div
              className={`relative rounded-full p-8 shadow-[0_36px_95px_rgba(0,0,0,0.75)] border border-white/15 flex items-center justify-center ${
                isFullscreen ? 'w-96 h-96' : 'w-76 w-[304px] h-[304px]'
              }`}
              style={{
                background:
                  'repeating-radial-gradient(circle at center, #101116 0px, #101116 3px, #1f222d 4px, #101116 5.5px)',
                animation: 'spin 22s linear infinite',
                animationPlayState: isPlaying ? 'running' : 'paused',
              }}
            >
              <div
                className={`rounded-full overflow-hidden border-4 border-black/80 shadow-inner flex items-center justify-center bg-white/10 ${
                  isFullscreen ? 'w-56 h-56' : 'w-44 h-44'
                }`}
              >
                {track.cover ? (
                  <img src={track.cover} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Disc3 className="w-16 h-16 !text-white/30" />
                )}
              </div>
              <div className="absolute w-5 h-5 rounded-full bg-[#09090d] border-2 border-white/30" />
            </div>
          ) : stage === 'wave' ? (
            <div className={`relative flex items-center justify-center ${isFullscreen ? 'w-96 h-96' : 'w-[310px] h-[310px]'}`}>
              <canvas ref={ringCanvasRef} width={380} height={380} className="w-full h-full" />
              <div
                className={`absolute rounded-full overflow-hidden border-2 border-white/25 shadow-2xl flex items-center justify-center bg-white/10 ${
                  isFullscreen ? 'w-52 h-52' : 'w-40 h-40'
                }`}
              >
                {track.cover ? (
                  <img src={track.cover} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Disc3 className="w-16 h-16 !text-white/30" />
                )}
              </div>
            </div>
          ) : (
            /* 3D 光学陀螺仪视差 + 镜面高光折射封面 */
            <div
              onMouseMove={handleCoverMove}
              onMouseLeave={handleCoverLeave}
              style={{
                transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) scale(${
                  isPlaying ? (tilt.hovering ? 1.03 : 1) : 0.94
                })`,
                boxShadow: '0 32px 84px rgba(0, 0, 0, 0.68)',
              }}
              className={`aura-spring relative rounded-2xl overflow-hidden ring-1 ring-white/15 transition-transform duration-300 flex items-center justify-center bg-white/[0.06] ${
                isFullscreen ? 'w-96 h-96' : 'w-[304px] h-[304px]'
              }`}
            >
              {track.cover ? (
                <img src={track.cover} alt="" className="w-full h-full object-cover" />
              ) : (
                <Disc3 className="w-20 h-20 !text-white/30" />
              )}
              {/* 动态光学玻璃镜面反光层 */}
              <div
                style={{
                  opacity: tilt.hovering ? 0.42 : 0.12,
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0.08) 38%, transparent 70%)`,
                }}
                className="pointer-events-none absolute inset-0 transition-opacity duration-300 mix-blend-overlay"
              />
            </div>
          )}
          </div>

          <div className="text-center max-w-lg">
            <h2
              className={`font-display font-bold !text-white tracking-tight truncate ${
                isFullscreen ? 'text-3xl' : 'text-2xl'
              }`}
            >
              {track.title}
            </h2>
            <p className="text-sm !text-white/65 mt-1.5 truncate">
              {track.artist} · {track.album}
            </p>
          </div>

          {stage !== 'wave' && (
            <canvas
              ref={specCanvasRef}
              width={360}
              height={46}
              className={`${isFullscreen ? 'w-[360px]' : 'w-[310px]'} max-w-full h-[46px]`}
            />
          )}
        </div>

        {/* 右侧：无滚动条 + 光学景深散焦 + 毫秒级逐字流光双语歌词（精确垂直居中） */}
        <div
          ref={lyricScrollRef}
          onWheel={handleManualWheel}
          onTouchMove={handleManualWheel}
          className="no-scrollbar relative h-full overflow-y-auto px-6 py-[42vh] space-y-7 [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)]"
        >
          {lrcLines.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center !text-white/45 text-base">
              <p>{t.noSyncLyric}</p>
              <p className="text-xs !text-white/30 mt-2">{t.noSyncLyricSub}</p>
            </div>
          ) : (
            lrcLines.map((line, i) => {
              const active = i === activeIdx;
              const dist = activeIdx >= 0 ? Math.abs(i - activeIdx) : 0;
              // 光学镜头景深散焦模糊：手动滚动浏览时自动解除模糊！
              const blurPx = userScrolling || active ? 0 : dist === 1 ? 0.8 : dist === 2 ? 1.8 : 3.2;
              const opacityVal = userScrolling
                ? active
                  ? 1
                  : 0.72
                : active
                  ? 1
                  : dist === 1
                    ? 0.52
                    : dist === 2
                      ? 0.32
                      : 0.18;

              return (
                <button
                  key={`${line.time}-${i}`}
                  ref={(el) => {
                    if (el) lineRefs.current.set(i, el);
                    else lineRefs.current.delete(i);
                  }}
                  onClick={() => {
                    setUserScrolling(false);
                    onSeek(line.time);
                  }}
                  style={{
                    filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                    opacity: opacityVal,
                    transform: active ? 'scale(1.03)' : 'scale(0.98)',
                  }}
                  className={`aura-spring block w-full transition-all duration-500 hover:!opacity-95 hover:!filter-none leading-snug ${
                    settings.lyricAlign === 'center' ? 'text-center origin-center' : 'text-left origin-left'
                  } ${
                    active
                      ? `${fontClasses.active} font-bold tracking-tight !text-white`
                      : dist === 1
                        ? `${fontClasses.near} font-medium !text-white`
                        : `${fontClasses.far} font-normal !text-white`
                  }`}
                >
                  <div>
                    <KaraokeWords line={line} currentTime={currentTime} active={active} />
                  </div>
                  {line.trans && (
                    <div
                      className={`mt-1.5 font-normal ${
                        active ? 'text-base !text-white/75' : 'text-sm !text-white/60'
                      }`}
                    >
                      {line.trans}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* 全屏专属悬浮同色控制坞 */}
      {isFullscreen && (
        <div
          className={`px-16 pb-8 pt-2 transition-opacity duration-500 ${
            hudVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div
            style={{ background: 'rgba(18, 18, 22, 0.64)' }}
            className="max-w-2xl mx-auto rounded-2xl backdrop-blur-3xl border border-white/10 px-6 py-3.5 flex flex-col gap-2.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <button
                onClick={onToggleFavorite}
                className={`aura-press ${isFavorite ? 'text-rose-400' : '!text-white/55 hover:!text-white'}`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-400' : ''}`} />
              </button>

              <div className="flex items-center gap-6">
                <button onClick={onPrev} className="aura-press !text-white/80 hover:!text-white">
                  <SkipBack className="w-5 h-5 fill-current" />
                </button>
                <button
                  onClick={onTogglePlay}
                  className="aura-press w-10 h-10 rounded-full bg-white !text-[#0a0a0c] flex items-center justify-center hover:scale-[1.04] shadow-md"
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                </button>
                <button onClick={onNext} className="aura-press !text-white/80 hover:!text-white">
                  <SkipForward className="w-5 h-5 fill-current" />
                </button>
              </div>

              <span className="text-[11px] !text-white/45 font-mono">{t.escExit}</span>
            </div>

            <div className="flex items-center gap-3 text-[11px] !text-white/55 tabular-nums">
              <span className="w-10 text-right">{formatTime(currentTime)}</span>
              <div className="aura-progress relative flex-1 h-4 flex items-center cursor-pointer">
                <div className="aura-progress-track relative w-full rounded-full bg-white/15 overflow-visible">
                  <div
                    className="h-full rounded-full bg-white/90"
                    style={{ width: `${pct}%` }}
                  />
                  <span
                    style={{ left: `${pct}%` }}
                    className="aura-progress-thumb pointer-events-none absolute top-1/2 w-2.5 h-2.5 rounded-full bg-white shadow"
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={safeDuration || 100}
                  step={0.05}
                  value={Math.min(currentTime, safeDuration || 100)}
                  onChange={(e) => onSeek(parseFloat(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <span className="w-10">{formatTime(safeDuration)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
