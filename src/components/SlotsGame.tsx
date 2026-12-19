import {
  Bell,
  Cherry,
  Citrus,
  Clover,
  Coins,
  Crown,
  Diamond,
  Flame,
  RotateCw,
  Spade,
  Star,
  Sun,
  Trophy,
  Zap,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface SlotsGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: 'স্লট ৭৭৭') => void;
}

type SymbolId =
  | '777'
  | '333'
  | '222'
  | '111'
  | 'crown'
  | 'diamond'
  | 'trophy'
  | 'bell'
  | 'coins'
  | 'clover'
  | 'flame'
  | 'zap'
  | 'star'
  | 'sun'
  | 'spade'
  | 'citrus'
  | 'cherry';

interface SlotSymbol {
  id: SymbolId;
  label: string;
  weight: number;
  tripleMultiplier: number;
  pairMultiplier: number;
  isBonusPrize?: boolean;
}

const SLOT_SYMBOLS: SlotSymbol[] = [
  {id: '777', label: '৭৭৭', weight: 2, tripleMultiplier: 20, pairMultiplier: 3, isBonusPrize: true},
  {id: '333', label: '৩৩৩', weight: 3, tripleMultiplier: 18, pairMultiplier: 2.5, isBonusPrize: true},
  {id: '222', label: '২২২', weight: 4, tripleMultiplier: 16, pairMultiplier: 2.5, isBonusPrize: true},
  {id: '111', label: '১১১', weight: 8, tripleMultiplier: 10, pairMultiplier: 2, isBonusPrize: true},
  {id: 'crown', label: 'মুকুট', weight: 6, tripleMultiplier: 9, pairMultiplier: 1.5},
  {id: 'diamond', label: 'হীরা', weight: 6, tripleMultiplier: 8, pairMultiplier: 1.5},
  {id: 'trophy', label: 'ট্রফি', weight: 7, tripleMultiplier: 7, pairMultiplier: 0},
  {id: 'bell', label: 'ঘণ্টা', weight: 8, tripleMultiplier: 6, pairMultiplier: 0},
  {id: 'coins', label: 'স্বর্ণমুদ্রা', weight: 8, tripleMultiplier: 5.5, pairMultiplier: 0},
  {id: 'clover', label: 'ক্লোভার', weight: 9, tripleMultiplier: 5, pairMultiplier: 0},
  {id: 'flame', label: 'অগ্নি', weight: 9, tripleMultiplier: 4.5, pairMultiplier: 0},
  {id: 'zap', label: 'বজ্র', weight: 9, tripleMultiplier: 4, pairMultiplier: 0},
  {id: 'star', label: 'তারা', weight: 10, tripleMultiplier: 3.5, pairMultiplier: 0},
  {id: 'sun', label: 'সূর্য', weight: 10, tripleMultiplier: 3, pairMultiplier: 0},
  {id: 'spade', label: 'ইস্কাবন', weight: 10, tripleMultiplier: 2.5, pairMultiplier: 0},
  {id: 'citrus', label: 'লেবু', weight: 10, tripleMultiplier: 2.5, pairMultiplier: 0},
  {id: 'cherry', label: 'চেরি', weight: 12, tripleMultiplier: 2, pairMultiplier: 1.5},
];

const REEL_ORDER: SymbolId[] = SLOT_SYMBOLS.map((s) => s.id);
const BONUS_PRIZE_IDS: SymbolId[] = ['111', '222', '333', '777'];
const SPIN_COUNTER_STORAGE_KEY = 'royal_felt_slot_spin_counter_v1';
const BONUS_TARGET_STORAGE_KEY = 'royal_felt_slot_bonus_target_v1';
const BONUS_ENABLED_STORAGE_KEY = 'royal_felt_slot_bonus_enabled_v1';
const BET_AMOUNTS = [10, 25, 50, 100, 250];

function pickNextBonusTarget(): number {
  return Math.random() < 0.5 ? 18 : 19;
}

