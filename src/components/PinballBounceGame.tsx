import {CircleDot, RotateCcw} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface PinballBounceGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

interface Bumper {
  x: number;
  y: number;
  r: number;
  bonus: number;
  color: string;
  label: string;
  hitAt: number;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const BASE_BUMPERS: Omit<Bumper, 'hitAt'>[] = [
  {x: 150, y: 110, r: 24, bonus: 0.4, color: '#38BDF8', label: '+0.4×'},
  {x: 350, y: 110, r: 24, bonus: 0.4, color: '#38BDF8', label: '+0.4×'},
  {x: 250, y: 175, r: 28, bonus: 0.8, color: '#F59E0B', label: '+0.8×'},
  {x: 120, y: 245, r: 22, bonus: 0.3, color: '#10B981', label: '+0.3×'},
  {x: 380, y: 245, r: 22, bonus: 0.3, color: '#10B981', label: '+0.3×'},
  {x: 250, y: 295, r: 24, bonus: 0.6, color: '#EC4899', label: '+0.6×'},
];

const EXIT_POCKETS = [
  {label: '০.৪×', mult: 0.4, color: '#334155'},
  {label: '১.২×', mult: 1.2, color: '#065F46'},
  {label: '২.৫×', mult: 2.5, color: '#92400E'},
  {label: '১.২×', mult: 1.2, color: '#065F46'},
  {label: '০.৪×', mult: 0.4, color: '#334155'},
];

export function PinballBounceGame({balance, onPlaceBet, onPayout}: PinballBounceGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [isPlaying, setIsPlaying] = useState(false);
  const [liveMult, setLiveMult] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে পিনবল লঞ্চ করুন — বাম্পারে লাগলেই বাড়বে মাল্টিপ্লায়ার!'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const onPayoutRef = useRef(onPayout);
  onPayoutRef.current = onPayout;

  const drawStaticBoard = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    bumpers: Bumper[],
    ball: {x: number; y: number} | null,
    trail: Array<{x: number; y: number}>,
    now: number
  ) => {
    ctx.clearRect(0, 0, w, h);

    // Background grid
    ctx.fillStyle = '#070D14';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Side slanted rails
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(12, 12);
    ctx.lineTo(w - 12, 12);
    ctx.lineTo(w - 12, h - 56);
    ctx.moveTo(12, 12);
    ctx.lineTo(12, h - 56);
    ctx.stroke();

    // Exit pockets at bottom
    const pocketW = (w - 24) / EXIT_POCKETS.length;
    EXIT_POCKETS.forEach((pocket, idx) => {
      const px = 12 + idx * pocketW;
      const py = h - 50;
      ctx.fillStyle = pocket.color;
      ctx.fillRect(px + 2, py, pocketW - 4, 38);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 2, py, pocketW - 4, 38);
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pocket.label, px + pocketW / 2, py + 19);
    });

    // Bumpers
    bumpers.forEach((b) => {
      const age = now - b.hitAt;
      const activeFlash = b.hitAt > 0 && age < 260;
      const scale = activeFlash ? 1.18 : 1;

      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * scale, 0, Math.PI * 2);
      ctx.fillStyle = activeFlash ? b.color : '#111923';
      ctx.fill();
      ctx.lineWidth = activeFlash ? 4 : 2.5;
      ctx.strokeStyle = b.color;
      ctx.stroke();

      ctx.fillStyle = activeFlash ? '#090D14' : '#F8FAFC';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, b.y);
    });

    // Trail
    trail.forEach((pt, idx) => {
      const alpha = ((idx + 1) / trail.length) * 0.45;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4 + (idx / trail.length) * 4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
      ctx.fill();
    });

    // Ball
    if (ball) {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#FBBF24';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#FEF3C7';
      ctx.stroke();
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const initBumpers = BASE_BUMPERS.map((b) => ({...b, hitAt: 0}));
    drawStaticBoard(ctx, canvas.width, canvas.height, initBumpers, {x: 250, y: 36}, [], 0);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const launchPinball = () => {
    if (isPlaying || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const currentBet = bet;
    setIsPlaying(true);
    setLiveMult(0);
    setStatusMessage('নিয়ন পিনবল নামছে — প্রতিটি বাম্পার হিটে বাড়বে বোনাস!');
    soundFx.playChip();

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      setIsPlaying(false);
      return;
    }

    const w = canvas.width;
    const h = canvas.height;
    const bumpers: Bumper[] = BASE_BUMPERS.map((b) => ({...b, hitAt: 0}));

    let bx = 170 + Math.random() * 160;
    let by = 28;
    let vx = (Math.random() - 0.5) * 320;
    let vy = 90 + Math.random() * 60;
    const ballR = 10;
    const gravity = 520;
    let accumulatedBonus = 0;
    const trail: Array<{x: number; y: number}> = [];
    let lastTime = performance.now();
    let hitCount = 0;

    const step = (now: number) => {
      const dt = Math.min(0.03, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      vy += gravity * dt;
      bx += vx * dt;
      by += vy * dt;

      // Wall collisions
      if (bx - ballR < 14) {
        bx = 14 + ballR;
        vx = Math.abs(vx) * 0.88;
      } else if (bx + ballR > w - 14) {
        bx = w - 14 - ballR;
        vx = -Math.abs(vx) * 0.88;
      }
      if (by - ballR < 14) {
        by = 14 + ballR;
        vy = Math.abs(vy) * 0.85;
      }

      // Bumper collisions
      bumpers.forEach((b) => {
        const dx = bx - b.x;
        const dy = by - b.y;
        const dist = Math.hypot(dx, dy);
        const minDist = ballR + b.r;
        if (dist < minDist && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          bx = b.x + nx * (minDist + 1);
          by = b.y + ny * (minDist + 1);

          const dot = vx * nx + vy * ny;
          vx = (vx - 2 * dot * nx) * 0.92 + (Math.random() - 0.5) * 45;
          vy = (vy - 2 * dot * ny) * 0.92 - 45;

          if (now - b.hitAt > 140) {
            b.hitAt = now;
            hitCount += 1;
            accumulatedBonus = Number((accumulatedBonus + b.bonus).toFixed(2));
            setLiveMult(accumulatedBonus);
            soundFx.playTick(520 + hitCount * 45);
          }
        }
      });

      trail.push({x: bx, y: by});
      if (trail.length > 14) trail.shift();

      drawStaticBoard(ctx, w, h, bumpers, {x: bx, y: by}, trail, now);

      // Check exit pocket
      if (by + ballR >= h - 50) {
        const pocketW = (w - 24) / EXIT_POCKETS.length;
        const pIdx = Math.min(
          EXIT_POCKETS.length - 1,
          Math.max(0, Math.floor((bx - 12) / pocketW))
        );
        const exitPocket = EXIT_POCKETS[pIdx];
        const totalMult = Number((exitPocket.mult + accumulatedBonus).toFixed(2));
        const payout = Math.round(currentBet * totalMult);

        setLiveMult(totalMult);
        setIsPlaying(false);
        if (payout >= currentBet) {
          soundFx.playWin();
          setStatusMessage(
            `${hitCount} বাম্পার হিট + পকেট ${exitPocket.label} → মোট ${totalMult}×! জিতলেন ${formatChips(payout)} কয়েন!`
          );
        } else {
          soundFx.playLose();
          setStatusMessage(
            `পকেট ${exitPocket.label} + বাম্পার বোনাস → মোট ${totalMult}× (${formatChips(payout)} কয়েন ফেরত)`
          );
        }
        onPayoutRef.current(
          currentBet,
          payout,
          `${hitCount} বাম্পার · ${totalMult}× পিনবল`,
          'নিয়ন পিনবল'
        );
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">নিয়ন পিনবল (Neon Pinball)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            বল বাম্পারে লাগলেই যোগ হবে মাল্টিপ্লায়ার · শেষে পকেটে পড়ে চূড়ান্ত পুরস্কার!
          </p>
        </div>

        <div className="px-4 py-2 rounded-lg bg-[#111923] border border-slate-800 text-xs font-mono text-amber-300 flex items-center gap-2">
          <CircleDot className="w-4 h-4" />
          <span>চলমান মাল্টিপ্লায়ার: {liveMult.toFixed(2)}×</span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden max-w-3xl mx-auto">
        <div className="p-4 flex flex-col items-center gap-3 bg-[#070D14]">
          <canvas
            ref={canvasRef}
            width={500}
            height={420}
            className="w-full max-w-[460px] h-auto rounded-xl border border-slate-800 bg-[#070D14]"
          />
          <div className="w-full max-w-[460px] py-2 px-3 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200 text-center">
            {statusMessage}
          </div>
        </div>

        {/* Attached Launch & Bet Dock on Pinball Monitor */}
        <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={isPlaying || amt > balance}
                onClick={() => {
                  soundFx.playChip();
                  setBet(amt);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer disabled:opacity-40 ${
                  bet === amt
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                {amt}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={launchPinball}
            disabled={isPlaying || bet > balance || balance <= 0}
            className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isPlaying ? 'পিনবল চলছে...' : `বল লঞ্চ করুন (${bet} কয়েন)`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
