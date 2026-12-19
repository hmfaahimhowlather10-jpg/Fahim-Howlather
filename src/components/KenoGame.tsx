import {RotateCcw, Sparkles, Zap} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface KenoGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

type KenoRisk = 'classic' | 'medium' | 'high';

const TOTAL_NUMBERS = 40;
const MIN_PICKS = 3;
const MAX_PICKS = 8;
const DRAW_COUNT = 10;
const BET_OPTIONS = [10, 25, 50, 100, 250];

const RISK_OPTIONS: Array<{id: KenoRisk; label: string}> = [
  {id: 'classic', label: 'ক্লাসিক'},
  {id: 'medium', label: 'মাঝারি'},
  {id: 'high', label: 'হাই-জ্যাকপট'},
];

function getPaytable(pickCount: number, risk: KenoRisk): Record<number, number> {
  const baseByPicks: Record<number, Record<number, number>> = {
    3: {0: 0, 1: 0, 2: 2.2, 3: 14},
    4: {0: 0, 1: 0, 2: 1.5, 3: 5, 4: 26},
    5: {0: 0, 1: 0, 2: 1.2, 3: 3.5, 4: 12, 5: 50},
    6: {0: 0, 1: 0, 2: 1.1, 3: 3, 4: 8, 5: 25, 6: 80},
    7: {0: 0, 1: 0, 2: 0.8, 3: 2.4, 4: 6, 5: 18, 6: 48, 7: 110},
    8: {0: 0, 1: 0, 2: 0.6, 3: 2, 4: 5, 5: 14, 6: 35, 7: 80, 8: 150},
  };

  const base = baseByPicks[pickCount] ?? baseByPicks[6];
  const result: Record<number, number> = {};

  for (const [kStr, val] of Object.entries(base)) {
    const k = Number(kStr);
    if (val === 0) {
      result[k] = 0;
      continue;
    }
    if (risk === 'classic') {
      result[k] = k <= 2 ? Number((val * 1.25).toFixed(2)) : Number((val * 0.85).toFixed(2));
    } else if (risk === 'medium') {
      result[k] = val;
    } else {
      // high risk: lower low-match payouts, huge top payouts
      result[k] = k <= 2 ? 0 : Number((val * 1.45).toFixed(2));
    }
  }

  return result;
}

