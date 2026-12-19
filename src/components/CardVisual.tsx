import {PlayingCard, Rank, Suit} from '../types/casino';

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function createDeck(): PlayingCard[] {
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

export function getRankNumericValue(rank: Rank, aceHigh = false): number {
  if (rank === 'A') return aceHigh ? 14 : 1;
  if (rank === 'J') return 11;
  if (rank === 'Q') return 12;
  if (rank === 'K') return 13;
  return Number(rank);
}

export function CardVisual({
  card,
  size = 'md',
}: {
  card: PlayingCard;
  size?: 'sm' | 'md';
}) {
  const sizeCls =
    size === 'sm'
      ? 'w-[62px] h-[90px] sm:w-[70px] sm:h-[100px] p-1.5'
      : 'w-[74px] h-[106px] sm:w-[88px] sm:h-[126px] p-2';

  if (card.faceDown) {
    return (
      <div
        className={`animate-card-deal ${sizeCls} rounded-lg border-2 border-amber-300/60 bg-[#14281D] shadow-lg flex items-center justify-center select-none`}
      >
        <div className="w-full h-full rounded border border-amber-400/40 bg-[radial-gradient(#d97706_1px,transparent_1px)] [background-size:8px_8px] flex items-center justify-center">
          <span className="text-amber-300/80 font-serif text-base font-bold">RF</span>
        </div>
      </div>
    );
  }

  const isRed = card.suit === '♥' || card.suit === '♦';

  return (
    <div
      className={`animate-card-deal ${sizeCls} rounded-lg bg-[#FDFBF7] border border-stone-300 shadow-lg flex flex-col justify-between select-none`}
    >
      <div
        className={`flex flex-col items-start leading-none font-mono font-bold ${
          isRed ? 'text-[#DC2626]' : 'text-[#111827]'
        }`}
      >
        <span className={size === 'sm' ? 'text-xs' : 'text-sm sm:text-base'}>{card.rank}</span>
        <span className={size === 'sm' ? 'text-[11px]' : 'text-xs sm:text-sm'}>{card.suit}</span>
      </div>

      <div
        className={`self-center leading-none ${size === 'sm' ? 'text-xl' : 'text-2xl sm:text-3xl'} ${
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
        <span className={size === 'sm' ? 'text-xs' : 'text-sm sm:text-base'}>{card.rank}</span>
        <span className={size === 'sm' ? 'text-[11px]' : 'text-xs sm:text-sm'}>{card.suit}</span>
      </div>
    </div>
  );
}
