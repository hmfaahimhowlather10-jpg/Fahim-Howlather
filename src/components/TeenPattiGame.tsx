import {useEffect, useRef, useState} from 'react';
import {CasinoGameName, PlayingCard} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';
import {CardVisual, createDeck, getRankNumericValue} from './CardVisual';

interface TeenPattiGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const BET_OPTIONS = [10, 50, 100, 250, 500];

interface HandEvaluation {
  tier: number;
  tiebreakers: number[];
  label: string;
  winMultiplier: number;
}

function evaluateTeenPattiHand(cards: PlayingCard[]): HandEvaluation {
  const vals = cards
    .map((c) => getRankNumericValue(c.rank, true))
    .sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits[0] === suits[1] && suits[1] === suits[2];

  const isStandardSeq = vals[0] - 1 === vals[1] && vals[1] - 1 === vals[2];
  const isAceLowSeq = vals[0] === 14 && vals[1] === 3 && vals[2] === 2;
  const isSeq = isStandardSeq || isAceLowSeq;
  const seqHigh = isAceLowSeq ? [3, 2, 1] : vals;

  // 6: Trail (Three of a kind)
  if (vals[0] === vals[1] && vals[1] === vals[2]) {
    return {tier: 6, tiebreakers: vals, label: 'ট্রেইল (তিন একই)', winMultiplier: 5};
  }
  // 5: Pure Sequence (Straight Flush)
  if (isFlush && isSeq) {
    return {tier: 5, tiebreakers: seqHigh, label: 'পিওর সিকোয়েন্স', winMultiplier: 4};
  }
  // 4: Sequence (Straight)
  if (isSeq) {
    return {tier: 4, tiebreakers: seqHigh, label: 'সিকোয়েন্স (রান)', winMultiplier: 3};
  }
  // 3: Color (Flush)
  if (isFlush) {
    return {tier: 3, tiebreakers: vals, label: 'কালার (ফ্ল্যাশ)', winMultiplier: 2.5};
  }
  // 2: Pair
  if (vals[0] === vals[1] || vals[1] === vals[2]) {
    const pairVal = vals[1];
    const kicker = vals[0] === vals[1] ? vals[2] : vals[0];
    return {tier: 2, tiebreakers: [pairVal, kicker], label: 'পেয়ার (জোড়া)', winMultiplier: 2};
  }
  // 1: High Card
  return {tier: 1, tiebreakers: vals, label: 'হাই কার্ড', winMultiplier: 2};
}

function compareHands(a: HandEvaluation, b: HandEvaluation): number {
  if (a.tier !== b.tier) return a.tier - b.tier;
  for (let i = 0; i < Math.max(a.tiebreakers.length, b.tiebreakers.length); i++) {
    const av = a.tiebreakers[i] ?? 0;
    const bv = b.tiebreakers[i] ?? 0;
    if (av !== bv) return av - bv;
  }
  return 0;
}

export function TeenPattiGame({balance, onPlaceBet, onPayout}: TeenPattiGameProps) {
  const [bet, setBet] = useState<number>(50);
  const [isDealing, setIsDealing] = useState(false);
  const [playerHand, setPlayerHand] = useState<PlayingCard[]>([]);
  const [dealerHand, setDealerHand] = useState<PlayingCard[]>([]);
  const [playerRankText, setPlayerRankText] = useState<string>('');
  const [dealerRankText, setDealerRankText] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে ডিলারের সাথে ৩-কার্ড তিন পাত্তি খেলুন'
  );

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleDeal = () => {
    if (isDealing || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const committedBet = bet;
    const deck = createDeck();
    const pCards = deck.slice(0, 3);
    const dCards = deck.slice(3, 6);

    setIsDealing(true);
    setPlayerHand(pCards);
    setDealerHand(dCards.map((c) => ({...c, faceDown: true})));
    const pEval = evaluateTeenPattiHand(pCards);
    setPlayerRankText(pEval.label);
    setDealerRankText('');
    setStatusMessage('ডিলারের কার্ড খোলা হচ্ছে...');
    soundFx.playCardDeal();

    timerRef.current = window.setTimeout(() => {
      setDealerHand(dCards);
      setIsDealing(false);
      soundFx.playCardDeal();

      const dEval = evaluateTeenPattiHand(dCards);
      setDealerRankText(dEval.label);
      const cmp = compareHands(pEval, dEval);

      let payout = 0;
      if (cmp > 0) {
        payout = Math.round(committedBet * pEval.winMultiplier);
        soundFx.playWin();
        setStatusMessage(
          `আপনি জিতেছেন! (${pEval.label} বনাম ${dEval.label}) — +${formatChips(payout)} কয়েন`
        );
      } else if (cmp === 0) {
        payout = committedBet;
        soundFx.playTick(520);
        setStatusMessage(`সমান (Push) — বাজি ফেরত হয়েছে`);
      } else {
        soundFx.playLose();
        setStatusMessage(`ডিলার জয়ী (${dEval.label} বনাম ${pEval.label})`);
      }

      onPayout(
        committedBet,
        payout,
        `${pEval.label} বনাম ${dEval.label}`,
        'তিন পাত্তি'
      );
    }, 750);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">তিন পাত্তি ফ্ল্যাশ</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ট্রেইল ৫× · পিওর সিকোয়েন্স ৪× · সিকোয়েন্স ৩× · কালার ২.৫× · পেয়ার/হাই ২×
          </p>
        </div>
      </div>

      <div className="rounded-2xl border-4 border-[#2D1B14] bg-gradient-to-b from-[#0F5132] to-[#0A3622] p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="flex flex-col items-center space-y-3">
            <span className="text-sm font-semibold text-amber-200">
              আপনার ৩ কার্ড {playerRankText && `· ${playerRankText}`}
            </span>
            <div className="flex gap-2 min-h-[110px] items-center">
              {playerHand.length === 0 ? (
                <span className="text-xs text-white/40">কার্ডের অপেক্ষায়</span>
              ) : (
                playerHand.map((c) => <CardVisual key={c.id} card={c} size="sm" />)
              )}
            </div>
          </div>

          <div className="flex flex-col items-center space-y-3">
            <span className="text-sm font-semibold text-rose-200">
              ডিলারের ৩ কার্ড {dealerRankText && `· ${dealerRankText}`}
            </span>
            <div className="flex gap-2 min-h-[110px] items-center">
              {dealerHand.length === 0 ? (
                <span className="text-xs text-white/40">কার্ডের অপেক্ষায়</span>
              ) : (
                dealerHand.map((c) => <CardVisual key={c.id} card={c} size="sm" />)
              )}
            </div>
          </div>
        </div>

        <div className="max-w-lg mx-auto text-center py-2.5 px-4 rounded-lg bg-black/35 border border-white/15 text-sm font-medium text-amber-200">
          {statusMessage}
        </div>

        <div className="rounded-xl bg-black/45 border border-white/15 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-emerald-100/80 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={isDealing || amt > balance}
                onClick={() => setBet(amt)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                  bet === amt
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-[#0B1218] border-slate-700 text-slate-200'
                }`}
              >
                {amt}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDeal}
            disabled={isDealing || bet > balance || balance <= 0}
            className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isDealing ? 'ডিল হচ্ছে...' : `৩ কার্ড ডিল করুন (${bet})`}
          </button>
        </div>
      </div>
    </div>
  );
}
