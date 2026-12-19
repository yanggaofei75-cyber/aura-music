import React, { useEffect, useRef, useState } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

// 极简石墨入场动画（1.05 秒轻快退场，点击可立即跳过）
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

    const TOTAL_MS = 1050;
    const EXIT_START = 740;
    const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

    const draw = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / TOTAL_MS);

      if (!revealDone && elapsed >= 90) {
        revealDone = true;
        setRevealed(true);
      }
      if (!exitDone && elapsed >= EXIT_START) {
        exitDone = true;
        setPhase('exit');
      }

      const cx = W / 2;
      const cy = H * 0.47;

      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(0, 0, W, H);

      // 极淡中性柔光
      const bloom = easeOutExpo(Math.min(1, elapsed / 600));
      const r = Math.max(10, 220 * bloom);
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.065)');
      grad.addColorStop(0.55, 'rgba(130, 140, 175, 0.025)');
      grad.addColorStop(1, 'rgba(10, 10, 12, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // 单道克制细线声波涟漪
      const wp = Math.min(1, elapsed / 850);
      const rad = 46 + easeOutExpo(wp) * 140;
      const alpha = (1 - wp) * 0.16;
      if (alpha > 0.005) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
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
      className={`aura-spring fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden cursor-pointer transition-all duration-300 select-none ${
        phase === 'exit' ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      <div className="relative z-10 flex flex-col items-center -mt-6">
        <div
          style={{ willChange: 'transform, opacity' }}
          className={`aura-spring transition-all duration-400 ${
            revealed ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
          }`}
        >
          <img
            src="./icon.png"
            alt="Aura Music"
            className="w-20 h-20 rounded-[20px] shadow-[0_20px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/15"
          />
        </div>

        <div
          style={{ willChange: 'transform, opacity' }}
          className={`aura-spring mt-5 text-center transition-all duration-400 ${
            revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
          }`}
        >
          <div className="font-display text-lg font-semibold text-white/95 tracking-tight">
            Aura Music
          </div>
        </div>
      </div>
    </div>
  );
};
