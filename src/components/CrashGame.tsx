import {Plane} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface CrashGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];

function sampleCrashPoint(): number {
  const r = Math.random();
  if (r < 0.08) return 1.0;
  const raw = 0.96 / (1 - r);
  return Math.min(25, Math.max(1.05, Number(raw.toFixed(2))));
}

export function CrashGame({balance, onPlaceBet, onPayout}: CrashGameProps) {
  const [bet, setBet] = useState<number>(50);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [phase, setPhase] = useState<'IDLE' | 'FLYING' | 'CRASHED'>('IDLE');
  const [cashedInfo, setCashedInfo] = useState<{mult: number; payout: number} | null>(null);
  const [multiplier, setMultiplier] = useState<number>(1.0);
  const [crashHistory, setCrashHistory] = useState<number[]>([2.45, 1.38, 6.12, 1.84, 3.2]);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে ফ্লাইট চালু করুন এবং ক্র্যাশ হওয়ার আগে ক্যাশ আউট করুন'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const crashAtRef = useRef<number>(2.0);
  const phaseRef = useRef<'IDLE' | 'FLYING' | 'CRASHED'>('IDLE');
  const cashedRef = useRef<{mult: number; payout: number} | null>(null);
  const activeBetRef = useRef<number>(0);
  const multRef = useRef<number>(1.0);

  const drawChart = (curMult: number, crashed: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 640;
    const h = 280;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (let y = 40; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const progress = Math.min(1, Math.log(curMult) / Math.log(12));
    const endX = 40 + progress * (w - 90);
    const endY = h - 35 - progress * (h - 80);

    // Curve fill
    ctx.beginPath();
    ctx.moveTo(40, h - 35);
    ctx.quadraticCurveTo(40 + (endX - 40) * 0.55, h - 35, endX, endY);
    ctx.lineTo(endX, h - 35);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, endY, 0, h - 35);
    grad.addColorStop(0, crashed ? 'rgba(244, 63, 94, 0.35)' : 'rgba(245, 158, 11, 0.32)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fill();

    // Curve line
    ctx.beginPath();
    ctx.moveTo(40, h - 35);
    ctx.quadraticCurveTo(40 + (endX - 40) * 0.55, h - 35, endX, endY);
    ctx.strokeStyle = crashed ? '#F43F5E' : '#F59E0B';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Beacon dot
    ctx.beginPath();
    ctx.arc(endX, endY, 7, 0, Math.PI * 2);
    ctx.fillStyle = crashed ? '#FB7185' : '#FDE68A';
    ctx.fill();
  };

  useEffect(() => {
    drawChart(1.0, false);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleLaunch = () => {
    const isObservingAfterCash = phase === 'FLYING' && cashedInfo !== null;
    if ((phase === 'FLYING' && !isObservingAfterCash) || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const targetCrash = sampleCrashPoint();
    crashAtRef.current = targetCrash;
    activeBetRef.current = bet;
    cashedRef.current = null;
    multRef.current = 1.0;

    setActiveBet(bet);
    setCashedInfo(null);
    phaseRef.current = 'FLYING';
    setPhase('FLYING');
    setMultiplier(1.0);
    setStatusMessage('বিমান উড়ছে — সঠিক সময়ে ক্যাশ আউট করুন!');
    soundFx.playChip();

    const startTime = performance.now();
    let lastTick = 100;

    const step = (now: number) => {
      if (phaseRef.current !== 'FLYING') return;

      const elapsedSec = (now - startTime) / 1000;
      const curMult = Math.max(1.0, Number(Math.pow(Math.E, 0.22 * elapsedSec).toFixed(2)));
      multRef.current = curMult;

      if (curMult >= targetCrash) {
        phaseRef.current = 'CRASHED';
        rafRef.current = null;
        setPhase('CRASHED');
        setMultiplier(targetCrash);
        drawChart(targetCrash, true);
        setCrashHistory((prev) => [targetCrash, ...prev].slice(0, 10));

        if (cashedRef.current) {
          setStatusMessage(
            `বিমান শেষ পর্যন্ত ${targetCrash.toFixed(2)}× এ ক্র্যাশ করেছে (আপনার ক্যাশ আউট ${cashedRef.current.mult.toFixed(2)}× = +${formatChips(cashedRef.current.payout)} কয়েন)`
          );
        } else {
          soundFx.playLose();
          setStatusMessage(`ক্র্যাশ হয়েছে ${targetCrash.toFixed(2)}× এ!`);
          onPayout(
            activeBetRef.current,
            0,
            `${targetCrash.toFixed(2)}× এ ক্র্যাশ`,
            'স্কাই ক্র্যাশ'
          );
        }
        return;
      }

      setMultiplier(curMult);
      drawChart(curMult, false);

      if (!cashedRef.current) {
        const stepInt = Math.floor(curMult * 10);
        if (stepInt > lastTick) {
          lastTick = stepInt;
          soundFx.playTick(400 + Math.min(curMult * 40, 450));
        }
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleCashOut = () => {
    if (phaseRef.current !== 'FLYING' || cashedRef.current !== null) return;

    const cashMult = multRef.current;
    const payout = Math.round(activeBetRef.current * cashMult);
    const info = {mult: cashMult, payout};
    cashedRef.current = info;
    setCashedInfo(info);
    soundFx.playWin();
    setStatusMessage(
      `ক্যাশ আউট সফল (${cashMult.toFixed(2)}× = +${formatChips(payout)} কয়েন)! বিমান কতদূর যায় দেখুন...`
    );
    onPayout(
      activeBetRef.current,
      payout,
      `ক্যাশ আউট ${cashMult.toFixed(2)}×`,
      'স্কাই ক্র্যাশ'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">স্কাই ক্র্যাশ</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            উড়ন্ত মাল্টিপ্লায়ার · ক্যাশ আউটের পরও বিমান কতদূর যায় তা লাইভ দেখুন
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
          <span className="text-slate-400">পূর্বের ক্র্যাশ:</span>
          {crashHistory.slice(0, 7).map((val, i) => (
            <span
              key={i}
              className={val >= 2 ? 'text-emerald-400 font-bold' : 'text-rose-400'}
            >
              {val.toFixed(2)}×
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0D1520] overflow-hidden">
        <div className="relative bg-[#080D14]">
          <canvas ref={canvasRef} className="w-full h-[240px] sm:h-[280px] block" />
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <Plane
              className={`w-7 h-7 mb-2 ${
                phase === 'CRASHED'
                  ? 'text-rose-400 rotate-45'
                  : phase === 'FLYING'
                    ? 'text-amber-400 -rotate-12'
                    : 'text-slate-400'
              }`}
            />
            <span
              className={`text-4xl sm:text-5xl font-mono tabular-nums font-extrabold ${
                phase === 'CRASHED'
                  ? 'text-rose-400'
                  : cashedInfo
                    ? 'text-emerald-400'
                    : 'text-white'
              }`}
            >
              {multiplier.toFixed(2)}×
            </span>
            {cashedInfo ? (
              <span className="text-xs font-mono tabular-nums text-emerald-300 mt-1">
                আপনি ক্যাশড করেছেন {cashedInfo.mult.toFixed(2)}× (+{formatChips(cashedInfo.payout)} কয়েন)
              </span>
            ) : phase === 'FLYING' ? (
              <span className="text-xs font-mono tabular-nums text-amber-300 mt-1">
                সম্ভাব্য জয়: {formatChips(Math.round(activeBet * multiplier))} কয়েন
              </span>
            ) : null}
          </div>
          <div className="absolute bottom-2.5 inset-x-3 flex justify-center pointer-events-none">
            <span className="px-3 py-1 rounded-md bg-black/65 border border-slate-700/80 text-xs text-amber-200">
              {statusMessage}
            </span>
          </div>
        </div>

        {/* Attached Launch & Bet Dock Directly on Monitor */}
        <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={(phase === 'FLYING' && cashedInfo === null) || amt > balance}
                onClick={() => {
                  soundFx.playChip();
                  setBet(amt);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  bet === amt
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {amt}
              </button>
            ))}
          </div>

          {phase === 'FLYING' && cashedInfo === null ? (
            <button
              type="button"
              onClick={handleCashOut}
              className="px-7 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-colors cursor-pointer shrink-0"
            >
              ক্যাশ আউট ({formatChips(Math.round(activeBet * multiplier))})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLaunch}
              disabled={bet > balance || balance <= 0}
              className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              ফ্লাইট শুরু করুন ({bet})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
