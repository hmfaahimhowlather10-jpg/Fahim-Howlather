import {Flame} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface LimboGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const TARGET_PRESETS = [1.5, 2.0, 3.0, 5.0, 10.0, 25.0];

export function LimboGame({balance, onPlaceBet, onPayout}: LimboGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [target, setTarget] = useState<number>(2.0);
  const [rolling, setRolling] = useState(false);
  const [displayResult, setDisplayResult] = useState<number>(1.0);
  const [wonLast, setWonLast] = useState<boolean | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'টার্গেট মাল্টিপ্লায়ার সেট করে রোল করুন — রেজাল্ট টার্গেটের সমান বা বেশি হলেই জয়!'
  );

  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const winChance = Number(Math.min(94, 96 / target).toFixed(1));

  const handleRoll = () => {
    if (rolling || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const currentBet = bet;
    const currentTarget = target;
    setRolling(true);
    setWonLast(null);
    soundFx.playChip();

    // Fair crash/limbo distribution with house edge ~4%
    const u = Math.max(0.002, Math.random());
    const outcome = Number(Math.min(99, Math.max(1.0, 0.96 / u)).toFixed(2));
    const startTime = performance.now();
    const duration = 450;

    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - startTime) / duration));
      const shown = Number((1 + (outcome - 1) * progress).toFixed(2));
      setDisplayResult(shown);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      setDisplayResult(outcome);
      setRolling(false);
      const isWin = outcome >= currentTarget;
      setWonLast(isWin);

      if (isWin) {
        const payout = Math.round(currentBet * currentTarget);
        soundFx.playWin();
        setStatusMessage(
          `টার্গেট ${currentTarget}× পার! রোল এসেছে ${outcome.toFixed(2)}× — জিতলেন ${formatChips(payout)} কয়েন!`
        );
        onPayout(
          currentBet,
          payout,
          `টার্গেট ${currentTarget}× জয় (রোল ${outcome.toFixed(2)}×)`,
          'লিম্বো টার্গেট'
        );
      } else {
        soundFx.playLose();
        setStatusMessage(
          `রোল এসেছে ${outcome.toFixed(2)}× — টার্গেট ${currentTarget}× পূর্ণ হয়নি!`
        );
        onPayout(
          currentBet,
          0,
          `রোল ${outcome.toFixed(2)}× (টার্গেট ${currentTarget}×)`,
          'লিম্বো টার্গেট'
        );
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">লিম্বো টার্গেট (Limbo)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            নিজের পছন্দমতো টার্গেট (১.৫× থেকে ২৫×) সেট করে দ্রুত বাজি ধরুন
          </p>
        </div>

        <div className="px-4 py-2 rounded-lg bg-[#111923] border border-slate-800 text-xs font-mono text-emerald-300">
          জয়ের সম্ভাবনা: ~{winChance}%
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
        <div className="bg-[#090E15] py-8 px-6 flex flex-col items-center justify-center gap-2.5 text-center">
          <Flame
            className={`w-9 h-9 ${
              wonLast === true
                ? 'text-emerald-400'
                : wonLast === false
                  ? 'text-rose-400'
                  : 'text-amber-400'
            }`}
          />
          <div
            className={`text-5xl sm:text-6xl font-mono font-extrabold tabular-nums ${
              wonLast === true
                ? 'text-emerald-400'
                : wonLast === false
                  ? 'text-rose-400'
                  : 'text-amber-300'
            }`}
          >
            {displayResult.toFixed(2)}×
          </div>
          <span className="text-xs text-slate-400 font-mono">
            টার্গেট: {target.toFixed(1)}× · সম্ভাব্য জয়: {formatChips(Math.round(bet * target))} কয়েন
          </span>
          <div className="mt-1 px-4 py-1.5 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200">
            {statusMessage}
          </div>
        </div>

        {/* Attached Roll & Bet Bar Directly Under Limbo Monitor */}
        <div className="bg-[#0B1218] border-y border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={rolling || amt > balance}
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
            onClick={handleRoll}
            disabled={rolling || bet > balance || balance <= 0}
            className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            {rolling ? 'রোল হচ্ছে...' : `রোল করুন (${bet})`}
          </button>
        </div>

        <div className="p-4 space-y-2">
          <span className="text-xs text-slate-400 block">টার্গেট মাল্টিপ্লায়ার বাছুন:</span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {TARGET_PRESETS.map((t) => (
              <button
                key={t}
                type="button"
                disabled={rolling}
                onClick={() => {
                  soundFx.playChip();
                  setTarget(t);
                }}
                className={`py-2 rounded-lg text-xs sm:text-sm font-mono font-bold border cursor-pointer disabled:opacity-45 ${
                  target === t
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-[#0B1218] border-slate-700 text-slate-200'
                }`}
              >
                {t}×
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
