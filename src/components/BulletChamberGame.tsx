import {CircleDot, ShieldAlert} from 'lucide-react';
import {useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface BulletChamberGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const CHAMBERS = 6;
const BET_OPTIONS = [10, 25, 50, 100, 250];
const BULLET_OPTIONS = [1, 2, 3];

function calcNextMult(bullets: number, pulledSafeCount: number): number {
  let mult = 1;
  for (let i = 0; i < pulledSafeCount; i++) {
    const remaining = CHAMBERS - i;
    const safeRemaining = remaining - bullets;
    if (safeRemaining <= 0) break;
    mult *= remaining / safeRemaining;
  }
  return Number((mult * 0.96).toFixed(2));
}

export function BulletChamberGame({balance, onPlaceBet, onPayout}: BulletChamberGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [bullets, setBullets] = useState<number>(1);
  const [phase, setPhase] = useState<'IDLE' | 'LOADED' | 'BANG' | 'CASHED'>('IDLE');
  const [liveSlots, setLiveSlots] = useState<Set<number>>(new Set());
  const [pulledSlots, setPulledSlots] = useState<number[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>(
    'চেম্বারে ১–৩টি গুলি ভরে স্পিন করুন — গুলি ছাড়া প্রতি ট্রিগারে বাড়বে মাল্টিপ্লায়ার!'
  );

  const safePulls = pulledSlots.length;
  const currentMult = safePulls > 0 ? calcNextMult(bullets, safePulls) : 1.0;

  const handleLoadSpin = () => {
    if (phase === 'LOADED' || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const indices = [0, 1, 2, 3, 4, 5];
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    setLiveSlots(new Set(indices.slice(0, bullets)));
    setPulledSlots([]);
    setActiveBet(bet);
    setPhase('LOADED');
    setStatusMessage('চেম্বার ঘোরানো হয়েছে! ট্রিগার টানুন অথবা ক্যাশ আউট করুন');
    soundFx.playChip();
  };

  const handlePullTrigger = () => {
    if (phase !== 'LOADED') return;
    const nextSlot = pulledSlots.length;
    if (nextSlot >= CHAMBERS) return;

    const isBang = liveSlots.has(nextSlot);
    if (isBang) {
      setPulledSlots((prev) => [...prev, nextSlot]);
      setPhase('BANG');
      soundFx.playLose();
      setStatusMessage(`ধাম! ${nextSlot + 1} নম্বর চেম্বারে গুলি ছিল — রাউন্ড শেষ`);
      onPayout(activeBet, 0, `${bullets} গুলি · চেম্বার #${nextSlot + 1}-এ মিস`, 'বুলেট চেম্বার');
      return;
    }

    const nextSafe = [...pulledSlots, nextSlot];
    setPulledSlots(nextSafe);
    const nextMult = calcNextMult(bullets, nextSafe.length);

    if (nextSafe.length === CHAMBERS - bullets) {
      const payout = Math.round(activeBet * nextMult);
      setPhase('CASHED');
      soundFx.playWin();
      setStatusMessage(`সব নিরাপদ চেম্বার শেষ! গ্র্যান্ড জয় ${nextMult}× (+${formatChips(payout)} কয়েন)`);
      onPayout(activeBet, payout, `সব নিরাপদ (${nextMult}×)`, 'বুলেট চেম্বার');
    } else {
      soundFx.playTick(720);
      setStatusMessage(`ক্লিক — খালি চেম্বার! (${nextMult}×) আরও টানবেন নাকি ক্যাশ আউট করবেন?`);
    }
  };

  const handleCashOut = () => {
    if (phase !== 'LOADED' || safePulls === 0) return;
    const payout = Math.round(activeBet * currentMult);
    setPhase('CASHED');
    soundFx.playWin();
    setStatusMessage(`সফল ক্যাশ আউট ${currentMult}×! জিতেছেন ${formatChips(payout)} কয়েন`);
    onPayout(activeBet, payout, `${safePulls} চেম্বার নিরাপদ (${currentMult}×)`, 'বুলেট চেম্বার');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">বুলেট চেম্বার (৬-শট)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ৬ চেম্বার রিভলভার · খালি চেম্বারে ট্রিগার পড়লেই মাল্টিপ্লায়ার বাড়বে
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-slate-400">বর্তমান মাল্টিপ্লায়ার</p>
          <p className="text-2xl font-mono tabular-nums font-bold text-amber-400">
            {currentMult.toFixed(2)}×
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3 bg-[#090D14]">
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {Array.from({length: CHAMBERS}, (_, idx) => {
              const isPulled = pulledSlots.includes(idx);
              const isBang = isPulled && liveSlots.has(idx);
              const showHiddenBullet = (phase === 'BANG' || phase === 'CASHED') && liveSlots.has(idx);

              return (
                <div
                  key={idx}
                  className={`h-24 rounded-xl border-2 flex flex-col items-center justify-center gap-1.5 ${
                    isBang
                      ? 'border-rose-500 bg-rose-950/60'
                      : isPulled
                        ? 'border-emerald-500 bg-emerald-950/40'
                        : showHiddenBullet
                          ? 'border-amber-500/60 bg-amber-950/25'
                          : 'border-slate-700 bg-[#131C2A]'
                  }`}
                >
                  {isBang || showHiddenBullet ? (
                    <ShieldAlert className="w-6 h-6 text-rose-400" />
                  ) : (
                    <CircleDot
                      className={`w-6 h-6 ${isPulled ? 'text-emerald-400' : 'text-slate-500'}`}
                    />
                  )}
                  <span className="text-[11px] font-mono text-slate-300">চেম্বার {idx + 1}</span>
                </div>
              );
            })}
          </div>

          <div className="text-center py-2 px-3 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200">
            {statusMessage}
          </div>
        </div>

        <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-400 mr-1">গুলি:</span>
              {BULLET_OPTIONS.map((b) => (
                <button
                  key={b}
                  type="button"
                  disabled={phase === 'LOADED'}
                  onClick={() => setBullets(b)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border cursor-pointer disabled:opacity-45 ${
                    bullets === b
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  {b}টি গুলি
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-400 mr-1">বাজি:</span>
              {BET_OPTIONS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={phase === 'LOADED' || amt > balance}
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
          </div>

          {phase === 'LOADED' ? (
            <div className="flex flex-wrap items-center gap-2">
              {safePulls > 0 && (
                <button
                  type="button"
                  onClick={handleCashOut}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-colors cursor-pointer"
                >
                  ক্যাশ আউট ({formatChips(Math.round(activeBet * currentMult))})
                </button>
              )}
              <button
                type="button"
                onClick={handlePullTrigger}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm transition-colors cursor-pointer"
              >
                ট্রিগার টানুন
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={bet > balance || balance <= 0}
              onClick={handleLoadSpin}
              className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              চেম্বার লোড করুন ({bet})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
