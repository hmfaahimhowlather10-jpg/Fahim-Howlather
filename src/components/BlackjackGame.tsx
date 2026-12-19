import {RotateCcw} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {PlayingCard, Rank, Suit} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface BlackjackGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (
    bet: number,
    payout: number,
    summary: string,
    gameName: 'ব্ল্যাকজ্যাক ২১'
  ) => void;
}

type HandPhase = 'BETTING' | 'PLAYER_TURN' | 'DEALER_TURN' | 'SETTLED';

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const CHIP_VALUES = [10, 50, 100, 500];

function createShuffledDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  let idx = 0;
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({id: `${suit}-${rank}-${idx++}-${Math.random()}`, suit, rank});
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function calculateHandValue(cards: PlayingCard[], includeHidden = true): number {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    if (!includeHidden && card.faceDown) continue;
    if (card.rank === 'A') {
      aces += 1;
      total += 11;
    } else if (['K', 'Q', 'J'].includes(card.rank)) {
      total += 10;
    } else {
      total += Number(card.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

function CardView({card}: {card: PlayingCard}) {
  if (card.faceDown) {
    return (
      <div className="animate-card-deal w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] rounded-lg border-2 border-amber-300/60 bg-[#14281D] shadow-lg flex items-center justify-center p-1.5 select-none">
        <div className="w-full h-full rounded border border-amber-400/40 bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:8px_8px] flex items-center justify-center">
          <span className="text-amber-300/80 font-serif text-lg font-bold">RF</span>
        </div>
      </div>
    );
  }

  const isRed = card.suit === '♥' || card.suit === '♦';

  return (
    <div className="animate-card-deal w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] rounded-lg bg-[#FDFBF7] border border-stone-300 shadow-lg p-2 flex flex-col justify-between select-none">
      <div
        className={`flex flex-col items-start leading-none font-mono font-bold ${
          isRed ? 'text-[#DC2626]' : 'text-[#111827]'
        }`}
      >
        <span className="text-sm sm:text-base">{card.rank}</span>
        <span className="text-xs sm:text-sm">{card.suit}</span>
      </div>

      <div
        className={`self-center text-2xl sm:text-3xl leading-none ${
          isRed ? 'text-[#DC2626]' : 'text-[#111827]'
        }`}
      >
        {card.suit}
      </div>

      <div
        className={`flex flex-col items-end leading-none font-mono font-bold rotate-180 ${
          isRed ? 'text-[#DC2626]' : 'text-[#111827]'
        }`}
      >
        <span className="text-sm sm:text-base">{card.rank}</span>
        <span className="text-xs sm:text-sm">{card.suit}</span>
      </div>
    </div>
  );
}

export function BlackjackGame({balance, onPlaceBet, onPayout}: BlackjackGameProps) {
  const [shoe, setShoe] = useState<PlayingCard[]>(() => createShuffledDeck());
  const [phase, setPhase] = useState<HandPhase>('BETTING');
  const [stagedBet, setStagedBet] = useState<number>(50);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [lastBet, setLastBet] = useState<number>(50);
  const [playerHand, setPlayerHand] = useState<PlayingCard[]>([]);
  const [dealerHand, setDealerHand] = useState<PlayingCard[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('বাজি নির্ধারণ করে ডিল করুন');
  const [outcomeTone, setOutcomeTone] = useState<'neutral' | 'win' | 'lose' | 'push'>('neutral');

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const addChip = (chip: number) => {
    if (phase !== 'BETTING') return;
    if (stagedBet + chip > balance) return;
    soundFx.playChip();
    setStagedBet((prev) => prev + chip);
  };

  const clearBet = () => {
    if (phase !== 'BETTING') return;
    setStagedBet(0);
  };

  const drawFromShoe = (currentShoe: PlayingCard[], count: number) => {
    let workingShoe = [...currentShoe];
    if (workingShoe.length < 15) {
      workingShoe = createShuffledDeck();
    }
    const drawn = workingShoe.slice(0, count);
    const remaining = workingShoe.slice(count);
    return {drawn, remaining};
  };

  const settleHand = (
    pHand: PlayingCard[],
    dHand: PlayingCard[],
    betAmount: number,
    isNaturalBlackjack = false
  ) => {
    const revealedDealer = dHand.map((c) => ({...c, faceDown: false}));
    setDealerHand(revealedDealer);

    const pTotal = calculateHandValue(pHand);
    const dTotal = calculateHandValue(revealedDealer);

    setPhase('SETTLED');

    if (pTotal > 21) {
      soundFx.playLose();
      setOutcomeTone('lose');
      setStatusMessage(`বাস্ট! আপনার পয়েন্ট ${pTotal} — ডিলার জয়ী`);
      onPayout(betAmount, 0, `আপনার ${pTotal} (বাস্ট) বনাম ডিলার ${dTotal}`, 'ব্ল্যাকজ্যাক ২১');
      return;
    }

    if (isNaturalBlackjack && dTotal !== 21) {
      const payout = Math.round(betAmount * 2.5);
      soundFx.playWin();
      setOutcomeTone('win');
      setStatusMessage(`ন্যাচারাল ব্ল্যাকজ্যাক! +${formatChips(payout - betAmount)} কয়েন জয়`);
      onPayout(betAmount, payout, 'ন্যাচারাল ব্ল্যাকজ্যাক (৩:২)', 'ব্ল্যাকজ্যাক ২১');
      return;
    }

    if (dTotal > 21) {
      const payout = betAmount * 2;
      soundFx.playWin();
      setOutcomeTone('win');
      setStatusMessage(`ডিলার বাস্ট (${dTotal})! আপনি জিতেছেন`);
      onPayout(betAmount, payout, `আপনার ${pTotal} বনাম ডিলার ${dTotal} (বাস্ট)`, 'ব্ল্যাকজ্যাক ২১');
      return;
    }

    if (pTotal > dTotal) {
      const payout = betAmount * 2;
      soundFx.playWin();
      setOutcomeTone('win');
      setStatusMessage(`অভিনন্দন! আপনার ${pTotal} বনাম ডিলারের ${dTotal}`);
      onPayout(betAmount, payout, `আপনার ${pTotal} বনাম ডিলার ${dTotal}`, 'ব্ল্যাকজ্যাক ২১');
    } else if (pTotal < dTotal) {
      soundFx.playLose();
      setOutcomeTone('lose');
      setStatusMessage(`ডিলার জয়ী (${dTotal} বনাম ${pTotal})`);
      onPayout(betAmount, 0, `আপনার ${pTotal} বনাম ডিলার ${dTotal}`, 'ব্ল্যাকজ্যাক ২১');
    } else {
      soundFx.playTick(500);
      setOutcomeTone('push');
      setStatusMessage(`ড্র (Push) — আপনার বাজি ফেরত হয়েছে`);
      onPayout(betAmount, betAmount, `ড্র (${pTotal} বনাম ${dTotal})`, 'ব্ল্যাকজ্যাক ২১');
    }
  };

  const runDealerTurn = (
    currentPlayerHand: PlayingCard[],
    currentDealerHand: PlayingCard[],
    currentShoe: PlayingCard[],
    betAmount: number
  ) => {
    setPhase('DEALER_TURN');
    setStatusMessage('ডিলার কার্ড খুলছেন...');

    const revealed = currentDealerHand.map((c) => ({...c, faceDown: false}));
    setDealerHand(revealed);
    soundFx.playCardDeal();

    const stepDealer = (dHand: PlayingCard[], remShoe: PlayingCard[]) => {
      const dTotal = calculateHandValue(dHand);
      if (dTotal < 17) {
        timerRef.current = window.setTimeout(() => {
          const {drawn, remaining} = drawFromShoe(remShoe, 1);
          const nextDHand = [...dHand, drawn[0]];
          setDealerHand(nextDHand);
          setShoe(remaining);
          soundFx.playCardDeal();
          stepDealer(nextDHand, remaining);
        }, 550);
      } else {
        timerRef.current = window.setTimeout(() => {
          settleHand(currentPlayerHand, dHand, betAmount);
        }, 350);
      }
    };

    timerRef.current = window.setTimeout(() => {
      stepDealer(revealed, currentShoe);
    }, 550);
  };

  const startDeal = (overrideBet?: number) => {
    const betToUse = overrideBet ?? stagedBet;
    if (betToUse <= 0 || betToUse > balance) return;
    if (!onPlaceBet(betToUse)) return;

    soundFx.playCardDeal();
    setLastBet(betToUse);
    setActiveBet(betToUse);
    setOutcomeTone('neutral');

    const {drawn, remaining} = drawFromShoe(shoe, 4);
    const pHand = [drawn[0], drawn[2]];
    const dHand = [drawn[1], {...drawn[3], faceDown: true}];

    setPlayerHand(pHand);
    setDealerHand(dHand);
    setShoe(remaining);

    const pTotal = calculateHandValue(pHand);
    if (pTotal === 21) {
      settleHand(pHand, dHand, betToUse, true);
    } else {
      setPhase('PLAYER_TURN');
      setStatusMessage('আপনার চাল — হিট, স্ট্যান্ড অথবা ডাবল করুন');
    }
  };

  const handleHit = () => {
    if (phase !== 'PLAYER_TURN') return;
    const {drawn, remaining} = drawFromShoe(shoe, 1);
    const nextPHand = [...playerHand, drawn[0]];
    setPlayerHand(nextPHand);
    setShoe(remaining);
    soundFx.playCardDeal();

    const pTotal = calculateHandValue(nextPHand);
    if (pTotal > 21) {
      settleHand(nextPHand, dealerHand, activeBet);
    } else if (pTotal === 21) {
      runDealerTurn(nextPHand, dealerHand, remaining, activeBet);
    }
  };

  const handleStand = () => {
    if (phase !== 'PLAYER_TURN') return;
    runDealerTurn(playerHand, dealerHand, shoe, activeBet);
  };

  const handleDouble = () => {
    if (phase !== 'PLAYER_TURN' || playerHand.length !== 2) return;
    if (balance < activeBet) return;
    if (!onPlaceBet(activeBet)) return;

    const doubledBet = activeBet * 2;
    setActiveBet(doubledBet);
    soundFx.playChip();

    const {drawn, remaining} = drawFromShoe(shoe, 1);
    const nextPHand = [...playerHand, drawn[0]];
    setPlayerHand(nextPHand);
    setShoe(remaining);

    const pTotal = calculateHandValue(nextPHand);
    if (pTotal > 21) {
      settleHand(nextPHand, dealerHand, doubledBet);
    } else {
      runDealerTurn(nextPHand, dealerHand, remaining, doubledBet);
    }
  };

  const resetForNextRound = (quickRebet = false) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const nextBet = Math.min(lastBet, balance);
    setPlayerHand([]);
    setDealerHand([]);
    setActiveBet(0);
    setOutcomeTone('neutral');
    setPhase('BETTING');
    setStagedBet(nextBet > 0 ? nextBet : Math.min(10, balance));
    setStatusMessage('বাজি নির্ধারণ করে ডিল করুন');

    if (quickRebet && nextBet > 0 && balance >= nextBet) {
      startDeal(nextBet);
    }
  };

  const playerScore = calculateHandValue(playerHand);
  const dealerVisibleScore = calculateHandValue(dealerHand, false);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">ব্ল্যাকজ্যাক ২১</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ডিলার ১৭ পর্যন্ত কার্ড নেবে · ব্ল্যাকজ্যাক পে-আউট ৩:২ · ডাবল ডাউন অনুমোদিত
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">চলতি বাজি</p>
          <p className="text-xl font-mono tabular-nums font-bold text-amber-400">
            {formatChips(phase === 'BETTING' ? stagedBet : activeBet)} কয়েন
          </p>
        </div>
      </div>

      {/* Main Felt Arena + Attached Action Dock */}
      <div className="relative rounded-2xl border-4 border-[#2D1B14] bg-gradient-to-b from-[#0F5132] to-[#0A3622] shadow-2xl overflow-hidden">
        <div className="p-6 sm:p-8 space-y-6">
          {/* Dealer Zone */}
          <div className="flex flex-col items-center space-y-3 min-h-[150px]">
            <div className="flex items-center gap-3 text-xs font-medium text-emerald-100/80">
              <span>ডিলারের হাত</span>
              {dealerHand.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-white font-semibold">
                    পয়েন্ট: {dealerVisibleScore}
                  </span>
                </>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {dealerHand.length === 0 ? (
                <div className="w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] rounded-lg border border-dashed border-emerald-200/25 flex items-center justify-center text-xs text-emerald-200/40">
                  ডিলার
                </div>
              ) : (
                dealerHand.map((card) => <CardView key={card.id} card={card} />)
              )}
            </div>
          </div>

          {/* Center Status Banner */}
          <div className="flex justify-center">
            <div
              className={`px-5 py-2 rounded-lg border text-sm font-medium text-center max-w-md ${
                outcomeTone === 'win'
                  ? 'bg-emerald-950/90 border-emerald-400/50 text-emerald-200'
                  : outcomeTone === 'lose'
                    ? 'bg-rose-950/90 border-rose-400/50 text-rose-200'
                    : outcomeTone === 'push'
                      ? 'bg-amber-950/90 border-amber-400/50 text-amber-200'
                      : 'bg-black/35 border-white/15 text-slate-100'
              }`}
            >
              {statusMessage}
            </div>
          </div>

          {/* Player Zone */}
          <div className="flex flex-col items-center space-y-3 min-h-[150px]">
            <div className="flex flex-wrap justify-center gap-3">
              {playerHand.length === 0 ? (
                <div className="w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] rounded-lg border border-dashed border-emerald-200/25 flex items-center justify-center text-xs text-emerald-200/40">
                  আপনি
                </div>
              ) : (
                playerHand.map((card) => <CardView key={card.id} card={card} />)
              )}
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-emerald-100/80">
              <span>আপনার হাত</span>
              {playerHand.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-white font-semibold">
                    পয়েন্ট: {playerScore}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Attached Action Dock Inside Monitor */}
        <div className="border-t border-white/15 bg-black/45 px-5 py-4">
          {phase === 'BETTING' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-emerald-100/80 mr-1">চিপ:</span>
                {CHIP_VALUES.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => addChip(chip)}
                    disabled={stagedBet + chip > balance}
                    className="w-11 h-11 rounded-full border-2 border-dashed border-amber-300/70 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-xs font-mono font-bold text-amber-300 transition-transform active:scale-95 cursor-pointer disabled:cursor-not-allowed"
                  >
                    +{chip}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={clearBet}
                  className="ml-1 px-3 py-2 rounded-lg border border-white/20 text-xs text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  শূন্য করুন
                </button>
              </div>

              <button
                type="button"
                onClick={() => startDeal()}
                disabled={stagedBet <= 0 || stagedBet > balance}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                কার্ড ডিল করুন ({formatChips(stagedBet)})
              </button>
            </div>
          )}

          {phase === 'PLAYER_TURN' && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleHit}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                হিট (কার্ড নিন)
              </button>
              <button
                type="button"
                onClick={handleStand}
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                স্ট্যান্ড (থামুন)
              </button>
              <button
                type="button"
                onClick={handleDouble}
                disabled={playerHand.length !== 2 || balance < activeBet}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-semibold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                ডাবল ডাউন (২x)
              </button>
            </div>
          )}

          {phase === 'DEALER_TURN' && (
            <div className="text-center text-sm text-slate-200 py-1.5">
              ডিলারের খেলা চলছে, অনুগ্রহ করে অপেক্ষা করুন...
            </div>
          )}

          {phase === 'SETTLED' && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => resetForNextRound(false)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-white/20 bg-slate-900/80 hover:bg-slate-800 text-slate-100 text-sm font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>নতুন বাজি ধরুন</span>
              </button>
              <button
                type="button"
                onClick={() => resetForNextRound(true)}
                disabled={balance < Math.min(lastBet, balance) || balance <= 0}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                আগের বাজিতে খেলুন ({formatChips(Math.min(lastBet, balance))})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