function pickWeightedSymbolIndex(): number {
  const totalWeight = SLOT_SYMBOLS.reduce((sum, s) => sum + s.weight, 0);
  let r = Math.random() * totalWeight;
  for (let i = 0; i < SLOT_SYMBOLS.length; i++) {
    r -= SLOT_SYMBOLS[i].weight;
    if (r <= 0) return i;
  }
  return SLOT_SYMBOLS.length - 1;
}

function pickMilestoneBonusIndex(): number {
  // 111 lands most frequently on 18/19 spin milestones (70% 111, 15% 222, 8% 333, 7% 777)
  const r = Math.random();
  let chosenId: SymbolId = '111';
  if (r > 0.93) chosenId = '777';
  else if (r > 0.85) chosenId = '333';
  else if (r > 0.7) chosenId = '222';
  return REEL_ORDER.indexOf(chosenId);
}

function getNeighborIndex(centerIdx: number, offset: number): number {
  const len = REEL_ORDER.length;
  return (centerIdx + offset + len) % len;
}

function ReelSymbolVisual({id, compact = false}: {id: SymbolId; compact?: boolean}) {
  const iconCls = compact ? 'w-5 h-5' : 'w-10 h-10 sm:w-11 sm:h-11';
  switch (id) {
    case '777':
      return (
        <span
          className={`font-mono font-extrabold tracking-tight text-amber-400 ${
            compact ? 'text-sm' : 'text-3xl sm:text-4xl'
          }`}
        >
          777
        </span>
      );
    case '333':
      return (
        <span
          className={`font-mono font-extrabold tracking-tight text-emerald-400 ${
            compact ? 'text-sm' : 'text-3xl sm:text-4xl'
          }`}
        >
          333
        </span>
      );
    case '222':
      return (
        <span
          className={`font-mono font-extrabold tracking-tight text-sky-400 ${
            compact ? 'text-sm' : 'text-3xl sm:text-4xl'
          }`}
        >
          222
        </span>
      );
    case '111':
      return (
        <span
          className={`font-mono font-extrabold tracking-tight text-rose-400 ${
            compact ? 'text-sm' : 'text-3xl sm:text-4xl'
          }`}
        >
          111
        </span>
      );
    case 'crown':
      return <Crown className={`${iconCls} text-amber-300`} />;
    case 'diamond':
      return <Diamond className={`${iconCls} text-sky-400`} />;
    case 'trophy':
      return <Trophy className={`${iconCls} text-yellow-400`} />;
    case 'bell':
      return <Bell className={`${iconCls} text-amber-200`} />;
    case 'coins':
      return <Coins className={`${iconCls} text-yellow-300`} />;
    case 'clover':
      return <Clover className={`${iconCls} text-emerald-400`} />;
    case 'flame':
      return <Flame className={`${iconCls} text-orange-400`} />;
    case 'zap':
      return <Zap className={`${iconCls} text-cyan-300`} />;
    case 'star':
      return <Star className={`${iconCls} text-yellow-200`} />;
    case 'sun':
      return <Sun className={`${iconCls} text-amber-400`} />;
    case 'spade':
      return <Spade className={`${iconCls} text-slate-200`} />;
    case 'citrus':
      return <Citrus className={`${iconCls} text-lime-400`} />;
    case 'cherry':
      return <Cherry className={`${iconCls} text-rose-400`} />;
  }
}

