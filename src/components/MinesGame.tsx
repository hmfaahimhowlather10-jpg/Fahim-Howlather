import {Bomb, Gem} from 'lucide-react';
import {useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface MinesGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const GRID_SIZE = 25;
const BET_OPTIONS = [10, 25, 50, 100, 250];
const MINE_OPTIONS = [3, 5, 7];

function computeMinesMultiplier(safeRevealed: number, mines: number): number {
  if (safeRevealed <= 0) return 1;
  let prob = 1;
  for (let i = 0; i < safeRevealed; i++) {
    prob *= (GRID_SIZE - mines - i) / (GRID_SIZE - i);
  }
  return Number((0.97 / prob).toFixed(2));
}

export function MinesGame({balance, onPlaceBet, onPayout}: MinesGameProps) {
  const [bet, setBet] = useState<number>(50);
  const [mineCount, setMineCount] = useState<number>(3);
  const [phase, setPhase] = useState<'IDLE' | 'PLAYING' | 'BUSTED' | 'CASHED'>('IDLE');
  const [minePositions, setMinePositions] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [activeBet, setActiveBet] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ও মাইন সংখ্যা বেছে নিয়ে খেলা শুরু করুন'
  );

  const safeCount = phase === 'BUSTED' ? Math.max(0, revealed.size - 1) : revealed.size;
  const currentMultiplier = computeMinesMultiplier(safeCount, mineCount);

  const startGame = () => {
    if (phase === 'PLAYING' || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const indices = Array.from({length: GRID_SIZE}, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    setMinePositions(new Set(indices.slice(0, mineCount)));
    setRevealed(new Set());
    setActiveBet(bet);
    setPhase('PLAYING');
    setStatusMessage('সুরক্ষিত ঘরে ক্লিক করে হীরা খুঁজুন — বোম এড়িয়ে চলুন!');
    soundFx.playChip();
  };

  const handleTileClick = (idx: number) => {
    if (phase !== 'PLAYING' || revealed.has(idx)) return;

    const nextRevealed = new Set(revealed);
    nextRevealed.add(idx);
    setRevealed(nextRevealed);

    if (minePositions.has(idx)) {
      soundFx.playLose();
      setPhase('BUSTED');
      setStatusMessage(`বোম বিস্ফোরণ! ${revealed.size}টি হীরা পরাজিত হয়েছে`);
      onPayout(activeBet, 0, `${mineCount} মাইন — বোম হিট`, 'গোল্ড মাইনস');
      return;
    }

    soundFx.playTick(620 + nextRevealed.size * 35);
    const nextMult = computeMinesMultiplier(nextRevealed.size, mineCount);

    if (nextRevealed.size === GRID_SIZE - mineCount) {
      const payout = Math.round(activeBet * nextMult);
      soundFx.playWin();
      setPhase('CASHED');
      setStatusMessage(`সব হীরা উদ্ধার (${nextMult}×)! +${formatChips(payout)} কয়েন!`);
      onPayout(activeBet, payout, `সম্পূর্ণ বোর্ড জয় (${nextMult}×)`, 'গোল্ড মাইনস');
    } else {
      setStatusMessage(`চমৎকার! বর্তমান মাল্টিপ্লায়ার ${nextMult}×`);
    }
  };

  const handleCashOut = () => {
    if (phase !== 'PLAYING' || revealed.size === 0) return;
    const payout = Math.round(activeBet * currentMultiplier);
    soundFx.playWin();
    setPhase('CASHED');
    setStatusMessage(
      `ক্যাশ আউট সম্পন্ন (${currentMultiplier}×)! +${formatChips(payout)} কয়েন`
    );
    onPayout(
      activeBet,
      payout,
      `${revealed.size} হীরা (${currentMultiplier}×)`,
      'গোল্ড মাইনস'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">গোল্ড মাইনস (৫×৫)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            বোম এড়িয়ে হীরা খুলুন · যেকোনো সময় ক্যাশ আউট করুন
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">বর্তমান গুণিতক</p>
          <p className="text-xl font-mono tabular-nums font-bold text-amber-400">
            {currentMultiplier.toFixed(2)}×
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden max-w-2xl mx-auto">
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-400 mr-1">বোম:</span>
              {MINE_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={phase === 'PLAYING'}
                  onClick={() => setMineCount(m)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border cursor-pointer disabled:opacity-50 ${
                    mineCount === m
                      ? 'bg-rose-600/25 border-rose-400 text-rose-200'
                      : 'bg-[#0B1218] border-slate-800 text-slate-300'
                  }`}
                >
                  {m} টি
                </button>
              ))}
            </div>
            <span className="text-xs text-amber-200">{statusMessage}</span>
          </div>

          <div className="grid grid-cols-5 gap-2.5 max-w-md mx-auto">
            {Array.from({length: GRID_SIZE}, (_, idx) => {
              const isRevealed = revealed.has(idx);
              const isMine = minePositions.has(idx);
              const showMine =
                (phase === 'BUSTED' || phase === 'CASHED') && isMine;
              const showGem = isRevealed && !isMine;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={phase !== 'PLAYING' || isRevealed}
                  onClick={() => handleTileClick(idx)}
                  className={`aspect-square rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                    showMine
                      ? 'bg-rose-950/80 border-rose-500/60 text-rose-400'
                      : showGem
                        ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-300'
                        : 'bg-[#0B1218] border-slate-700 hover:border-amber-400/60 hover:bg-slate-800'
                  }`}
                >
                  {showMine && <Bomb className="w-6 h-6" />}
                  {showGem && <Gem className="w-6 h-6" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Attached Start / Cash Out Dock on Grid Monitor */}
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
              disabled={revealed.size === 0}
              onClick={handleCashOut}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              ক্যাশ আউট ({formatChips(Math.round(activeBet * currentMultiplier))})
            </button>
          ) : (
            <button
              type="button"
              onClick={startGame}
              disabled={bet > balance || balance <= 0}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              নতুন বোর্ড শুরু করুন ({bet})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
