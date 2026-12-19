import {Trash2} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface RouletteGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (
    bet: number,
    payout: number,
    summary: string,
    gameName: 'ইউরোপীয় রুলেট'
  ) => void;
}

const WHEEL_NUMBERS = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];

const RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

type BetKey =
  | `n:${number}`
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'dozen1'
  | 'dozen2'
  | 'dozen3';

const CHIP_DENOMS = [10, 50, 100, 500];

function getNumberColor(num: number): 'green' | 'red' | 'black' {
  if (num === 0) return 'green';
  return RED_NUMBERS.has(num) ? 'red' : 'black';
}

export function RouletteGame({balance, onPlaceBet, onPayout}: RouletteGameProps) {
  const [selectedChip, setSelectedChip] = useState<number>(50);
  const [bets, setBets] = useState<Partial<Record<BetKey, number>>>({});
  const [lastBets, setLastBets] = useState<Partial<Record<BetKey, number>>>({});
  const [isSpinning, setIsSpinning] = useState(false);
  const [winningNumber, setWinningNumber] = useState<number | null>(null);
  const [recentNumbers, setRecentNumbers] = useState<number[]>([17, 0, 32, 8, 21]);
  const [resultText, setResultText] = useState<string>('বোর্ডে চিপ বসিয়ে চাকা ঘোরান');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wheelAngleRef = useRef<number>(0);
  const ballAngleRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);

  const totalBet = Object.values(bets).reduce<number>((sum, val) => sum + (val ?? 0), 0);

  const drawWheel = (
    wheelRot: number,
    ballRot: number | null,
    ballRadiusRatio = 0.62,
    highlightedNum: number | null = null
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cssSize = 360;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== cssSize * dpr || canvas.height !== cssSize * dpr) {
      canvas.width = cssSize * dpr;
      canvas.height = cssSize * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);

    const cx = cssSize / 2;
    const cy = cssSize / 2;
    const bowlOuterR = cssSize * 0.48;
    const ballTrackR = cssSize * 0.415;
    const wheelHeadR = cssSize * 0.375;
    const pocketInnerR = cssSize * 0.22;
    const turretBaseR = cssSize * 0.175;
    const sliceAngle = (Math.PI * 2) / WHEEL_NUMBERS.length;

    // 1. Outer Mahogany Bowl & Ball Track
    const bowlGrad = ctx.createRadialGradient(cx, cy, wheelHeadR, cx, cy, bowlOuterR);
    bowlGrad.addColorStop(0, '#1B0D08');
    bowlGrad.addColorStop(0.55, '#4A2416');
    bowlGrad.addColorStop(0.85, '#33170D');
    bowlGrad.addColorStop(1, '#1A0B06');

    ctx.beginPath();
    ctx.arc(cx, cy, bowlOuterR, 0, Math.PI * 2);
    ctx.fillStyle = bowlGrad;
    ctx.fill();

    // Outer brass trim
    ctx.beginPath();
    ctx.arc(cx, cy, bowlOuterR - 1.5, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#C89B3C';
    ctx.stroke();

    // Ball track groove shadow
    ctx.beginPath();
    ctx.arc(cx, cy, ballTrackR, 0, Math.PI * 2);
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.stroke();

    // 8 Brass Diamond Deflectors on the static bowl
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const dx = cx + Math.cos(a) * (wheelHeadR + 12);
      const dy = cy + Math.sin(a) * (wheelHeadR + 12);
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(6.5, 0);
      ctx.lineTo(0, 4.5);
      ctx.lineTo(-6.5, 0);
      ctx.closePath();
      ctx.fillStyle = '#E5B94C';
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = '#785116';
      ctx.stroke();
      ctx.restore();
    }

    // 2. Rotating Wheel Head (Number Ring + Recessed Pockets)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, wheelHeadR, 0, Math.PI * 2);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.restore();

    WHEEL_NUMBERS.forEach((num, idx) => {
      const start = wheelRot + idx * sliceAngle - sliceAngle / 2;
      const end = start + sliceAngle;
      const color = getNumberColor(num);
      const isWin = highlightedNum === num;

      // Sector fill
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, wheelHeadR, start, end);
      ctx.closePath();
      ctx.fillStyle = color === 'green' ? '#047857' : color === 'red' ? '#B91C1C' : '#0F172A';
      ctx.fill();

      // Winning pocket glow overlay
      if (isWin) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, wheelHeadR, start, end);
        ctx.closePath();
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.fill();
      }

      // Metallic gold pocket fret divider
      ctx.beginPath();
      ctx.moveTo(
        cx + Math.cos(start) * pocketInnerR,
        cy + Math.sin(start) * pocketInnerR
      );
      ctx.lineTo(cx + Math.cos(start) * wheelHeadR, cy + Math.sin(start) * wheelHeadR);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#D4AF37';
      ctx.stroke();

      // Number label on outer band
      const mid = start + sliceAngle / 2;
      ctx.save();
      ctx.translate(
        cx + Math.cos(mid) * (wheelHeadR * 0.86),
        cy + Math.sin(mid) * (wheelHeadR * 0.86)
      );
      ctx.rotate(mid + Math.PI / 2);
      ctx.fillStyle = isWin ? '#FDE68A' : '#F8FAFC';
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), 0, 0);
      ctx.restore();
    });

    // Ring separating numbers from pocket wells
    ctx.beginPath();
    ctx.arc(cx, cy, wheelHeadR * 0.72, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.7)';
    ctx.stroke();

    // Inner bevel shading on pocket well
    const wellGrad = ctx.createRadialGradient(cx, cy, pocketInnerR, cx, cy, wheelHeadR * 0.72);
    wellGrad.addColorStop(0, 'rgba(0,0,0,0.45)');
    wellGrad.addColorStop(0.5, 'rgba(0,0,0,0)');
    wellGrad.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.beginPath();
    ctx.arc(cx, cy, wheelHeadR * 0.72, 0, Math.PI * 2);
    ctx.arc(cx, cy, pocketInnerR, 0, Math.PI * 2, true);
    ctx.fillStyle = wellGrad;
    ctx.fill();

    // 3. Center Turret & Sculpted Brass Spokes
    const coneGrad = ctx.createRadialGradient(
      cx - 8,
      cy - 8,
      4,
      cx,
      cy,
      turretBaseR + 14
    );
    coneGrad.addColorStop(0, '#4A2416');
    coneGrad.addColorStop(0.6, '#2A140C');
    coneGrad.addColorStop(1, '#120804');

    ctx.beginPath();
    ctx.arc(cx, cy, pocketInnerR, 0, Math.PI * 2);
    ctx.fillStyle = coneGrad;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#D97706';
    ctx.stroke();

    // 4 Brass Cross Spokes + Finial Knobs
    for (let i = 0; i < 4; i++) {
      const a = wheelRot + (i * Math.PI) / 2;
      const endX = cx + Math.cos(a) * (pocketInnerR - 6);
      const endY = cy + Math.sin(a) * (pocketInnerR - 6);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(endX, endY, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#FDE68A';
      ctx.fill();
    }

    // Center Brass Turret Cap
    const capGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 16);
    capGrad.addColorStop(0, '#FEF3C7');
    capGrad.addColorStop(0.45, '#F59E0B');
    capGrad.addColorStop(1, '#92400E');
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fillStyle = capGrad;
    ctx.fill();

    // 4. Ivory Ball with 3D Specular & Drop Shadow
    if (ballRot !== null) {
      const br = wheelHeadR * ballRadiusRatio;
      const bx = cx + Math.cos(ballRot) * br;
      const by = cy + Math.sin(ballRot) * br;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;

      const ballGrad = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 6.2);
      ballGrad.addColorStop(0, '#FFFFFF');
      ballGrad.addColorStop(0.65, '#E2E8F0');
      ballGrad.addColorStop(1, '#94A3B8');

      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.fillStyle = ballGrad;
      ctx.fill();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!isSpinning) {
      drawWheel(
        wheelAngleRef.current,
        winningNumber !== null ? ballAngleRef.current : null,
        0.62,
        winningNumber
      );
    }
  }, [winningNumber, isSpinning]);

  useEffect(() => {
    return () => {
      if (animFrameRef.current !== null) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, []);

  const placeChipOn = (key: BetKey) => {
    if (isSpinning) return;
    if (totalBet + selectedChip > balance) return;
    soundFx.playChip();
    setBets((prev) => ({
      ...prev,
      [key]: (prev[key] ?? 0) + selectedChip,
    }));
  };

  const clearBets = () => {
    if (isSpinning) return;
    setBets({});
  };

  const repeatLastBets = () => {
    if (isSpinning) return;
    const sum = Object.values(lastBets).reduce<number>((a, b) => a + (b ?? 0), 0);
    if (sum > 0 && sum <= balance) {
      soundFx.playChip();
      setBets({...lastBets});
    }
  };

  const calculatePayoutFor = (num: number, placedBets: Partial<Record<BetKey, number>>): number => {
    let totalReturn = 0;
    const color = getNumberColor(num);

    for (const [key, amount] of Object.entries(placedBets)) {
      if (!amount || amount <= 0) continue;
      if (key.startsWith('n:')) {
        const target = Number(key.slice(2));
        if (target === num) totalReturn += amount * 36;
      } else if (key === 'red' && color === 'red') {
        totalReturn += amount * 2;
      } else if (key === 'black' && color === 'black') {
        totalReturn += amount * 2;
      } else if (key === 'even' && num !== 0 && num % 2 === 0) {
        totalReturn += amount * 2;
      } else if (key === 'odd' && num % 2 === 1) {
        totalReturn += amount * 2;
      } else if (key === 'low' && num >= 1 && num <= 18) {
        totalReturn += amount * 2;
      } else if (key === 'high' && num >= 19 && num <= 36) {
        totalReturn += amount * 2;
      } else if (key === 'dozen1' && num >= 1 && num <= 12) {
        totalReturn += amount * 3;
      } else if (key === 'dozen2' && num >= 13 && num <= 24) {
        totalReturn += amount * 3;
      } else if (key === 'dozen3' && num >= 25 && num <= 36) {
        totalReturn += amount * 3;
      }
    }
    return totalReturn;
  };

  const handleSpin = () => {
    if (isSpinning || totalBet <= 0 || totalBet > balance) return;
    if (!onPlaceBet(totalBet)) return;

    const committedBets = {...bets};
    const committedTotal = totalBet;
    setLastBets(committedBets);
    setIsSpinning(true);
    setWinningNumber(null);
    setResultText('চাকা ঘুরছে — বলটি পকেটে নামছে...');

    const pocketIdx = Math.floor(Math.random() * WHEEL_NUMBERS.length);
    const chosenNum = WHEEL_NUMBERS[pocketIdx];
    const sliceAngle = (Math.PI * 2) / WHEEL_NUMBERS.length;

    // Wheel spins clockwise; ball orbits counter-clockwise then drops & locks into winning pocket
    const startWheel = wheelAngleRef.current;
    const wheelDelta = Math.PI * 7 + Math.random() * Math.PI * 2;
    const targetWheel = startWheel + wheelDelta;
    const pocketFinalAngle = targetWheel + pocketIdx * sliceAngle;
    const startBall = pocketFinalAngle + Math.PI * 14;

    const duration = 4500;
    const startTime = performance.now();
    let lastTickStep = -1;

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);

      // Quartic ease-out for realistic heavy brass rotor inertia
      const wheelEase = 1 - Math.pow(1 - t, 3.2);
      const curWheel = startWheel + wheelDelta * wheelEase;

      let curBall: number;
      let radiusRatio: number;

      if (t < 0.62) {
        // Phase 1: Ball orbits fast counter-clockwise on outer mahogany ball track
        const p1 = t / 0.62;
        const ballEase = 1 - Math.pow(1 - p1, 2.2);
        const dropAngle = curWheel + pocketIdx * sliceAngle + Math.PI * 2.4;
        curBall = startBall + (dropAngle - startBall) * ballEase;
        radiusRatio = 1.11;
      } else if (t < 0.86) {
        // Phase 2: Ball hits deflectors, drops inward with realistic bounce onto pocket ring
        const p2 = (t - 0.62) / 0.24;
        const currentPocketAngle = curWheel + pocketIdx * sliceAngle;
        const remainingOrbit = (1 - Math.pow(p2, 1.4)) * (Math.PI * 2.4);
        curBall = currentPocketAngle + remainingOrbit;
        const bounce = Math.abs(Math.sin(p2 * Math.PI * 3.5)) * (1 - p2) * 0.14;
        radiusRatio = 1.11 - p2 * 0.49 + bounce;
      } else {
        // Phase 3: Ball settles in the winning pocket and rotates together with the wheel head
        const p3 = (t - 0.86) / 0.14;
        const settleJiggle = Math.sin(p3 * Math.PI * 2) * (1 - p3) * 0.03;
        curBall = curWheel + pocketIdx * sliceAngle + settleJiggle;
        radiusRatio = 0.62;
      }

      wheelAngleRef.current = curWheel;
      ballAngleRef.current = curBall;
      drawWheel(curWheel, curBall, radiusRatio, t >= 0.96 ? chosenNum : null);

      const tickStep = Math.floor((t < 0.86 ? t : 0.86) * 46);
      if (tickStep !== lastTickStep && t < 0.88) {
        lastTickStep = tickStep;
        soundFx.playTick(t > 0.62 ? 480 + (1 - t) * 220 : 620 + (1 - t) * 180);
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        setWinningNumber(chosenNum);
        setRecentNumbers((prev) => [chosenNum, ...prev].slice(0, 12));

        const payout = calculatePayoutFor(chosenNum, committedBets);
        const colorLabel =
          chosenNum === 0 ? 'সবুজ' : RED_NUMBERS.has(chosenNum) ? 'লাল' : 'কালো';

        if (payout > 0) {
          soundFx.playWin();
          setResultText(
            `বিজয়ী নম্বর ${chosenNum} (${colorLabel}) — আপনি পেলেন ${formatChips(payout)} কয়েন!`
          );
        } else {
          soundFx.playLose();
          setResultText(`ফলাফল ${chosenNum} (${colorLabel}) — এবার জিততে পারেননি`);
        }

        onPayout(
          committedTotal,
          payout,
          `নম্বর ${chosenNum} (${colorLabel})`,
          'ইউরোপীয় রুলেট'
        );
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);
  };

  const renderChipMarker = (amount?: number) => {
    if (!amount) return null;
    return (
      <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono text-[10px] font-bold shadow">
        {amount}
      </span>
    );
  };

  // Board rows 3, 2, 1 top-to-bottom like real Roulette
  const boardRows = [
    Array.from({length: 12}, (_, i) => (i + 1) * 3),
    Array.from({length: 12}, (_, i) => (i + 1) * 3 - 1),
    Array.from({length: 12}, (_, i) => (i + 1) * 3 - 2),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">ইউরোপীয় রুলেট</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            সিঙ্গেল জিরো চাকা · সোজা নম্বর ৩৫:১ · ডজন ২:১ · লাল/কালো ১:১
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-400">সাম্প্রতিক:</span>
          <div className="flex items-center gap-2 font-mono tabular-nums">
            {recentNumbers.slice(0, 8).map((num, idx) => {
              const color = getNumberColor(num);
              return (
                <span
                  key={`${num}-${idx}`}
                  className={`font-bold ${
                    color === 'green'
                      ? 'text-emerald-400'
                      : color === 'red'
                        ? 'text-rose-400'
                        : 'text-slate-200'
                  }`}
                >
                  {num}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Wheel Monitor Column + Attached Spin Dock */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-800 bg-[#0E291C] overflow-hidden flex flex-col">
          <div className="p-5 flex flex-col items-center space-y-3">
            <canvas
              ref={canvasRef}
              className="w-[280px] h-[280px] sm:w-[330px] sm:h-[330px]"
            />

            <div className="w-full text-center py-2 px-3 rounded-lg bg-black/35 border border-white/10">
              <p className="text-xs sm:text-sm font-medium text-amber-200">{resultText}</p>
              {winningNumber !== null && !isSpinning && (
                <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
                  শেষ ফলাফল: {winningNumber}
                </p>
              )}
            </div>
          </div>

          <div className="bg-black/45 border-t border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-emerald-100">
              মোট বাজি:{' '}
              <span className="font-mono tabular-nums font-bold text-amber-300">
                {formatChips(totalBet)} কয়েন
              </span>
            </div>

            <button
              type="button"
              onClick={handleSpin}
              disabled={isSpinning || totalBet <= 0 || totalBet > balance}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isSpinning ? 'ঘুরছে...' : 'চাকা ঘোরান'}
            </button>
          </div>
        </div>

        {/* Betting Board Column */}
        <div className="xl:col-span-7 rounded-2xl border-2 border-[#2D1B14] bg-[#0F492D] p-5 space-y-5">
          {/* Chip & Spin Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-emerald-100/80 mr-1">চিপ:</span>
              {CHIP_DENOMS.map((denom) => (
                <button
                  key={denom}
                  type="button"
                  onClick={() => {
                    soundFx.playChip();
                    setSelectedChip(denom);
                  }}
                  className={`w-11 h-11 rounded-full border-2 font-mono text-xs font-bold transition-transform cursor-pointer ${
                    selectedChip === denom
                      ? 'border-amber-300 bg-amber-500 text-slate-950 scale-105'
                      : 'border-dashed border-amber-300/60 bg-slate-900/90 text-amber-300 hover:bg-slate-800'
                  }`}
                >
                  {denom}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={repeatLastBets}
                disabled={isSpinning || Object.keys(lastBets).length === 0}
                className="px-3 py-2 rounded-lg bg-black/30 hover:bg-black/45 disabled:opacity-40 text-xs text-slate-100 border border-white/15 cursor-pointer disabled:cursor-not-allowed"
              >
                আগের বাজি
              </button>
              <button
                type="button"
                onClick={clearBets}
                disabled={isSpinning || totalBet === 0}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-black/30 hover:bg-black/45 disabled:opacity-40 text-xs text-slate-100 border border-white/15 cursor-pointer disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>মুছুন</span>
              </button>
            </div>
          </div>

          {/* 0 + 1-36 Grid */}
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[540px] space-y-2">
              <div className="grid grid-cols-13 gap-1.5">
                {/* Zero button spanning 3 rows */}
                <button
                  type="button"
                  onClick={() => placeChipOn('n:0')}
                  className="relative row-span-3 rounded-md bg-emerald-700 hover:bg-emerald-600 border border-emerald-300/40 text-white font-mono font-bold text-base flex items-center justify-center min-h-[128px] cursor-pointer"
                >
                  0{renderChipMarker(bets['n:0'])}
                </button>

                {boardRows.map((row) =>
                  row.map((num) => {
                    const isRed = RED_NUMBERS.has(num);
                    const key: BetKey = `n:${num}`;
                    const isWinner = winningNumber === num && !isSpinning;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => placeChipOn(key)}
                        className={`relative h-10 rounded border font-mono text-xs font-bold text-white transition-colors cursor-pointer ${
                          isRed
                            ? 'bg-[#B91C1C] hover:bg-[#DC2626]'
                            : 'bg-[#111827] hover:bg-[#1E293B]'
                        } ${isWinner ? 'border-amber-300 ring-2 ring-amber-400' : 'border-white/20'}`}
                      >
                        {num}
                        {renderChipMarker(bets[key])}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Dozens */}
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(
                  [
                    ['dozen1', '১ম ১২ (১–১২)'],
                    ['dozen2', '২য় ১২ (১৩–২৪)'],
                    ['dozen3', '৩য় ১২ (২৫–৩৬)'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => placeChipOn(key)}
                    className="relative h-10 rounded border border-white/25 bg-black/25 hover:bg-black/40 text-xs font-medium text-white cursor-pointer"
                  >
                    {label}
                    {renderChipMarker(bets[key])}
                  </button>
                ))}
              </div>

              {/* Even-money bets */}
              <div className="grid grid-cols-6 gap-1.5">
                {(
                  [
                    ['low', '১–১৮', 'bg-black/25 hover:bg-black/40'],
                    ['even', 'জোড়', 'bg-black/25 hover:bg-black/40'],
                    ['red', 'লাল', 'bg-[#B91C1C] hover:bg-[#DC2626]'],
                    ['black', 'কালো', 'bg-[#111827] hover:bg-[#1E293B]'],
                    ['odd', 'বিজোড়', 'bg-black/25 hover:bg-black/40'],
                    ['high', '১৯–৩৬', 'bg-black/25 hover:bg-black/40'],
                  ] as const
                ).map(([key, label, colorCls]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => placeChipOn(key)}
                    className={`relative h-10 rounded border border-white/25 text-xs font-medium text-white cursor-pointer ${colorCls}`}
                  >
                    {label}
                    {renderChipMarker(bets[key])}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Spin Action Footer */}
          <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-emerald-100">
              মোট বাজি:{' '}
              <span className="font-mono tabular-nums font-bold text-amber-300">
                {formatChips(totalBet)} কয়েন
              </span>
            </div>

            <button
              type="button"
              onClick={handleSpin}
              disabled={isSpinning || totalBet <= 0 || totalBet > balance}
              className="px-7 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isSpinning ? 'ঘুরছে...' : 'চাকা ঘোরান'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
