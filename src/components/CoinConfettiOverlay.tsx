import {useEffect, useRef} from 'react';

export interface CelebrationTrigger {
  id: number;
  amount: number;
  intensity: 'standard' | 'jackpot';
}

interface CoinConfettiOverlayProps {
  trigger: CelebrationTrigger | null;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  spinPhase: number;
  vSpin: number;
  kind: 'coin' | 'confetti';
  color: string;
  alpha: number;
}

const CONFETTI_COLORS = ['#F59E0B', '#FBBF24', '#10B981', '#FDE68A', '#34D399'];

export function CoinConfettiOverlay({trigger}: CoinConfettiOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!trigger) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const count = trigger.intensity === 'jackpot' ? 110 : 68;
    const spawned: Particle[] = [];

    for (let i = 0; i < count; i++) {
      const fromLeft = i % 3 === 0;
      const fromRight = i % 3 === 1;
      const originX = fromLeft
        ? width * 0.2
        : fromRight
          ? width * 0.8
          : width * 0.5;
      const originY = height * 0.65;

      const spreadAngle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const speed = 9 + Math.random() * (trigger.intensity === 'jackpot' ? 11 : 8);
      const isCoin = i % 2 === 0;

      spawned.push({
        x: originX + (Math.random() - 0.5) * 60,
        y: originY + (Math.random() - 0.5) * 30,
        vx: Math.cos(spreadAngle) * speed + (fromLeft ? 2.2 : fromRight ? -2.2 : 0),
        vy: Math.sin(spreadAngle) * speed - 2.5,
        size: isCoin ? 9 + Math.random() * 5 : 6 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        spinPhase: Math.random() * Math.PI * 2,
        vSpin: 0.14 + Math.random() * 0.14,
        kind: isCoin ? 'coin' : 'confetti',
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        alpha: 1,
      });
    }

    particlesRef.current = [...particlesRef.current, ...spawned].slice(-180);

    const renderLoop = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const nextParticles: Particle[] = [];

      for (const p of particlesRef.current) {
        p.vy += 0.28; // gravity
        p.vx *= 0.99; // gentle air drag
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.spinPhase += p.vSpin;

        if (p.y > h * 0.85) {
          p.alpha = Math.max(0, p.alpha - 0.03);
        }

        if (p.y < h + 40 && p.alpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);

          if (p.kind === 'coin') {
            const scaleX = Math.max(0.22, Math.abs(Math.cos(p.spinPhase)));
            ctx.scale(scaleX, 1);

            // Outer coin rim
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, Math.PI * 2);
            ctx.fillStyle = '#F59E0B';
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = '#FEF3C7';
            ctx.stroke();

            // Inner stamped ring
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.68, 0, Math.PI * 2);
            ctx.fillStyle = '#D97706';
            ctx.fill();

            // Center highlight
            ctx.beginPath();
            ctx.arc(-p.size * 0.22, -p.size * 0.22, p.size * 0.18, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.fill();
          } else {
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
          }

          ctx.restore();
          nextParticles.push(p);
        }
      }

      particlesRef.current = nextParticles;

      if (nextParticles.length > 0) {
        rafRef.current = requestAnimationFrame(renderLoop);
      } else {
        ctx.clearRect(0, 0, w, h);
        rafRef.current = null;
      }
    };

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(renderLoop);
    }
  }, [trigger]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-50"
    />
  );
}
