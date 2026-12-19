import {Crown, RotateCw, Sparkles, Star} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface SuperAceGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

type AceSymbol = 'A' | 'K' | 'Q' | 'J' | '♠' | '♥' | '♦' | '♣' | 'WILD' | 'SCATTER';

interface AceTile {
  id: string;
  symbol: AceSymbol;
  isGolden: boolean;
  matched: boolean;
}

const COLS = 5;
const ROWS = 4;
const NORMAL_MULTIPLIERS = [1, 2, 3, 5];
const FREE_MULTIPLIERS = [2, 4, 6, 10];
const BET_OPTIONS = [10, 25, 50, 100, 250];
const SCATTER_CHANCE_NORMAL = 0.025;
const SCATTER_CHANCE_CASCADE = 0.01;
const SCATTER_CHANCE_FREE_SPIN = 0.012;

// Regular win tiers: 10 / 15 / 29 / 43 / 46 coins
const REGULAR_WIN_TIERS = [10, 15, 29, 43, 46] as const;

// Scatter jackpot payouts: 360 / 588 / 600 / 766 coins
const SCATTER_WIN_TIERS = {
  THREE_BASE: 360,
  THREE_BOOST: 588,
  FOUR: 600,
  FIVE_PLUS: 766,
} as const;

const SYMBOL_DATA: Record<
  Exclude<AceSymbol, 'WILD' | 'SCATTER'>,
  {label: string; tierIndex: number; weight: number; color: string}
> = {
  A: {label: 'এইস (A)', tierIndex: 4, weight: 7, color: 'text-amber-300'},
  K: {label: 'কিং (K)', tierIndex: 3, weight: 9, color: 'text-rose-400'},
  Q: {label: 'কুইন (Q)', tierIndex: 2, weight: 10, color: 'text-purple-300'},
  J: {label: 'জ্যাক (J)', tierIndex: 2, weight: 12, color: 'text-sky-300'},
  '♠': {label: 'ইস্কাবন', tierIndex: 1, weight: 15, color: 'text-slate-100'},
  '♥': {label: 'হরতনের', tierIndex: 1, weight: 15, color: 'text-rose-500'},
  '♦': {label: 'রুইতন', tierIndex: 0, weight: 16, color: 'text-amber-400'},
  '♣': {label: 'চিড়িতন', tierIndex: 0, weight: 16, color: 'text-emerald-400'},
};

const REGULAR_SYMBOLS = Object.keys(SYMBOL_DATA) as Array<
  Exclude<AceSymbol, 'WILD' | 'SCATTER'>
>;

function pickWeightedAceSymbol(): Exclude<AceSymbol, 'WILD' | 'SCATTER'> {
  const total = REGULAR_SYMBOLS.reduce((sum, s) => sum + SYMBOL_DATA[s].weight, 0);
  let r = Math.random() * total;
  for (const s of REGULAR_SYMBOLS) {
    r -= SYMBOL_DATA[s].weight;
    if (r <= 0) return s;
  }
  return '♣';
}

function createTile(col: number, allowScatter: boolean, scatterChance: number): AceTile {
  const isScatter = allowScatter && Math.random() < scatterChance;
  if (isScatter) {
    return {
      id: `ace-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      symbol: 'SCATTER',
      isGolden: false,
      matched: false,
    };
  }

  const sym = pickWeightedAceSymbol();
  const isGolden = col >= 1 && col <= 3 && Math.random() < 0.22;
  return {
    id: `ace-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    symbol: sym,
    isGolden,
    matched: false,
  };
}

function createBoard(scatterChance = SCATTER_CHANCE_NORMAL): AceTile[][] {
  return Array.from({length: COLS}, (_, c) => {
    let colHasScatter = false;
    return Array.from({length: ROWS}, () => {
      const tile = createTile(c, !colHasScatter, scatterChance);
      if (tile.symbol === 'SCATTER') colHasScatter = true;
      return tile;
    });
  });
}

function countScatters(board: AceTile[][]): number {
  let count = 0;
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS; r++) {
      if (board[c][r].symbol === 'SCATTER') count += 1;
    }
  }
  return count;
}

