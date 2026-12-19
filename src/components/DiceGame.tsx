import {Dices} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface DiceGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: 'হাই-লো ডাইস') => void;
}

type DiceMarket = 'low' | 'seven' | 'high' | 'doubles';

const BET_OPTIONS = [10, 50, 100, 250, 500];

const PIP_POSITIONS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DieFace({value, rolling}: {value: number; rolling: boolean}) {
  const pips = PIP_POSITIONS[value] ?? PIP_POSITIONS[1];
  return (
    <div
      className={`w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#FDFBF7] border-2 border-stone-300 shadow-xl p-3.5 grid grid-cols-3 grid-rows-3 gap-1.5 transition-transform duration-150 ${
        rolling ? 'scale-95 rotate-6' : 'scale-100 rotate-0'
      }`}
    >
      {Array.from({length: 9}, (_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {pips.includes(idx) && <span className="w-3.5 h-3.5 rounded-full bg-[#111827]" />}
        </div>
      ))}
    </div>
  );
}

export function DiceGame({balance, onPlaceBet, onPayout}: DiceGameProps) {
  const [dice, setDice] = useState<[number, number]>([4, 3]);
  const [market, setMarket] = useState<DiceMarket>('high');
  const [bet, setBet] = useState<number>(50);
  const [isRolling, setIsRolling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('একটি অপশন বেছে নিয়ে ছক্কা চালুন');
  const [history, setHistory] = useState<Array<{sum: number; won: boolean}>>([]);

  const timerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    };
  }, []);

  const handleRoll = () => {
    if (isRolling || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    setIsRolling(true);
    setStatusMessage('ছক্কা ঘুরছে...');

    intervalRef.current = window.setInterval(() => {
      setDice([Math.ceil(Math.random() * 6), Math.ceil(Math.random() * 6)]);
      soundFx.playTick(520);
    }, 80);

    timerRef.current = window.setTimeout(() => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }

      const d1 = Math.ceil(Math.random() * 6);
      const d2 = Math.ceil(Math.random() * 6);
      const sum = d1 + d2;
      const isDouble = d1 === d2;
      setDice([d1, d2]);
      setIsRolling(false);

      let multiplier = 0;
      if (market === 'low' && sum >= 2 && sum <= 6) multiplier = 2;
      if (market === 'seven' && sum === 7) multiplier = 4;
      if (market === 'high' && sum >= 8 && sum <= 12) multiplier = 2;
      if (market === 'doubles' && isDouble) multiplier = 5;

      const payout = bet * multiplier;
      const won = payout > 0;
      setHistory((prev) => [{sum, won}, ...prev].slice(0, 12));

      if (won) {
        soundFx.playWin();
        setStatusMessage(`যোগফল ${sum} (${d1} + ${d2})! আপনি পেলেন ${formatChips(payout)} কয়েন`);
      } else {
        soundFx.playLose();
        setStatusMessage(`যোগফল ${sum} (${d1} + ${d2}) — এবার মেলেনি`);
      }

      onPayout(bet, payout, `${d1} + ${d2} = ${sum} (${market})`, 'হাই-লো ডাইস');
    }, 700);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">হাই-লো ডাইস</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            দুই ছক্কার ফলাফল অনুমান করুন · ছোট/বড় ২x · লাকি ৭ (৪x) · ডাবলস ৫x
          </p>
        </div>

        {history.length > 0 && (
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
            <span className="text-slate-400">শেষ রোল:</span>
            {history.slice(0, 8).map((item, i) => (
              <span
                key={i}
                className={item.won ? 'text-emerald-400 font-bold' : 'text-slate-400'}
              >
                {item.sum}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Arena + Attached Roll & Market Dock */}
      <div className="rounded-2xl border-4 border-[#2D1B14] bg-gradient-to-b from-[#0F5132] to-[#0A3622] overflow-hidden">
        <div className="p-6 sm:p-7 flex flex-col items-center space-y-5">
          <div className="flex items-center justify-center gap-6 sm:gap-10">
            <DieFace value={dice[0]} rolling={isRolling} />
            <DieFace value={dice[1]} rolling={isRolling} />
          </div>

          <div className="text-center space-y-1">
            <p className="text-xs text-emerald-100/80">মোট যোগফল</p>
            <p className="text-3xl font-mono tabular-nums font-bold text-white">
              {dice[0] + dice[1]}
            </p>
          </div>

          <div className="px-5 py-2 rounded-lg bg-black/35 border border-white/15 text-sm font-medium text-amber-200 text-center">
            {statusMessage}
          </div>
        </div>

        {/* Attached Roll + Bet Market Bar on Monitor */}
        <div className="bg-black/45 border-t border-white/15 p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-emerald-100/80 mr-1">বাজি:</span>
              {BET_OPTIONS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={isRolling || amt > balance}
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
              onClick={handleRoll}
              disabled={isRolling || bet > balance || balance <= 0}
              className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Dices className="w-4 h-4" />
              <span>{isRolling ? 'রোল হচ্ছে...' : `ছক্কা চালুন (${bet})`}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-white/10">
            {(
              [
                ['low', 'ছোট (২–৬)', '২x পুরস্কার'],
                ['seven', 'লাকি ৭', '৪x পুরস্কার'],
                ['high', 'বড় (৮–১২)', '২x পুরস্কার'],
                ['doubles', 'ডাবলস (জোড়া)', '৫x পুরস্কার'],
              ] as const
            ).map(([id, title, payout]) => (
              <button
                key={id}
                type="button"
                disabled={isRolling}
                onClick={() => {
                  soundFx.playChip();
                  setMarket(id);
                }}
                className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  market === id
                    ? 'bg-amber-500/20 border-amber-400 text-white'
                    : 'bg-[#0B1218]/80 border-white/15 text-slate-300 hover:border-white/30'
                }`}
              >
                <div className="text-xs sm:text-sm font-semibold">{title}</div>
                <div className="text-[11px] font-mono text-amber-400 mt-0.5">{payout}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
