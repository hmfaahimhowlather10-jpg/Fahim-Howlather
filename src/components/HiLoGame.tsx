import {ArrowDown, ArrowUp} from 'lucide-react';
import {useState} from 'react';
import {CasinoGameName, PlayingCard} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';
import {CardVisual, createDeck, getRankNumericValue} from './CardVisual';

interface HiLoGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];

export function HiLoGame({balance, onPlaceBet, onPayout}: HiLoGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [phase, setPhase] = useState<'IDLE' | 'PLAYING' | 'ENDED'>('IDLE');
  const [deck, setDeck] = useState<PlayingCard[]>([]);
  const [currentCard, setCurrentCard] = useState<PlayingCard | null>(null);
  const [historyCards, setHistoryCards] = useState<PlayingCard[]>([]);
  const [multiplier, setMultiplier] = useState<number>(1.0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে প্রথম কার্ড খুলুন — পরের কার্ড বড় (High) নাকি ছোট (Low) অনুমান করুন!'
  );

  const currentVal = currentCard ? getRankNumericValue(currentCard.rank, true) : 7;
  // Probability-based fair odds (Ace = 14)
  const highMult = Number(Math.max(1.12, Math.min(5.5, 13 / Math.max(1, 14 - currentVal + 0.5))).toFixed(2));
  const lowMult = Number(Math.max(1.12, Math.min(5.5, 13 / Math.max(1, currentVal - 1.5))).toFixed(2));

  const startRound = () => {
    if (phase === 'PLAYING' || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const freshDeck = createDeck();
    const first = freshDeck.pop()!;
    setDeck(freshDeck);
    setCurrentCard(first);
    setHistoryCards([]);
    setActiveBet(bet);
    setMultiplier(1.0);
    setPhase('PLAYING');
    setStatusMessage('পরের কার্ড বর্তমান কার্ডের চেয়ে বড় নাকি ছোট হবে তা বাছুন!');
    soundFx.playCardDeal();
  };

  const handleGuess = (guess: 'high' | 'low') => {
    if (phase !== 'PLAYING' || !currentCard || deck.length === 0) return;

    const nextDeck = [...deck];
    const nextCard = nextDeck.pop()!;
    const prevVal = getRankNumericValue(currentCard.rank, true);
    const nextVal = getRankNumericValue(nextCard.rank, true);

    setDeck(nextDeck);
    setHistoryCards((prev) => [currentCard, ...prev].slice(0, 6));
    setCurrentCard(nextCard);

    const isCorrect =
      (guess === 'high' && nextVal >= prevVal) || (guess === 'low' && nextVal <= prevVal);

    if (!isCorrect) {
      setPhase('ENDED');
      soundFx.playLose();
      setStatusMessage(
        `কার্ড এসেছে ${nextCard.rank}${nextCard.suit} — অনুমান ভুল! বাজি শেষ`
      );
      onPayout(activeBet, 0, `${nextCard.rank}${nextCard.suit}-এ পরাজয়`, 'হাই-লো কার্ড');
      return;
    }

    const stepFactor = guess === 'high' ? highMult : lowMult;
    const nextMult = Number((multiplier * (1 + (stepFactor - 1) * 0.45)).toFixed(2));
    setMultiplier(nextMult);
    soundFx.playTick(620);
    setStatusMessage(
      `সঠিক! ${nextCard.rank}${nextCard.suit} এসেছে — মোট মাল্টিপ্লায়ার ${nextMult}×! আবার ধরবেন নাকি ক্যাশ আউট?`
    );
  };

  const handleCashOut = () => {
    if (phase !== 'PLAYING' || multiplier <= 1.0) return;
    const payout = Math.round(activeBet * multiplier);
    setPhase('ENDED');
    soundFx.playWin();
    setStatusMessage(`ক্যাশ আউট সফল (${multiplier}×)! পেলেন ${formatChips(payout)} কয়েন`);
    onPayout(activeBet, payout, `${multiplier}× হাই-লো ক্যাশ আউট`, 'হাই-লো কার্ড');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">হাই-লো কার্ড (Hi-Lo Cards)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            বর্তমান কার্ডের চেয়ে পরের কার্ড বড় না ছোট তা অনুমান করে স্ট্রিক চালান · যেকোনো সময় ক্যাশ আউট
          </p>
        </div>

        <div className="px-4 py-2 rounded-lg bg-[#111923] border border-slate-800 text-xs font-mono text-amber-300">
          মোট গুণিতক: {multiplier.toFixed(2)}×
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] p-6 space-y-6 overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 bg-[#0B1218] p-6 rounded-xl border border-slate-800 min-h-[210px]">
          <div className="flex flex-col items-center gap-2">
            <span className="text-xs text-slate-400">বর্তমান কার্ড</span>
            {currentCard ? (
              <CardVisual card={currentCard} size="md" />
            ) : (
              <CardVisual card={{id: 'back', suit: '♠', rank: 'A', faceDown: true}} size="md" />
            )}
          </div>

          {phase === 'PLAYING' && (
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => handleGuess('high')}
                className="px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
                <span>বড় বা সমান ({highMult}×)</span>
              </button>
              <button
                type="button"
                onClick={() => handleGuess('low')}
                className="px-5 py-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
                <span>ছোট বা সমান ({lowMult}×)</span>
              </button>
            </div>
          )}

          {historyCards.length > 0 && (
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs text-slate-400">পূর্বের কার্ড</span>
              <div className="flex items-center gap-1.5">
                {historyCards.slice(0, 3).map((c) => (
                  <CardVisual key={c.id} card={c} size="sm" />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="text-center py-2.5 px-4 rounded-lg bg-[#0B1218] border border-slate-800 text-sm text-amber-200">
          {statusMessage}
        </div>

        <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 -mx-6 -mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={phase === 'PLAYING' || amt > balance}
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

          {phase === 'PLAYING' ? (
            <button
              type="button"
              disabled={multiplier <= 1.0}
              onClick={handleCashOut}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              {multiplier > 1.0
                ? `ক্যাশ আউট (${formatChips(Math.round(activeBet * multiplier))})`
                : 'কমপক্ষে ১টি সঠিক উত্তর দিন'}
            </button>
          ) : (
            <button
              type="button"
              onClick={startRound}
              disabled={bet > balance || balance <= 0}
              className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              কার্ড ডিল শুরু ({bet})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