export function SlotsGame({balance, onPlaceBet, onPayout}: SlotsGameProps) {
  const [reelIndices, setReelIndices] = useState<[number, number, number]>([0, 1, 2]);
  const [spinningReels, setSpinningReels] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [bet, setBet] = useState<number>(25);
  const [statusMessage, setStatusMessage] = useState<string>(
    'স্পিন করুন — ১১১ (১০×), ২২২ (১৬×), ৭৭৭ (২০×) পুরস্কার জিতুন'
  );
  const [lastWin, setLastWin] = useState<number>(0);

  const [bonusModeEnabled, setBonusModeEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(BONUS_ENABLED_STORAGE_KEY);
      if (saved !== null) return saved === 'true';
    } catch {
      // Ignore storage access errors
    }
    return true;
  });

  const [bonusTarget, setBonusTarget] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BONUS_TARGET_STORAGE_KEY);
      if (saved === '18' || saved === '19') return Number(saved);
    } catch {
      // Ignore storage access errors
    }
    return pickNextBonusTarget();
  });

  const [spinProgress, setSpinProgress] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(SPIN_COUNTER_STORAGE_KEY);
      if (saved !== null) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed < 19) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return 0;
  });

  const timersRef = useRef<number[]>([]);
  const intervalRef = useRef<number | null>(null);
  const spinningRef = useRef<[boolean, boolean, boolean]>([false, false, false]);

  useEffect(() => {
    try {
      localStorage.setItem(SPIN_COUNTER_STORAGE_KEY, String(spinProgress));
    } catch {
      // Ignore storage access errors
    }
  }, [spinProgress]);

  useEffect(() => {
    try {
      localStorage.setItem(BONUS_TARGET_STORAGE_KEY, String(bonusTarget));
    } catch {
      // Ignore storage access errors
    }
  }, [bonusTarget]);

  useEffect(() => {
    try {
      localStorage.setItem(BONUS_ENABLED_STORAGE_KEY, String(bonusModeEnabled));
    } catch {
      // Ignore storage access errors
    }
  }, [bonusModeEnabled]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const isSpinning = spinningReels.some(Boolean);

  const evaluateWin = (
    finalIndices: [number, number, number],
    betAmount: number,
    isMilestoneSpin: boolean
  ) => {
    const finalSymbols: [SymbolId, SymbolId, SymbolId] = [
      REEL_ORDER[finalIndices[0]],
      REEL_ORDER[finalIndices[1]],
      REEL_ORDER[finalIndices[2]],
    ];
    const [a, b, c] = finalSymbols;

    if (a === b && b === c) {
      const sym = SLOT_SYMBOLS.find((s) => s.id === a)!;
      const payout = Math.round(betAmount * sym.tripleMultiplier);
      soundFx.playWin();
      setLastWin(payout);

      if (BONUS_PRIZE_IDS.includes(a)) {
        setSpinProgress(0);
        setBonusTarget(pickNextBonusTarget());
      }

      setStatusMessage(
        isMilestoneSpin
          ? `${bonusTarget}তম স্পিন বোনাস! ৩টি ${sym.label} (${sym.tripleMultiplier}×) — +${formatChips(payout)} কয়েন!`
          : `দারুণ! ৩টি ${sym.label} (${sym.tripleMultiplier}×) — +${formatChips(payout)} কয়েন!`
      );
      onPayout(
        betAmount,
        payout,
        isMilestoneSpin
          ? `${bonusTarget} স্পিন বোনাস: ৩টি ${sym.label} (${sym.tripleMultiplier}x)`
          : `৩টি ${sym.label} (${sym.tripleMultiplier}x)`,
        'স্লট ৭৭৭'
      );
      return;
    }

    const counts = new Map<SymbolId, number>();
    for (const s of finalSymbols) counts.set(s, (counts.get(s) ?? 0) + 1);
    for (const sym of SLOT_SYMBOLS) {
      if ((counts.get(sym.id) ?? 0) === 2 && sym.pairMultiplier > 0) {
        const payout = Math.round(betAmount * sym.pairMultiplier);
        soundFx.playWin();
        setLastWin(payout);
        setStatusMessage(`২টি ${sym.label} মিলেছে — ${formatChips(payout)} কয়েন জয়!`);
        onPayout(betAmount, payout, `২টি ${sym.label} (${sym.pairMultiplier}x)`, 'স্লট ৭৭৭');
        return;
      }
    }

    soundFx.playLose();
    setLastWin(0);
    setStatusMessage('এই স্পিনে কোনো লাইন মেলেনি — আবার চেষ্টা করুন');
    onPayout(betAmount, 0, 'কোনো ম্যাচ হয়নি', 'স্লট ৭৭৭');
  };

  const handleSpin = () => {
    if (isSpinning || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    clearTimers();
    setLastWin(0);

    const nextCount = bonusModeEnabled ? spinProgress + 1 : spinProgress;
    const isMilestoneSpin = bonusModeEnabled && nextCount >= bonusTarget;
    if (bonusModeEnabled) {
      setSpinProgress(isMilestoneSpin ? bonusTarget : nextCount);
    }

    setStatusMessage(
      isMilestoneSpin
        ? `${bonusTarget}তম বোনাস স্পিন চলছে — ১১১ / ২২২ / ৩৩৩ / ৭৭৭ মিলবে!`
        : bonusModeEnabled
          ? `স্পিন চলছে (${nextCount}/${bonusTarget})...`
          : 'রিল ঘুরছে...'
    );

    spinningRef.current = [true, true, true];
    setSpinningReels([true, true, true]);

    let targets: [number, number, number];
    if (isMilestoneSpin) {
      const bonusIdx = pickMilestoneBonusIndex();
      targets = [bonusIdx, bonusIdx, bonusIdx];
    } else {
      targets = [
        pickWeightedSymbolIndex(),
        pickWeightedSymbolIndex(),
        pickWeightedSymbolIndex(),
      ];
    }

    const len = REEL_ORDER.length;
    intervalRef.current = window.setInterval(() => {
      const active = spinningRef.current;
      setReelIndices((prev) => [
        active[0] ? (prev[0] + 1) % len : prev[0],
        active[1] ? (prev[1] + 2) % len : prev[1],
        active[2] ? (prev[2] + 3) % len : prev[2],
      ]);
      soundFx.playTick(440);
    }, 80);

    const t1 = window.setTimeout(() => {
      spinningRef.current = [false, true, true];
      setSpinningReels([false, true, true]);
      setReelIndices((prev) => [targets[0], prev[1], prev[2]]);
      soundFx.playChip();
    }, 750);

    const t2 = window.setTimeout(() => {
      spinningRef.current = [false, false, true];
      setSpinningReels([false, false, true]);
      setReelIndices((prev) => [targets[0], targets[1], prev[2]]);
      soundFx.playChip();
    }, 1250);

    const t3 = window.setTimeout(() => {
      clearTimers();
      spinningRef.current = [false, false, false];
      setSpinningReels([false, false, false]);
      setReelIndices(targets);
      evaluateWin(targets, bet, isMilestoneSpin);
    }, 1750);

    timersRef.current = [t1, t2, t3];
  };

  const spinsLeft = Math.max(0, bonusTarget - spinProgress);
  const progressPercent = Math.min(100, Math.round((spinProgress / bonusTarget) * 100));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">ক্লাসিক স্লট ৭৭৭</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            ১৮/১৯ স্পিন পর পর বোনাস কাউন্টার · ৩টি ম্যাচ বা ২টি পেয়ারে পুরস্কার
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-slate-400">শেষ স্পিন জয়</p>
          <p className="text-lg font-mono tabular-nums font-bold text-emerald-400">
            {formatChips(lastWin)} কয়েন
          </p>
        </div>
      </div>

      {/* Compact Top Multipliers Strip */}
      <div className="rounded-xl border border-amber-500/25 bg-[#111923] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
          <span className="text-slate-400 font-sans">গুণ:</span>
          <span className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">
            ১১১=১০×
          </span>
          <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold">
            ২২২=১৬×
          </span>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
            ৩৩৩=১৮×
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
            ৭৭৭=২০×
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
            মুকুট=৯×
          </span>
          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
            হীরা=৮×
          </span>
        </div>

        <button
          type="button"
          onClick={() => setBonusModeEnabled((prev) => !prev)}
          disabled={isSpinning}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
            bonusModeEnabled
              ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
              : 'bg-slate-900 border-slate-700 text-slate-400'
          }`}
        >
          ১৮/১৯ বোনাস: {bonusModeEnabled ? 'চালু' : 'বন্ধ'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Slot Machine Cabinet + Close Bet & Spin Bar */}
        <div className="lg:col-span-8 rounded-2xl border-2 border-[#332218] bg-gradient-to-b from-[#17212E] to-[#0D141D] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between text-[11px] gap-2">
            <span className="text-amber-300 font-medium">
              {bonusModeEnabled
                ? `বোনাস প্রোগ্রেস (${bonusTarget} স্পিন)`
                : 'বোনাস কাউন্টার বন্ধ'}
            </span>
            {bonusModeEnabled && (
              <span className="font-mono tabular-nums text-slate-300">
                {spinProgress}/{bonusTarget}
                {spinsLeft === 1 && !isSpinning ? ' · পরেরটি বোনাস!' : ''}
              </span>
            )}
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                bonusModeEnabled
                  ? 'bg-gradient-to-r from-amber-500 to-emerald-400'
                  : 'bg-slate-700'
              }`}
              style={{width: `${bonusModeEnabled ? progressPercent : 0}%`}}
            />
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-[#080D14] overflow-hidden">
            <div className="grid grid-cols-3 gap-3 sm:gap-4 p-3.5 sm:p-4 relative">
              {reelIndices.map((centerIdx, idx) => {
                const topSym = REEL_ORDER[getNeighborIndex(centerIdx, -1)];
                const centerSym = REEL_ORDER[centerIdx];
                const bottomSym = REEL_ORDER[getNeighborIndex(centerIdx, 1)];
                const activeSpin = spinningReels[idx];

                return (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-700 bg-gradient-to-b from-[#0C131C] via-[#1B2736] to-[#0C131C] overflow-hidden shadow-inner flex flex-col items-center justify-between py-2 select-none"
                  >
                    <div className="h-7 flex items-center justify-center opacity-30 scale-75">
                      <ReelSymbolVisual id={topSym} compact />
                    </div>

                    <div
                      className={`w-full h-20 sm:h-24 border-y border-amber-400/35 bg-[#121C29]/80 flex flex-col items-center justify-center gap-1 ${
                        activeSpin ? 'animate-reel-spin opacity-85' : ''
                      }`}
                    >
                      <ReelSymbolVisual id={centerSym} />
                      <span className="text-[11px] text-slate-300 font-medium">
                        {SLOT_SYMBOLS[centerIdx].label}
                      </span>
                    </div>

                    <div className="h-7 flex items-center justify-center opacity-30 scale-75">
                      <ReelSymbolVisual id={bottomSym} compact />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Attached Bet & Spin Control Bar Directly Under Reels Monitor */}
            <div className="bg-[#0B1218] border-t border-amber-500/20 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-400 mr-1">বাজি:</span>
                {BET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={isSpinning || amt > balance}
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

              <button
                type="button"
                onClick={handleSpin}
                disabled={isSpinning || bet > balance || balance <= 0}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
                <span>{isSpinning ? 'ঘুরছে...' : `স্পিন করুন (${bet})`}</span>
              </button>
            </div>
          </div>

          <div className="text-center py-2 px-3 rounded-lg bg-black/35 border border-slate-800">
            <p className="text-xs sm:text-sm font-medium text-amber-200">{statusMessage}</p>
          </div>
        </div>

        {/* Compact Side Payout Reference */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#111923] p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <h2 className="text-sm font-semibold text-white">সব সিম্বল গুণ তালিকা</h2>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {SLOT_SYMBOLS.length} টি
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs max-h-[420px] overflow-y-auto pr-1">
            {SLOT_SYMBOLS.map((sym) => (
              <div
                key={sym.id}
                className={`p-2 rounded-lg border flex items-center justify-between gap-1.5 ${
                  sym.isBonusPrize
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-slate-800/80 bg-[#0B1218]'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-6 h-6 rounded bg-[#111923] border border-slate-800 flex items-center justify-center shrink-0">
                    <ReelSymbolVisual id={sym.id} compact />
                  </div>
                  <span className="text-slate-200 text-[11px] truncate">{sym.label}</span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-amber-400 font-bold shrink-0">
                  {sym.tripleMultiplier}×
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
