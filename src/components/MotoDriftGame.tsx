import {Gauge} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface MotoDriftGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];

function rollMaxDrift(): number {
  const r = Math.random();
  if (r < 0.14) return 1.08 + Math.random() * 0.25;
  if (r < 0.65) return 1.4 + Math.random() * 1.9;
  if (r < 0.9) return 3.3 + Math.random() * 5.2;
  return 8.5 + Math.random() * 18.0;
}

export function MotoDriftGame({balance, onPlaceBet, onPayout}: MotoDriftGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [phase, setPhase] = useState<'IDLE' | 'DRIFTING' | 'CASHED_WATCHING' | 'OVERHEATED'>(
    'IDLE'
  );
  const [mult, setMult] = useState<number>(1.0);
  const [cashedMult, setCashedMult] = useState<number | null>(null);
  const [finalCrashMult, setFinalCrashMult] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে নাইট্রো ড্রিফট শুরু করুন — ইঞ্জিন ওভারহিট হওয়ার আগে ক্যাশ আউট করুন!'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<'IDLE' | 'DRIFTING' | 'CASHED_WATCHING' | 'OVERHEATED'>('IDLE');
  const onPayoutRef = useRef(onPayout);
  onPayoutRef.current = onPayout;
  const activeBetRef = useRef<number>(0);

  const drawScene = (
    currentMult: number,
    crashed: boolean,
    cashedOut: boolean,
    tSec: number
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Highway night sky + asphalt
    ctx.fillStyle = '#070C14';
    ctx.fillRect(0, 0, w, h);

    const roadTop = 95;
    ctx.fillStyle = '#0E1726';
    ctx.fillRect(0, roadTop, w, h - roadTop);

    // Road borders
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, roadTop);
    ctx.lineTo(w, roadTop);
    ctx.stroke();

    // Moving lane dashes
    const dashOffset = (tSec * 280) % 60;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 32]);
    ctx.lineDashOffset = dashOffset;
    ctx.beginPath();
    ctx.moveTo(0, roadTop + (h - roadTop) / 2);
    ctx.lineTo(w, roadTop + (h - roadTop) / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Car position
    const progress = Math.min(1, (currentMult - 1) / 8);
    const carX = 80 + progress * (w - 220);
    const driftBob = crashed ? 0 : Math.sin(tSec * 11) * 5;
    const carY = roadTop + (h - roadTop) * 0.45 + driftBob;

    // Skid marks / nitro flame
    if (!crashed) {
      ctx.fillStyle = cashedOut ? 'rgba(16, 185, 129, 0.4)' : 'rgba(249, 115, 22, 0.75)';
      ctx.beginPath();
      ctx.moveTo(carX - 50 - Math.random() * 25, carY + 14);
      ctx.lineTo(carX, carY + 6);
      ctx.lineTo(carX, carY + 22);
      ctx.closePath();
      ctx.fill();
    }

    // Sports Car body
    ctx.save();
    ctx.translate(carX, carY);
    if (crashed) ctx.rotate(-0.18);

    ctx.fillStyle = crashed ? '#DC2626' : cashedOut ? '#10B981' : '#F59E0B';
    ctx.beginPath();
    ctx.roundRect(0, 0, 88, 28, 8);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(18, -12, 44, 15, 5);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(18, 28, 9, 0, Math.PI * 2);
    ctx.arc(70, 28, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();

    // Live multiplier overlay
    ctx.fillStyle = crashed ? '#FB7185' : cashedOut ? '#34D399' : '#FBBF24';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`${currentMult.toFixed(2)}×`, 22, 52);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '13px sans-serif';
    ctx.fillText(
      crashed
        ? 'ইঞ্জিন ওভারহিট হয়েছে'
        : cashedOut
          ? 'ক্যাশ আউট সম্পন্ন — গাড়ি কতদূর যায় দেখুন'
          : 'নাইট্রো ড্রিফট চলছে...',
      22,
      76
    );
  };

  useEffect(() => {
    drawScene(1.0, false, false, 0);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startDrift = () => {
    if (phase === 'DRIFTING' || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    const targetCrash = rollMaxDrift();
    activeBetRef.current = bet;
    setActiveBet(bet);
    setCashedMult(null);
    setFinalCrashMult(null);
    setMult(1.0);
    phaseRef.current = 'DRIFTING';
    setPhase('DRIFTING');
    setStatusMessage('গাড়ি হাইওয়েতে ছুটেছে — ওভারহিটের আগে ক্যাশ আউট করুন!');
    soundFx.playChip();

    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsedSec = Math.max(0, (now - startTime) / 1000);
      const current = Number(Math.pow(Math.E, 0.24 * elapsedSec).toFixed(2));

      if (current >= targetCrash) {
        setMult(targetCrash);
        setFinalCrashMult(targetCrash);
        const wasCashed = phaseRef.current === 'CASHED_WATCHING';
        phaseRef.current = 'OVERHEATED';
        setPhase('OVERHEATED');
        drawScene(targetCrash, true, wasCashed, elapsedSec);

        if (!wasCashed) {
          soundFx.playLose();
          setStatusMessage(`${targetCrash.toFixed(2)}×-এ ইঞ্জিন ওভারহিট! বাজি শেষ`);
          onPayoutRef.current(
            activeBetRef.current,
            0,
            `${targetCrash.toFixed(2)}× ওভারহিট`,
            'নাইট্রো ড্রিফট'
          );
        } else {
          setStatusMessage(
            (prev) => `${prev} (গাড়ি ${targetCrash.toFixed(2)}× পর্যন্ত গিয়ে থেমেছে)`
          );
        }
        return;
      }

      setMult(current);
      drawScene(current, false, phaseRef.current === 'CASHED_WATCHING', elapsedSec);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleCashOut = () => {
    if (phaseRef.current !== 'DRIFTING') return;
    const locked = mult;
    const payout = Math.round(activeBet * locked);
    phaseRef.current = 'CASHED_WATCHING';
    setPhase('CASHED_WATCHING');
    setCashedMult(locked);
    soundFx.playWin();
    setStatusMessage(
      `${locked.toFixed(2)}×-এ ক্যাশ আউট! পেলেন ${formatChips(payout)} কয়েন — গাড়ি এখনো চলছে`
    );
    onPayout(activeBet, payout, `${locked.toFixed(2)}× ক্যাশ আউট`, 'নাইট্রো ড্রিফট');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">নাইট্রো ড্রিফট (Nitro Drift)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            হাইওয়েতে গাড়ির স্পিড বাড়ার সাথে বাড়বে মাল্টিপ্লায়ার · ক্যাশ আউটের পরও দেখা যাবে গাড়ি কতদূর গেল!
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#111923] border border-slate-800 text-xs font-mono text-amber-300">
          <Gauge className="w-4 h-4" />
          <span>{mult.toFixed(2)}×</span>
          {cashedMult !== null && (
            <span className="text-emerald-400 ml-2">· ক্যাশ: {cashedMult.toFixed(2)}×</span>
          )}
          {finalCrashMult !== null && (
            <span className="text-rose-400 ml-2">· স্টপ: {finalCrashMult.toFixed(2)}×</span>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
        <div className="relative bg-[#070C14]">
          <canvas
            ref={canvasRef}
            width={760}
            height={250}
            className="w-full h-auto block"
          />
          <div className="px-4 py-1.5 bg-black/55 border-t border-slate-800/80 text-center text-xs text-amber-200">
            {statusMessage}
          </div>
        </div>

        <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={phase === 'DRIFTING' || amt > balance}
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

          {phase === 'DRIFTING' ? (
            <button
              type="button"
              onClick={handleCashOut}
              className="px-7 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-colors cursor-pointer shrink-0"
            >
              ক্যাশ আউট ({formatChips(Math.round(activeBet * mult))})
            </button>
          ) : (
            <button
              type="button"
              onClick={startDrift}
              disabled={bet > balance || balance <= 0}
              className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              নাইট্রো ড্রিফট শুরু ({bet})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