export function KenoGame({balance, onPlaceBet, onPayout}: KenoGameProps) {
  const [selected, setSelected] = useState<number[]>([3, 7, 14, 21, 28, 35]);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [powerBall, setPowerBall] = useState<number | null>(null);
  const [risk, setRisk] = useState<KenoRisk>('medium');
  const [turbo, setTurbo] = useState<boolean>(false);
  const [bet, setBet] = useState<number>(25);
  const [isDrawing, setIsDrawing] = useState(false);
  const [lastMatches, setLastMatches] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    '৩ থেকে ৮টি লাকি নম্বর বাছুন — ১০ম গোল্ডেন পাওয়ার বল মিললে পুরস্কার ২×!'
  );

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const paytable = getPaytable(Math.max(MIN_PICKS, selected.length), risk);

  const toggleNumber = (num: number) => {
    if (isDrawing) return;
    soundFx.playChip();
    setLastMatches(null);
    setSelected((prev) => {
      if (prev.includes(num)) return prev.filter((n) => n !== num);
      if (prev.length >= MAX_PICKS) return [...prev.slice(1), num];
      return [...prev, num];
    });
  };

  const handleQuickPick = () => {
    if (isDrawing) return;
    const targetLen = selected.length >= MIN_PICKS ? selected.length : 6;
    const pool = Array.from({length: TOTAL_NUMBERS}, (_, i) => i + 1);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    soundFx.playChip();
    setLastMatches(null);
    setSelected(pool.slice(0, targetLen).sort((a, b) => a - b));
  };

  const handleClear = () => {
    if (isDrawing) return;
    soundFx.playChip();
    setSelected([]);
    setDrawn([]);
    setPowerBall(null);
    setLastMatches(null);
  };

  const handleDraw = () => {
    if (
      isDrawing ||
      selected.length < MIN_PICKS ||
      selected.length > MAX_PICKS ||
      bet <= 0 ||
      bet > balance
    ) {
      return;
    }
    if (!onPlaceBet(bet)) return;

    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    const committedBet = bet;
    const picks = [...selected];
    const currentPaytable = getPaytable(picks.length, risk);

    setIsDrawing(true);
    setDrawn([]);
    setPowerBall(null);
    setLastMatches(null);
    setStatusMessage('লাকি কেনো বল ড্র হচ্ছে...');

    const pool = Array.from({length: TOTAL_NUMBERS}, (_, i) => i + 1);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const targetDraws = pool.slice(0, DRAW_COUNT);
    const goldenBall = targetDraws[DRAW_COUNT - 1];
    const stepDelay = turbo ? 65 : 155;

    targetDraws.forEach((num, idx) => {
      const t = window.setTimeout(() => {
        setDrawn((prev) => [...prev, num]);
        if (idx === DRAW_COUNT - 1) {
          setPowerBall(goldenBall);
        }
        soundFx.playTick(picks.includes(num) ? 880 : 480);

        if (idx === DRAW_COUNT - 1) {
          setIsDrawing(false);
          const matches = targetDraws.filter((n) => picks.includes(n)).length;
          setLastMatches(matches);
          const baseMult = currentPaytable[matches] ?? 0;
          const hitPower = picks.includes(goldenBall);
          const finalMult = hitPower && baseMult > 0 ? Number((baseMult * 2).toFixed(2)) : baseMult;
          const payout = Math.round(committedBet * finalMult);

          if (payout > 0) {
            soundFx.playWin();
            setStatusMessage(
              hitPower
                ? `গোল্ডেন পাওয়ার বল হিট (২×)! ${matches}/${picks.length} মিল (${finalMult}×) = ${formatChips(payout)} কয়েন!`
                : `${matches}/${picks.length} নম্বর মিলেছে (${finalMult}×)! আপনি জিতেছেন ${formatChips(payout)} কয়েন`
            );
          } else {
            soundFx.playLose();
            setStatusMessage(`${matches}/${picks.length} নম্বর মিলেছে — এবার পুরস্কার মেলেনি`);
          }

          onPayout(
            committedBet,
            payout,
            `${matches}/${picks.length} ম্যাচ${hitPower && payout > 0 ? ' + পাওয়ার বল ২×' : ''} (${finalMult}×)`,
            'লাকি কেনো'
          );
        }
      }, (idx + 1) * stepDelay);
      timersRef.current.push(t);
    });
  };

  const liveMatchCount = drawn.filter((n) => selected.includes(n)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">লাকি কেনো প্রো (১–৪০)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ৩–৮টি নম্বর পিক · রিস্ক মোড · ১০ম গোল্ডেন পাওয়ার বল মিললে পুরস্কার দ্বিগুণ!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDrawing}
            onClick={() => setTurbo((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50 ${
              turbo
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>টার্বো ড্র</span>
          </button>
          <button
            type="button"
            disabled={isDrawing}
            onClick={handleQuickPick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>অটো বাছুন</span>
          </button>
          <button
            type="button"
            disabled={isDrawing || selected.length === 0}
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-300 cursor-pointer disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>মুছুন</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
          <div className="p-4 sm:p-5 space-y-3.5">
            {/* Top Drawn Balls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B1218] border border-slate-800 rounded-xl px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span>নির্বাচিত:</span>
                <span className="font-mono tabular-nums font-bold text-amber-400">
                  {selected.length}/{MAX_PICKS}
                </span>
                <span aria-hidden="true">·</span>
                <span>মিল:</span>
                <span className="font-mono tabular-nums font-bold text-emerald-400">
                  {liveMatchCount}টি
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {drawn.length === 0 ? (
                  <span className="text-xs text-slate-500">ড্র হলে ১০টি বল এখানে দেখা যাবে</span>
                ) : (
                  drawn.map((num, idx) => {
                    const isHit = selected.includes(num);
                    const isGolden = idx === DRAW_COUNT - 1;
                    return (
                      <span
                        key={num}
                        className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-bold border ${
                          isGolden
                            ? isHit
                              ? 'bg-amber-400 border-amber-200 text-slate-950 ring-2 ring-emerald-400'
                              : 'bg-amber-500/25 border-amber-400 text-amber-300'
                            : isHit
                              ? 'bg-emerald-500 border-emerald-300 text-slate-950'
                              : 'bg-slate-800 border-slate-700 text-slate-200'
                        }`}
                      >
                        {num}
                      </span>
                    );
                  })
                )}
              </div>
            </div>

            {/* 40 Number Grid */}
            <div className="grid grid-cols-8 gap-2">
              {Array.from({length: TOTAL_NUMBERS}, (_, i) => {
                const num = i + 1;
                const isPicked = selected.includes(num);
                const isDrawn = drawn.includes(num);
                const isHit = isPicked && isDrawn;
                const isPower = powerBall === num;

                return (
                  <button
                    key={num}
                    type="button"
                    disabled={isDrawing}
                    onClick={() => toggleNumber(num)}
                    className={`h-10 sm:h-11 rounded-lg border font-mono text-sm font-bold transition-all cursor-pointer relative ${
                      isHit
                        ? isPower
                          ? 'bg-amber-400 border-emerald-300 text-slate-950 ring-2 ring-amber-300 scale-105'
                          : 'bg-emerald-500 border-emerald-300 text-slate-950'
                        : isDrawn
                          ? isPower
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                          : isPicked
                            ? 'bg-amber-500 border-amber-300 text-slate-950'
                            : 'bg-[#0B1218] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {num}
                    {isPower && (
                      <span className="absolute -top-1 -right-1 text-[9px] leading-none text-amber-300">
                        ★
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="text-center py-2 px-3 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200">
              {statusMessage}
            </div>
          </div>

          {/* Attached Risk + Bet + Draw Controls Dock on Board Monitor */}
          <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-400 mr-1">রিস্ক:</span>
                {RISK_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isDrawing}
                    onClick={() => setRisk(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer disabled:opacity-50 ${
                      risk === opt.id
                        ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-400 mr-1">বাজি:</span>
                {BET_OPTIONS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={isDrawing || amt > balance}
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

            <button
              type="button"
              onClick={handleDraw}
              disabled={isDrawing || selected.length < MIN_PICKS || bet > balance || balance <= 0}
              className="px-7 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              {isDrawing
                ? 'ড্র চলছে...'
                : selected.length < MIN_PICKS
                  ? `কমপক্ষে ${MIN_PICKS}টি নম্বর বাছুন`
                  : `ড্র করুন (${bet})`}
            </button>
          </div>
        </div>

        {/* Dynamic Paytable */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#111923] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-base font-semibold text-white">
              পুরস্কার তালিকা ({Math.max(MIN_PICKS, selected.length)} পিক)
            </h2>
            <span className="text-xs text-amber-300">★ পাওয়ার বল = ২×</span>
          </div>

          <div className="divide-y divide-slate-800/70 text-sm">
            {Array.from({length: Math.max(MIN_PICKS, selected.length) + 1}, (_, idx) => {
              const m = Math.max(MIN_PICKS, selected.length) - idx;
              const mult = paytable[m] ?? 0;
              if (mult <= 0) return null;
              const isHighlighted = lastMatches === m || (isDrawing && liveMatchCount === m);

              return (
                <div
                  key={m}
                  className={`py-2.5 px-2 rounded flex items-center justify-between transition-colors ${
                    isHighlighted ? 'bg-emerald-500/15 text-emerald-300 font-semibold' : ''
                  }`}
                >
                  <span className="text-slate-300">{m} টি নম্বর মিললে</span>
                  <span className="font-mono tabular-nums font-bold text-amber-400">
                    {mult}× ({formatChips(Math.round(bet * mult))})
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
