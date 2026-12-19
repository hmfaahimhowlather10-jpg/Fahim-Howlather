import {useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface PenaltyKickGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const ZONES = [
  {id: 0, label: 'বাম উপর'},
  {id: 1, label: 'মাঝে'},
  {id: 2, label: 'ডান উপর'},
  {id: 3, label: 'বাম নিচে'},
  {id: 4, label: 'ডান নিচে'},
];

const STREAK_MULTS = [1.85, 3.4, 6.2, 11.5];
const BET_OPTIONS = [10, 25, 50, 100, 250];

export function PenaltyKickGame({balance, onPlaceBet, onPayout}: PenaltyKickGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [phase, setPhase] = useState<'IDLE' | 'PLAYING' | 'SAVED' | 'CASHED'>('IDLE');
  const [goals, setGoals] = useState<number>(0);
  const [lastShot, setLastShot] = useState<{kicked: number; keeper: number; scored: boolean} | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে পেনাল্টি শুট শুরু করুন — টানা ৪ গোল করতে পারলে ১১.৫× পর্যন্ত!'
  );

  const currentMult = goals > 0 ? STREAK_MULTS[goals - 1] : 1.0;

  const startShootout = () => {
    if (phase === 'PLAYING' || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    setActiveBet(bet);
    setGoals(0);
    setLastShot(null);
    setPhase('PLAYING');
    setStatusMessage('গোলপোস্টের ৫টি জায়গার যেকোনো ১টিতে শট নিন!');
    soundFx.playChip();
  };

  const handleKick = (zoneId: number) => {
    if (phase !== 'PLAYING') return;

    // Keeper guesses 2 adjacent zones or 1 zone (~35% save chance)
    const keeperDive = Math.floor(Math.random() * ZONES.length);
    const secondGlove = Math.random() < 0.45 ? (keeperDive + 1) % ZONES.length : keeperDive;
    const saved = zoneId === keeperDive || zoneId === secondGlove;

    setLastShot({kicked: zoneId, keeper: keeperDive, scored: !saved});

    if (saved) {
      setPhase('SAVED');
      soundFx.playLose();
      setStatusMessage(
        `গোলরক্ষক ${ZONES[zoneId].label}-এ বল ধরে ফেলেছে! রাউন্ড শেষ`
      );
      onPayout(activeBet, 0, `${goals} গোল পর সেভ হয়েছে`, 'গোল্ডেন পেনাল্টি');
      return;
    }

    const nextGoals = goals + 1;
    setGoals(nextGoals);
    const mult = STREAK_MULTS[nextGoals - 1];

    if (nextGoals >= STREAK_MULTS.length) {
      const payout = Math.round(activeBet * mult);
      setPhase('CASHED');
      soundFx.playWin();
      setStatusMessage(`অসাধারণ! ৪/৪ গোল (${mult}×) = +${formatChips(payout)} কয়েন!`);
      onPayout(activeBet, payout, `টানা ৪ গোল (${mult}×)`, 'গোল্ডেন পেনাল্টি');
    } else {
      soundFx.playWin();
      setStatusMessage(`গোল! (${mult}×) আরও শট নেবেন নাকি ক্যাশ আউট করবেন?`);
    }
  };

  const handleCashOut = () => {
    if (phase !== 'PLAYING' || goals === 0) return;
    const payout = Math.round(activeBet * currentMult);
    setPhase('CASHED');
    soundFx.playWin();
    setStatusMessage(`${goals} গোলে ক্যাশ আউট (${currentMult}×) = +${formatChips(payout)} কয়েন!`);
    onPayout(activeBet, payout, `${goals} গোল ক্যাশ আউট (${currentMult}×)`, 'গোল্ডেন পেনাল্টি');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">গোল্ডেন পেনাল্টি (ফুটবল)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            বল শট করে গোলরক্ষককে পরাজিত করুন · ১.৮৫× → ৩.৪× → ৬.২× → ১১.৫×
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs font-bold">
          {STREAK_MULTS.map((m, idx) => (
            <span
              key={m}
              className={`px-2.5 py-1 rounded border ${
                goals === idx + 1
                  ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                  : idx < goals
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              {m}×
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3 bg-[#091210]">
          {/* Goalpost Frame */}
          <div className="rounded-xl border-4 border-slate-200/80 bg-gradient-to-b from-[#0C3B24] to-[#082417] p-4 sm:p-5 space-y-3.5">
            <div className="grid grid-cols-3 gap-3">
              {ZONES.slice(0, 3).map((z) => {
                const isKicked = lastShot?.kicked === z.id;
                const isKeeper = lastShot?.keeper === z.id;
                return (
                  <button
                    key={z.id}
                    type="button"
                    disabled={phase !== 'PLAYING'}
                    onClick={() => handleKick(z.id)}
                    className={`h-20 rounded-lg border-2 flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-all ${
                      isKicked
                        ? lastShot?.scored
                          ? 'border-emerald-300 bg-emerald-500/30 text-white'
                          : 'border-rose-400 bg-rose-500/30 text-white'
                        : phase === 'PLAYING'
                          ? 'border-white/30 bg-black/25 hover:border-amber-300 hover:bg-amber-500/20 text-white cursor-pointer'
                          : 'border-white/15 bg-black/20 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <span>{z.label}</span>
                    {isKicked && <span className="text-[11px]">{lastShot?.scored ? '⚽ গোল!' : '🧤 সেভ'}</span>}
                    {!isKicked && isKeeper && <span className="text-[10px] text-amber-300">🧤</span>}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
              {ZONES.slice(3).map((z) => {
                const isKicked = lastShot?.kicked === z.id;
                const isKeeper = lastShot?.keeper === z.id;
                return (
                  <button
                    key={z.id}
                    type="button"
                    disabled={phase !== 'PLAYING'}
                    onClick={() => handleKick(z.id)}
                    className={`h-20 rounded-lg border-2 flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-all ${
                      isKicked
                        ? lastShot?.scored
                          ? 'border-emerald-300 bg-emerald-500/30 text-white'
                          : 'border-rose-400 bg-rose-500/30 text-white'
                        : phase === 'PLAYING'
                          ? 'border-white/30 bg-black/25 hover:border-amber-300 hover:bg-amber-500/20 text-white cursor-pointer'
                          : 'border-white/15 bg-black/20 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <span>{z.label}</span>
                    {isKicked && <span className="text-[11px]">{lastShot?.scored ? '⚽ গোল!' : '🧤 সেভ'}</span>}
                    {!isKicked && isKeeper && <span className="text-[10px] text-amber-300">🧤</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-center py-2 px-3 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200">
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
                disabled={phase === 'PLAYING' || amt > balance}
                onClick={() => setBet(amt)}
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

          {phase === 'PLAYING' ? (
            <button
              type="button"
              disabled={goals === 0}
              onClick={handleCashOut}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              {goals > 0
                ? `ক্যাশ আউট (${formatChips(Math.round(activeBet * currentMult))})`
                : 'গোলপোস্টে শট নিন'}
            </button>
          ) : (
            <button
              type="button"
              disabled={bet > balance || balance <= 0}
              onClick={startShootout}
              className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              শুটআউট শুরু ({bet})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
