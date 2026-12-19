import {Award, Bomb, Gem} from 'lucide-react';
import {useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface TowerClimbGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const FLOOR_MULTS = [1.3, 1.75, 2.35, 3.2, 4.4, 6.2, 9.0, 14.0];

export function TowerClimbGame({balance, onPlaceBet, onPayout}: TowerClimbGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [phase, setPhase] = useState<'IDLE' | 'CLIMBING' | 'LOST' | 'CASHED'>('IDLE');
  const [currentFloor, setCurrentFloor] = useState<number>(0);
  const [trapCols, setTrapCols] = useState<number[]>([]);
  const [pickedCols, setPickedCols] = useState<number[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে টাওয়ারের ১ম তলার সঠিক দরজা বাছুন — ৮ম তলা পর্যন্ত ১৪× পুরস্কার!'
  );

  const startClimb = () => {
    if (phase === 'CLIMBING' || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const traps = FLOOR_MULTS.map(() => Math.floor(Math.random() * 4));
    setTrapCols(traps);
    setPickedCols([]);
    setCurrentFloor(0);
    setActiveBet(bet);
    setPhase('CLIMBING');
    setStatusMessage('১ম তলার ৪টি দরজার মধ্যে থেকে নিরাপদ হীরার দরজা বাছুন!');
    soundFx.playChip();
  };

  const pickDoor = (floorIdx: number, colIdx: number) => {
    if (phase !== 'CLIMBING' || floorIdx !== currentFloor) return;

    const nextPicked = [...pickedCols, colIdx];
    setPickedCols(nextPicked);

    if (trapCols[floorIdx] === colIdx) {
      setPhase('LOST');
      soundFx.playLose();
      setStatusMessage(`${floorIdx + 1}নং তলায় বোমায় পড়েছেন! বাজি শেষ`);
      onPayout(activeBet, 0, `${floorIdx + 1}নং তলায় ক্র্যাশ`, 'ট্রেজার টাওয়ার');
      return;
    }

    const reachedMult = FLOOR_MULTS[floorIdx];
    if (floorIdx === FLOOR_MULTS.length - 1) {
      const payout = Math.round(activeBet * reachedMult);
      setPhase('CASHED');
      soundFx.playWin();
      setStatusMessage(`শীর্ষে পৌঁছেছেন! গ্র্যান্ড ${reachedMult}× (+${formatChips(payout)} কয়েন)!`);
      onPayout(activeBet, payout, `টাওয়ার শীর্ষ (${reachedMult}×)`, 'ট্রেজার টাওয়ার');
    } else {
      setCurrentFloor(floorIdx + 1);
      soundFx.playTick(540 + floorIdx * 55);
      setStatusMessage(
        `${floorIdx + 1}নং তলা পার (${reachedMult}×)! পরের তলায় উঠবেন নাকি ক্যাশ আউট?`
      );
    }
  };

  const handleCashOut = () => {
    if (phase !== 'CLIMBING' || currentFloor === 0) return;
    const mult = FLOOR_MULTS[currentFloor - 1];
    const payout = Math.round(activeBet * mult);
    setPhase('CASHED');
    soundFx.playWin();
    setStatusMessage(`${currentFloor} তলা থেকে ক্যাশ আউট (${mult}×)! পেলেন ${formatChips(payout)} কয়েন`);
    onPayout(activeBet, payout, `${currentFloor} তলা ক্যাশ আউট (${mult}×)`, 'ট্রেজার টাওয়ার');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">ট্রেজার টাওয়ার (Treasure Tower)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            প্রতি তলায় ৪টি দরজার মধ্যে ১টি বোমা · ধাপে ধাপে ১৪× পর্যন্ত উঠুন অথবা ক্যাশ আউট নিন
          </p>
        </div>

        <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#111923] border border-slate-800 text-xs font-mono text-amber-300">
          <Award className="w-4 h-4" />
          <span>
            বর্তমান ধাপ: {currentFloor > 0 ? `${FLOOR_MULTS[currentFloor - 1]}×` : '১.০×'}
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] p-6 space-y-5 overflow-hidden">
        <div className="space-y-2 max-w-2xl mx-auto">
          {[...FLOOR_MULTS]
            .map((mult, idx) => ({mult, idx}))
            .reverse()
            .map(({mult, idx}) => {
              const isActive = phase === 'CLIMBING' && idx === currentFloor;
              const isCompleted = idx < pickedCols.length && !(phase === 'LOST' && idx === currentFloor);
              const isFailed = phase === 'LOST' && idx === currentFloor;
              const reveal = phase === 'LOST' || phase === 'CASHED' || isCompleted;

              return (
                <div
                  key={idx}
                  className={`grid grid-cols-12 items-center gap-2 p-2 rounded-xl border ${
                    isActive
                      ? 'border-amber-400/70 bg-amber-500/10'
                      : isFailed
                        ? 'border-rose-500/60 bg-rose-950/35'
                        : isCompleted
                          ? 'border-emerald-500/40 bg-emerald-950/25'
                          : 'border-slate-800 bg-[#0B1218]'
                  }`}
                >
                  <div className="col-span-3 sm:col-span-2 text-xs font-mono font-bold text-amber-300 pl-2">
                    {idx + 1}. {mult}×
                  </div>
                  <div className="col-span-9 sm:col-span-10 grid grid-cols-4 gap-2">
                    {[0, 1, 2, 3].map((col) => {
                      const pickedThis = pickedCols[idx] === col;
                      const isTrap = trapCols[idx] === col;
                      return (
                        <button
                          key={col}
                          type="button"
                          disabled={!isActive}
                          onClick={() => pickDoor(idx, col)}
                          className={`h-10 rounded-lg border flex items-center justify-center transition-colors ${
                            reveal && pickedThis && isTrap
                              ? 'bg-rose-600/30 border-rose-400 text-rose-300'
                              : reveal && isTrap
                                ? 'bg-rose-950/40 border-rose-500/40 text-rose-400'
                                : pickedThis
                                  ? 'bg-emerald-600/30 border-emerald-400 text-emerald-300'
                                  : isActive
                                    ? 'bg-[#132030] border-amber-400/40 hover:bg-amber-500/20 text-amber-200 cursor-pointer'
                                    : 'bg-[#0E1621] border-slate-800 text-slate-600'
                          }`}
                        >
                          {reveal && isTrap ? (
                            <Bomb className="w-4 h-4" />
                          ) : pickedThis ? (
                            <Gem className="w-4 h-4" />
                          ) : (
                            <span className="text-xs font-mono">?</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
        </div>

        <div className="text-center py-2.5 px-4 rounded-lg bg-[#0B1218] border border-slate-800 text-sm text-amber-200">
          {statusMessage}
        </div>

        <div className="p-4 bg-[#0B1218] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 -mx-6 -mb-6 mt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={phase === 'CLIMBING' || amt > balance}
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

          {phase === 'CLIMBING' ? (
            <button
              type="button"
              disabled={currentFloor === 0}
              onClick={handleCashOut}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              {currentFloor > 0
                ? `ক্যাশ আউট (${formatChips(Math.round(activeBet * FLOOR_MULTS[currentFloor - 1]))})`
                : 'প্রথম তলার দরজা বাছুন'}
            </button>
          ) : (
            <button
              type="button"
              onClick={startClimb}
              disabled={bet > balance || balance <= 0}
              className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              টাওয়ার আরোহণ শুরু ({bet})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
