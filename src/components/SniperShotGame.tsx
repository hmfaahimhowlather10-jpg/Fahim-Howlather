import {Crosshair, Target} from 'lucide-react';
import {useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface SniperShotGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

interface TargetSlot {
  id: number;
  label: string;
  mult: number;
  revealed: boolean;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const TARGET_POOL = [
  {label: 'বুলসআই ১০×', mult: 10},
  {label: 'গোল্ড ৩.৫×', mult: 3.5},
  {label: 'সিলভার ২×', mult: 2},
  {label: 'ব্রোঞ্জ ১.৪×', mult: 1.4},
  {label: 'ফাঁকা', mult: 0},
  {label: 'মিস', mult: 0},
];

function createTargets(): TargetSlot[] {
  const pool = [...TARGET_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.map((t, idx) => ({
    id: idx,
    label: t.label,
    mult: t.mult,
    revealed: false,
  }));
}

export function SniperShotGame({balance, onPlaceBet, onPayout}: SniperShotGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [phase, setPhase] = useState<'IDLE' | 'AIMING' | 'SHOT'>('IDLE');
  const [targets, setTargets] = useState<TargetSlot[]>(() => createTargets());
  const [shotIdx, setShotIdx] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে ৬টি চলন্ত টার্গেটের যেকোনো ১টিতে গুলি করুন — ১০× পর্যন্ত পুরস্কার!'
  );

  const handleLoadWeapon = () => {
    if (phase === 'AIMING' || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    setActiveBet(bet);
    setTargets(createTargets());
    setShotIdx(null);
    setPhase('AIMING');
    setStatusMessage('টার্গেট লক হয়েছে! এবার ৬টির মধ্যে যেকোনো ১টি টার্গেটে ক্লিক করে গুলি করুন');
    soundFx.playChip();
  };

  const handleShoot = (idx: number) => {
    if (phase !== 'AIMING') return;

    const hit = targets[idx];
    setTargets((prev) => prev.map((t) => ({...t, revealed: true})));
    setShotIdx(idx);
    setPhase('SHOT');

    const payout = Math.round(activeBet * hit.mult);
    if (payout > 0) {
      soundFx.playWin();
      setStatusMessage(
        `সঠিক নিশানা (${hit.label})! আপনি জিতেছেন ${formatChips(payout)} কয়েন`
      );
    } else {
      soundFx.playLose();
      setStatusMessage(`গুলি ফাঁকা টার্গেটে লেগেছে (${hit.label}) — আবার চেষ্টা করুন`);
    }

    onPayout(activeBet, payout, `টার্গেট #${idx + 1}: ${hit.label}`, 'টার্গেট শ্যুটার');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">টার্গেট শ্যুটার (Sniper)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ৬টি টার্গেটের শ্যুটিং রেঞ্জ · নিশানা ঠিক থাকলে ১.৪× থেকে ১০× পর্যন্ত পুরস্কার
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-amber-300 font-medium">
          <Crosshair className="w-4 h-4" />
          <span>বুলসআই = ১০×</span>
        </span>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3 bg-[#080D14]">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            {targets.map((t, idx) => {
              const isShot = shotIdx === idx;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={phase !== 'AIMING'}
                  onClick={() => handleShoot(idx)}
                  className={`h-24 sm:h-28 rounded-xl border-2 flex flex-col items-center justify-center gap-2 transition-all ${
                    t.revealed
                      ? isShot
                        ? t.mult > 0
                          ? 'border-emerald-400 bg-emerald-950/60 scale-105'
                          : 'border-rose-500 bg-rose-950/60'
                        : 'border-slate-800 bg-[#0E1520] opacity-55'
                      : phase === 'AIMING'
                        ? 'border-amber-500/45 bg-[#131D2B] hover:border-rose-400 hover:bg-rose-500/10 cursor-crosshair'
                        : 'border-slate-800 bg-[#0E1520] opacity-75 cursor-not-allowed'
                  }`}
                >
                  {t.revealed ? (
                    <>
                      <span
                        className={`text-base font-mono font-extrabold ${
                          t.mult >= 3.5
                            ? 'text-amber-300'
                            : t.mult > 0
                              ? 'text-emerald-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {t.label}
                      </span>
                      {isShot && <span className="text-[10px] text-slate-300">আপনার গুলি</span>}
                    </>
                  ) : (
                    <>
                      <Target
                        className={`w-8 h-8 ${
                          phase === 'AIMING' ? 'text-rose-400' : 'text-slate-500'
                        }`}
                      />
                      <span className="text-xs font-medium text-slate-300">টার্গেট {idx + 1}</span>
                    </>
                  )}
                </button>
              );
            })}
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
                disabled={phase === 'AIMING' || amt > balance}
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

          <button
            type="button"
            disabled={phase === 'AIMING' || bet > balance || balance <= 0}
            onClick={handleLoadWeapon}
            className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            <Crosshair className="w-4 h-4" />
            <span>{phase === 'AIMING' ? 'যেকোনো টার্গেটে গুলি করুন' : `শুট রাউন্ড শুরু (${bet})`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