function evaluateWays(board: AceTile[][], bet: number, stepIdx: number) {
  const matchedCoords = new Set<string>();
  let totalWin = 0;
  const matchedNames: string[] = [];
  const scaleFactor = bet > 25 ? bet / 25 : 1;

  for (const targetSym of REGULAR_SYMBOLS) {
    let consecutiveCols = 0;
    const tempCoords: string[] = [];

    for (let c = 0; c < COLS; c++) {
      const matchingRows: number[] = [];
      for (let r = 0; r < ROWS; r++) {
        const cell = board[c][r];
        if (cell.symbol === targetSym || cell.symbol === 'WILD') {
          matchingRows.push(r);
        }
      }
      if (matchingRows.length > 0) {
        consecutiveCols += 1;
        for (const r of matchingRows) {
          tempCoords.push(`${c}:${r}`);
        }
      } else {
        break;
      }
    }

    if (consecutiveCols >= 3) {
      // Pick clean tier from [10, 15, 29, 43, 46] based on symbol strength, column length & cascade step
      const tierBump = (consecutiveCols - 3) + (stepIdx > 0 ? 1 : 0);
      const tierIdx = Math.min(
        REGULAR_WIN_TIERS.length - 1,
        SYMBOL_DATA[targetSym].tierIndex + tierBump
      );
      const winForSym = Math.round(REGULAR_WIN_TIERS[tierIdx] * scaleFactor);
      totalWin += winForSym;
      matchedNames.push(`${targetSym}(${consecutiveCols}কলাম)`);
      for (const coord of tempCoords) matchedCoords.add(coord);
    }
  }

  // Keep a single normal cascade step crisp inside controlled payout tiers
  if (totalWin > 0 && bet <= 25 && totalWin > 46) {
    totalWin = matchedNames.length >= 2 ? 46 : 43;
  }

  return {matchedCoords, totalWin, matchedNames};
}

