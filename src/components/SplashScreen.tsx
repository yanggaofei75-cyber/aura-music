import React, { useEffect, useRef, useState } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

// 零掉帧 GPU 合成启动动画（去掉多余帧率文字，1.55 秒干脆丝滑入场）
export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'enter' | 'exit'>('enter');
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = window.innerWidth;
    let H = window.innerHeight;
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const start = performance.now();
    let rafId = 0;
    let revealDone = false;
    let exitDone = false;

    const TOTAL_MS = 1580;
    const EXIT_START = 1180;
    const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

    const draw = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / TOTAL_MS);

      if (!revealDone && elapsed >= 180) {
        revealDone = true;
        setRevealed(true);
      }
      if (!exitDone && elapsed >= EXIT_START) {
        exitDone = true;
        setPhase('exit');
      }

      const cx = W / 2;
      const cy = H * 0.46;

      ctx.fillStyle = '#05060b';
      ctx.fillRect(0, 0, W, H);

      // 轻量径向色散柔光（单次绘制，零全屏重绘卡顿）
      const bloom = easeOutExpo(Math.min(1, elapsed / 780));
      const r = Math.max(10, 260 * bloom);
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      grad.addColorStop(0, 'rgba(139, 92, 246, 0.34)');
      grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.14)');
      grad.addColorStop(1, 'rgba(5, 6, 11, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // 两道干脆利落的声波同心涟漪
      for (let w = 0; w < 2; w++) {
        const we = elapsed - w * 210;
        if (we <= 0) continue;
        const wp = Math.min(1, we / 980);
        const rad = 56 + easeOutExpo(wp) * 210;
        const alpha = (1 - wp) * 0.42;
        ctx.strokeStyle = w === 0 ? `rgba(167,139,250,${alpha})` : `rgba(251,191,36,${alpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 48 根极坐标声波光线
      const ringAlpha = Math.min(1, elapsed / 360) * (1 - Math.max(0, (elapsed - 1080) / 420));
      if (ringAlpha > 0.01) {
        const count = 48;
        const baseR = 66 + bloom * 14;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + elapsed * 0.0006;
          const wave = 0.5 + 0.5 * Math.sin(i * 0.6 - elapsed * 0.009);
          const len = (5 + wave * 16) * bloom;
          ctx.strokeStyle = `rgba(255,255,255,${(0.2 + wave * 0.5) * ringAlpha})`;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * baseR, cy + Math.sin(a) * baseR);
          ctx.lineTo(cx + Math.cos(a) * (baseR + len), cy + Math.sin(a) * (baseR + len));
          ctx.stroke();
        }
      }

      if (p < 1) {
        rafId = requestAnimationFrame(draw);
      } else {
        onDone();
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [onDone]);

  return (
    <div
      onClick={onDone}
      style={{ willChange: 'transform, opacity' }}
      className={`aura-spring fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden cursor-pointer transition-all duration-400 ${
        phase === 'exit' ? 'opacity-0 scale-[1.05] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      <div className="relative z-10 flex flex-col items-center -mt-8">
        <div
          style={{ willChange: 'transform, opacity' }}
          className={`aura-spring transition-all duration-500 ${
            revealed ? 'scale-100 opacity-100' : 'scale-80 opacity-0'
          }`}
        >
          <img
            src="./icon.png"
            alt="Aura Music"
            className="w-28 h-28 rounded-[26px] shadow-[0_24px_70px_rgba(139,92,246,0.5)] border border-white/25"
          />
        </div>

        <div
          style={{ willChange: 'transform, opacity' }}
          className={`aura-spring mt-7 text-center transition-all duration-500 ${
            revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
          }`}
        >
          <div className="font-display text-2xl font-bold text-white tracking-[0.34em] pl-[0.34em]">
            AURA MUSIC
          </div>
          <div className="mt-2 text-[11px] tracking-[0.26em] uppercase text-white/50 pl-[0.26em]">
            SPATIAL AUDIO STUDIO
          </div>
        </div>
      </div>
    </div>
  );
};
