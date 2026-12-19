import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface WheelGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const SEGMENTS = [
  {label: '২০×', mult: 20, color: '#D97706'},
  {label: '০×', mult: 0, color: '#1E293B'},
  {label: '২×', mult: 2, color: '#047857'},
  {label: '০.৫×', mult: 0.5, color: '#334155'},
  {label: '৫×', mult: 5, color: '#1D4ED8'},
  {label: '০×', mult: 0, color: '#1E293B'},
  {label: '১.৫×', mult: 1.5, color: '#047857'},
  {label: '৩×', mult: 3, color: '#7C3AED'},
  {label: '১০×', mult: 10, color: '#B45309'},
  {label: '০×', mult: 0, color: '#1E293B'},
  {label: '২×', mult: 2, color: '#047857'},
  {label: '০.৫×', mult: 0.5, color: '#334155'},
  {label: '৫×', mult: 5, color: '#1D4ED8'},
  {label: '০×', mult: 0, color: '#1E293B'},
  {label: '১.৫×', mult: 1.5, color: '#047857'},
  {label: '৩×', mult: 3, color: '#7C3AED'},
];

const BET_OPTIONS = [10, 25, 50, 100, 250];

export function WheelGame({balance, onPlaceBet, onPayout}: WheelGameProps) {
  const [bet, setBet] = useState<number>(50);
  const [isSpinning, setIsSpinning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে ফরচুন চাকা ঘোরান — সর্বোচ্চ ২০× জ্যাকপট!'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);

  const drawWheel = (rot: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 340;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.44;
    const slice = (Math.PI * 2) / SEGMENTS.length;

    SEGMENTS.forEach((seg, idx) => {
      const start = rot + idx * slice;
      const end = start + slice;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#F59E0B';
      ctx.stroke();

      const mid = start + slice / 2;
      ctx.save();
      ctx.translate(cx + Math.cos(mid) * (r * 0.72), cy + Math.sin(mid) * (r * 0.72));
      ctx.rotate(mid);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(seg.label, 0, 0);
      ctx.restore();
    });

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#0B1218';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#F59E0B';
    ctx.stroke();

    // Top Pointer Clapper
    ctx.beginPath();
    ctx.moveTo(cx - 10, 8);
    ctx.lineTo(cx + 10, 8);
    ctx.lineTo(cx, 28);
    ctx.closePath();
    ctx.fillStyle = '#FBBF24';
    ctx.fill();
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  useEffect(() => {
    drawWheel(angleRef.current);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleSpin = () => {
    if (isSpinning || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const committedBet = bet;
    setIsSpinning(true);
    setStatusMessage('ফরচুন হুইল ঘুরছে...');

    const targetIdx = Math.floor(Math.random() * SEGMENTS.length);
    const slice = (Math.PI * 2) / SEGMENTS.length;
    const pointerAngle = -Math.PI / 2;
    const desiredMod = pointerAngle - (targetIdx + 0.5) * slice;
    const startAngle = angleRef.current;
    const normalizedDiff = ((desiredMod - startAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const totalDelta = Math.PI * 10 + normalizedDiff;

    const duration = 3600;
    const startTime = performance.now();
    let lastTick = -1;

    const animate = (now: number) => {
      const t = Math.min((now - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3.2);
      const curAngle = startAngle + totalDelta * ease;

      angleRef.current = curAngle;
      drawWheel(curAngle);

      const step = Math.floor(curAngle / slice);
      if (step !== lastTick && t < 0.96) {
        lastTick = step;
        soundFx.playTick(520 + (1 - t) * 200);
      }

      if (t < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        const seg = SEGMENTS[targetIdx];
        const payout = Math.round(committedBet * seg.mult);
        if (payout > committedBet) {
          soundFx.playWin();
          setStatusMessage(`${seg.label} উঠেছে! আপনি জিতেছেন ${formatChips(payout)} কয়েন`);
        } else if (payout > 0) {
          soundFx.playChip();
          setStatusMessage(`${seg.label} উঠেছে — ফেরত ${formatChips(payout)} কয়েন`);
        } else {
          soundFx.playLose();
          setStatusMessage('০× উঠেছে — এবার জয় হয়নি');
        }
        onPayout(committedBet, payout, `${seg.label} সেগমেন্ট`, 'ফরচুন হুইল');
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">ফরচুন হুইল</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            ১৬-সেগমেন্ট প্রাইজ চাকা · সর্বোচ্চ ২০× মেগা গুণিতক
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
          <span className="text-slate-400 font-sans">গুণ:</span>
          {['২০×', '১০×', '৫×', '৩×', '২×', '১.৫×', '০.৫×'].map((m) => (
            <span
              key={m}
              className="px-2 py-0.5 rounded bg-[#111923] border border-amber-500/30 text-amber-300 font-bold"
            >
              {m}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col items-center space-y-3 bg-[#090F17]">
          <canvas ref={canvasRef} className="w-[270px] h-[270px] sm:w-[300px] sm:h-[300px]" />
          <div className="px-4 py-1.5 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200 text-center">
            {statusMessage}
          </div>
        </div>

        {/* Attached Bet & Spin Bar on Wheel Monitor */}
        <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={isSpinning || amt > balance}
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
            onClick={handleSpin}
            disabled={isSpinning || bet > balance || balance <= 0}
            className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            {isSpinning ? 'চাকা ঘুরছে...' : `চাকা ঘোরান (${bet} কয়েন)`}
          </button>
        </div>
      </div>
    </div>
  );
}