export function SuperAceGame({balance, onPlaceBet, onPayout}: SuperAceGameProps) {
  const [board, setBoard] = useState<AceTile[][]>(() => createBoard());
  const [bet, setBet] = useState<number>(25);
  const [isSpinning, setIsSpinning] = useState(false);
  const [cascadeIdx, setCascadeIdx] = useState<number>(0);
  const [spinWin, setSpinWin] = useState<number>(0);
  const [freeSpinsLeft, setFreeSpinsLeft] = useState<number>(0);
  const [freeSpinBet, setFreeSpinBet] = useState<number>(25);
  const [statusMessage, setStatusMessage] = useState<string>(
    'সাধারণ জয়ে ১০/১৫/২৯/৪৩/৪৬ কয়েন · ৩+ স্কেটার পেলে ৩৬০/৫৮৮/৬০০/৭৬৬ কয়েন ও ফ্রি স্পিন!'
  );

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const isFreeMode = freeSpinsLeft > 0;
  const activeTrail = isFreeMode ? FREE_MULTIPLIERS : NORMAL_MULTIPLIERS;
  const scatterOnBoard = countScatters(board);

  const runCascadeStep = (
    currentBoard: AceTile[][],
    stepIdx: number,
    accumulatedWin: number,
    referenceBet: number,
    wasFreeSpin: boolean,
    combos: string[]
  ) => {
    const trail = wasFreeSpin ? FREE_MULTIPLIERS : NORMAL_MULTIPLIERS;
    const mult = trail[Math.min(stepIdx, trail.length - 1)];
    const {matchedCoords, totalWin, matchedNames} = evaluateWays(
      currentBoard,
      referenceBet,
      stepIdx
    );

    if (matchedCoords.size === 0) {
      const scatterCount = countScatters(currentBoard);
      const scaleFactor = referenceBet > 25 ? referenceBet / 25 : 1;
      let scatterBonusWin = 0;
      let awardedFreeSpins = 0;

      if (scatterCount >= 3) {
        if (scatterCount >= 5) {
          scatterBonusWin = Math.round(SCATTER_WIN_TIERS.FIVE_PLUS * scaleFactor);
          awardedFreeSpins = wasFreeSpin ? 5 : 15;
        } else if (scatterCount === 4) {
          scatterBonusWin = Math.round(SCATTER_WIN_TIERS.FOUR * scaleFactor);
          awardedFreeSpins = wasFreeSpin ? 5 : 12;
        } else {
          const baseThree =
            stepIdx > 0 || wasFreeSpin
              ? SCATTER_WIN_TIERS.THREE_BOOST
              : SCATTER_WIN_TIERS.THREE_BASE;
          scatterBonusWin = Math.round(baseThree * scaleFactor);
          awardedFreeSpins = wasFreeSpin ? 5 : 10;
        }
      }

      const finalPayout = accumulatedWin + scatterBonusWin;
      if (scatterBonusWin > 0) {
        setSpinWin(finalPayout);
      }

      if (awardedFreeSpins > 0) {
        setFreeSpinsLeft((prev) => prev + awardedFreeSpins);
        if (!wasFreeSpin) {
          setFreeSpinBet(referenceBet);
        }
      }

      setIsSpinning(false);
      setCascadeIdx(0);

      if (awardedFreeSpins > 0) {
        soundFx.playWin();
        setStatusMessage(
          wasFreeSpin
            ? `স্কেটার রি-ট্রিগার! +${awardedFreeSpins} ফ্রি স্পিন ও +${formatChips(finalPayout)} কয়েন!`
            : `স্কেটার মেগা বোনাস! ${scatterCount}টি স্কেটারে +${formatChips(finalPayout)} কয়েন ও ${awardedFreeSpins} ফ্রি স্পিন!`
        );
      } else if (finalPayout > 0) {
        soundFx.playWin();
        setStatusMessage(
          `${wasFreeSpin ? 'ফ্রি স্পিন জয়! ' : 'উইন! '}মোট +${formatChips(finalPayout)} কয়েন (${combos.slice(0, 3).join(', ')})`
        );
      } else {
        soundFx.playLose();
        setStatusMessage(
          wasFreeSpin ? 'ফ্রি স্পিনে মেলেনি — পরের ফ্রি স্পিন দিন' : 'কোনো কলাম মেলেনি — আবার স্পিন করুন'
        );
      }

      const summaryParts = [...combos.slice(0, 2)];
      if (awardedFreeSpins > 0) {
        summaryParts.push(`${scatterCount} স্কেটার (${formatChips(scatterBonusWin)} কয়েন)`);
      }

      onPayout(
        wasFreeSpin ? 0 : referenceBet,
        finalPayout,
        summaryParts.length > 0
          ? summaryParts.join(' · ')
          : wasFreeSpin
            ? 'ফ্রি স্পিন — কোনো ক্যাসকেড মেলেনি'
            : 'কোনো ক্যাসকেড মেলেনি',
        'সুপার এইস'
      );
      return;
    }

    soundFx.playChip();
    const nextTotal = accumulatedWin + totalWin;
    setSpinWin(nextTotal);
    setCascadeIdx(Math.min(stepIdx, trail.length - 1));
    setStatusMessage(
      `${mult}× স্টেপ হিট! +${formatChips(totalWin)} কয়েন — গোল্ডেন কার্ড ওয়াইল্ড হচ্ছে...`
    );

    const highlighted = currentBoard.map((col, c) =>
      col.map((tile, r) => ({
        ...tile,
        matched: matchedCoords.has(`${c}:${r}`),
      }))
    );
    setBoard(highlighted);

    const tDrop = window.setTimeout(() => {
      const nextBoard: AceTile[][] = highlighted.map((col, c) => {
        const survivors: AceTile[] = [];
        for (const tile of col) {
          if (tile.matched) {
            if (tile.isGolden && tile.symbol !== 'WILD') {
              survivors.push({
                id: `${tile.id}-wild`,
                symbol: 'WILD',
                isGolden: false,
                matched: false,
              });
            }
          } else {
            survivors.push(tile);
          }
        }
        let colHasScatter = survivors.some((t) => t.symbol === 'SCATTER');
        const refillChance = wasFreeSpin ? SCATTER_CHANCE_FREE_SPIN : SCATTER_CHANCE_CASCADE;
        while (survivors.length < ROWS) {
          const tile = createTile(c, !colHasScatter, refillChance);
          if (tile.symbol === 'SCATTER') colHasScatter = true;
          survivors.unshift(tile);
        }
        return survivors;
      });

      setBoard(nextBoard);
      soundFx.playCardDeal();

      const tNext = window.setTimeout(() => {
        runCascadeStep(
          nextBoard,
          stepIdx + 1,
          nextTotal,
          referenceBet,
          wasFreeSpin,
          [...combos, ...matchedNames]
        );
      }, 480);
      timersRef.current.push(tNext);
    }, 520);
    timersRef.current.push(tDrop);
  };

  const handleSpin = () => {
    if (isSpinning) return;

    const usingFreeSpin = freeSpinsLeft > 0;
    const activeBet = usingFreeSpin ? freeSpinBet : bet;

    if (!usingFreeSpin) {
      if (bet <= 0 || bet > balance) return;
      if (!onPlaceBet(bet)) return;
    } else {
      setFreeSpinsLeft((prev) => Math.max(0, prev - 1));
    }

    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    setIsSpinning(true);
    setSpinWin(0);
    setCascadeIdx(0);
    setStatusMessage(
      usingFreeSpin
        ? `ফ্রি স্পিন চলছে (${freeSpinsLeft - 1}টি বাকি)...`
        : 'সুপার এইস কার্ড নামছে...'
    );
    soundFx.playCardDeal();

    const freshBoard = createBoard(usingFreeSpin ? SCATTER_CHANCE_FREE_SPIN : SCATTER_CHANCE_NORMAL);
    setBoard(freshBoard);

    const tStart = window.setTimeout(() => {
      runCascadeStep(freshBoard, 0, 0, activeBet, usingFreeSpin, []);
    }, 450);
    timersRef.current.push(tStart);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">সুপার এইস (Super Ace)</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            সাধারণ উইন: ১০/১৫/২৯/৪৩/৪৬ · স্কেটার: ৩৬০/৫৮৮/৬০০/৭৬৬ কয়েন
          </p>
        </div>
        <div className="flex items-center gap-4">
          {freeSpinsLeft > 0 && (
            <div className="text-right">
              <p className="text-[11px] text-rose-300">ফ্রি স্পিন</p>
              <p className="text-lg font-mono tabular-nums font-bold text-rose-400">
                {freeSpinsLeft}টি
              </p>
            </div>
          )}
          <div className="text-right">
            <p className="text-[11px] text-slate-400">চলতি স্পিন জয়</p>
            <p className="text-lg font-mono tabular-nums font-bold text-amber-400">
              {formatChips(spinWin)} কয়েন
            </p>
          </div>
        </div>
      </div>

      <div
        className={`rounded-2xl border-2 p-4 sm:p-5 space-y-3.5 transition-colors ${
          isFreeMode
            ? 'border-rose-500/60 bg-gradient-to-b from-[#2A1026] to-[#0D101B]'
            : 'border-[#3B2618] bg-gradient-to-b from-[#1A1328] to-[#0D101B]'
        }`}
      >
        {/* Compact Multipliers & Scatter Strip at Top */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-amber-500/20">
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 mr-0.5" />
            <span className="text-slate-400 font-sans text-[11px] mr-1">গুণ:</span>
            {activeTrail.map((m, idx) => (
              <span
                key={m}
                className={`px-2 py-0.5 rounded border transition-colors ${
                  cascadeIdx === idx && isSpinning
                    ? isFreeMode
                      ? 'bg-rose-500 border-rose-300 text-white'
                      : 'bg-amber-500 border-amber-300 text-slate-950'
                    : idx < cascadeIdx && isSpinning
                      ? 'bg-emerald-600/25 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {m}×
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-rose-300 bg-rose-950/40 border border-rose-500/30 px-2 py-0.5 rounded">
              <Star className="w-3 h-3 fill-rose-400 text-rose-400" />
              <span>স্কেটার: {scatterOnBoard}/৩</span>
            </span>
          </div>
        </div>

        {/* 5x4 Card Grid Monitor */}
        <div className="rounded-xl border border-amber-500/25 bg-[#090B12] overflow-hidden">
          <div className="grid grid-cols-5 gap-2 p-2.5 sm:p-3.5">
            {board.map((col, cIdx) => (
              <div key={cIdx} className="space-y-2">
                {col.map((tile) => {
                  const isWild = tile.symbol === 'WILD';
                  const isScatter = tile.symbol === 'SCATTER';
                  const symMeta =
                    tile.symbol !== 'WILD' && tile.symbol !== 'SCATTER'
                      ? SYMBOL_DATA[tile.symbol]
                      : null;

                  return (
                    <div
                      key={tile.id}
                      className={`animate-card-deal h-14 sm:h-16 rounded-lg border flex flex-col items-center justify-center relative select-none transition-transform duration-150 ${
                        tile.matched
                          ? 'scale-95 ring-2 ring-amber-300 border-amber-300 bg-amber-500/25'
                          : isScatter
                            ? 'border-rose-400 bg-gradient-to-br from-rose-600/35 via-amber-500/20 to-purple-900/40 ring-1 ring-rose-400/50'
                            : isWild
                              ? 'border-amber-400 bg-gradient-to-br from-amber-500/30 to-rose-600/30'
                              : tile.isGolden
                                ? 'border-amber-400/80 bg-gradient-to-br from-[#3A2D12] to-[#1D1609]'
                                : 'border-slate-700/80 bg-[#141A29]'
                      }`}
                    >
                      {isScatter ? (
                        <div className="flex flex-col items-center">
                          <Star className="w-4 h-4 sm:w-5 sm:h-5 text-rose-300 fill-amber-400" />
                          <span className="text-[9px] font-bold text-rose-200 mt-0.5 tracking-tight">
                            SCATTER
                          </span>
                        </div>
                      ) : isWild ? (
                        <div className="flex flex-col items-center">
                          <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
                          <span className="text-[9px] font-mono font-bold text-amber-200 mt-0.5">
                            WILD
                          </span>
                        </div>
                      ) : (
                        <>
                          <span
                            className={`text-lg sm:text-xl font-mono font-extrabold ${
                              tile.isGolden ? 'text-amber-300' : symMeta?.color
                            }`}
                          >
                            {tile.symbol}
                          </span>
                          {tile.isGolden && (
                            <span className="text-[9px] font-medium text-amber-300/90 leading-none">
                              গোল্ড
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Attached Spin & Bet Dock on Monitor */}
          <div className="bg-[#0B111C] border-t border-amber-500/20 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-400 mr-1">
                {isFreeMode ? `ফ্রি (${freeSpinBet}):` : 'বাজি:'}
              </span>
              {BET_OPTIONS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  disabled={isSpinning || isFreeMode || amt > balance}
                  onClick={() => {
                    soundFx.playChip();
                    setBet(amt);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    (isFreeMode ? freeSpinBet : bet) === amt
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {amt}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
              <span className="text-xs text-amber-200 truncate max-w-[240px]">
                {statusMessage}
              </span>
              <button
                type="button"
                onClick={handleSpin}
                disabled={isSpinning || (!isFreeMode && (bet > balance || balance <= 0))}
                className={`inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0 ${
                  isFreeMode
                    ? 'bg-rose-500 hover:bg-rose-400 disabled:bg-slate-800 disabled:text-slate-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950'
                }`}
              >
                <RotateCw className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} />
                <span>
                  {isSpinning
                    ? 'ক্যাসকেড চলছে...'
                    : isFreeMode
                      ? `ফ্রি স্পিন (${freeSpinsLeft}টি)`
                      : `স্পিন করুন (${bet})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
