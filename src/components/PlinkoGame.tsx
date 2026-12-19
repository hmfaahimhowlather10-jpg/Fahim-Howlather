import {Sparkles, Zap} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface PlinkoGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

type PlinkoRisk = 'low' | 'medium' | 'high';
type RowCount = 8 | 10 | 12;

interface ActiveBall {
  id: number;
  bet: number;
  isGolden: boolean;
  waypoints: Array<{x: number; y: number}>;
  pegCoords: Array<{r: number; c: number}>;
  bucketIdx: number;
  startTime: number;
  duration: number;
  lastStep: number;
  rows: RowCount;
  buckets: number[];
}

interface PegFlash {
  key: string;
  until: number;
}

interface BucketFlash {
  idx: number;
  until: number;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const RISK_OPTIONS: Array<{id: PlinkoRisk; label: string}> = [
  {id: 'low', label: 'লো রিস্ক'},
  {id: 'medium', label: 'মাঝারি'},
  {id: 'high', label: 'হাই-জ্যাকপট'},
];
const ROW_OPTIONS: RowCount[] = [8, 10, 12];

const BUCKET_TABLES: Record<RowCount, Record<PlinkoRisk, number[]>> = {
  8: {
    low: [5, 2.5, 2, 0.6, 0.6, 0.6, 2, 2.5, 5],
    medium: [12, 4, 2, 0.6, 0.6, 0.6, 2, 4, 12],
    high: [25, 6, 2.5, 0.6, 0.6, 0.6, 2.5, 6, 25],
  },
  10: {
    low: [8, 3.5, 2.2, 2, 0.6, 0.6, 0.6, 2, 2.2, 3.5, 8],
    medium: [18, 6, 3, 2, 0.6, 0.6, 0.6, 2, 3, 6, 18],
    high: [36, 10, 3.5, 2, 0.6, 0.6, 0.6, 2, 3.5, 10, 36],
  },
  12: {
    low: [10, 4.5, 3, 2, 1.5, 0.6, 0.6, 0.6, 1.5, 2, 3, 4.5, 10],
    medium: [24, 8, 4, 2.2, 1.4, 0.6, 0.6, 0.6, 1.4, 2.2, 4, 8, 24],
    high: [50, 15, 5, 2.5, 1.2, 0.6, 0.6, 0.6, 1.2, 2.5, 5, 15, 50],
  },
};

const CANVAS_W = 540;
const CANVAS_H = 390;

function getGeometry(rows: RowCount) {
  const startY = 38;
  const bottomPad = 58;
  const rowGap = (CANVAS_H - startY - bottomPad) / rows;
  const maxPegs = rows + 2;
  const pegGap = Math.min(38, (CANVAS_W - 64) / maxPegs);
  return {startY, rowGap, pegGap};
}

export function PlinkoGame({balance, onPlaceBet, onPayout}: PlinkoGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [risk, setRisk] = useState<PlinkoRisk>('medium');
  const [rows, setRows] = useState<RowCount>(10);
  const [activeCount, setActiveCount] = useState<number>(0);
  const [recentDrops, setRecentDrops] = useState<Array<{mult: number; golden: boolean}>>([]);
  const [statusMessage, setStatusMessage] = useState<string>(
    'একসাথে একাধিক বল ছাড়ুন · গোল্ডেন বল (★) পড়লে বাকেটের পুরস্কার দ্বিগুণ!'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const ballsRef = useRef<ActiveBall[]>([]);
  const pegFlashesRef = useRef<PegFlash[]>([]);
  const bucketFlashRef = useRef<BucketFlash | null>(null);
  const nextBallIdRef = useRef<number>(1);
  const rowsRef = useRef<RowCount>(rows);
  const riskRef = useRef<PlinkoRisk>(risk);
  const onPayoutRef = useRef(onPayout);

  useEffect(() => {
    onPayoutRef.current = onPayout;
  }, [onPayout]);

  const drawScene = (now: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== CANVAS_W * dpr || canvas.height !== CANVAS_H * dpr) {
      canvas.width = CANVAS_W * dpr;
      canvas.height = CANVAS_H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Rich dark backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    bgGrad.addColorStop(0, '#09111A');
    bgGrad.addColorStop(1, '#0D1724');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    const curRows = rowsRef.current;
    const curBuckets = BUCKET_TABLES[curRows][riskRef.current];
    const {startY, rowGap, pegGap} = getGeometry(curRows);

    // Clean expired flashes
    pegFlashesRef.current = pegFlashesRef.current.filter((f) => f.until > now);
    const activeFlashKeys = new Set(pegFlashesRef.current.map((f) => f.key));

    // Draw Peg Pyramid
    const pegRadius = curRows === 12 ? 3.2 : 3.8;
    for (let r = 0; r < curRows; r++) {
      const pegsInRow = r + 3;
      const rowWidth = (pegsInRow - 1) * pegGap;
      const startX = CANVAS_W / 2 - rowWidth / 2;
      const y = startY + r * rowGap;

      for (let c = 0; c < pegsInRow; c++) {
        const x = startX + c * pegGap;
        const flashed = activeFlashKeys.has(`${r}:${c}`);

        if (flashed) {
          ctx.beginPath();
          ctx.arc(x, y, pegRadius + 4.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(x, y, pegRadius, 0, Math.PI * 2);
        ctx.fillStyle = flashed ? '#FDE68A' : '#94A3B8';
        ctx.fill();
      }
    }

    // Draw Multiplier Buckets
    const bCount = curBuckets.length;
    const totalW = (bCount - 1) * pegGap + Math.min(34, pegGap * 0.9);
    const bStartX = CANVAS_W / 2 - totalW / 2;
    const baseY = startY + curRows * rowGap + 12;
    const bFlash =
      bucketFlashRef.current && bucketFlashRef.current.until > now
        ? bucketFlashRef.current.idx
        : null;

    curBuckets.forEach((mult, idx) => {
      const bx = bStartX + idx * (totalW / bCount) + 1.5;
      const bw = totalW / bCount - 3;
      const isHit = bFlash === idx;
      const by = isHit ? baseY + 3 : baseY;

      ctx.fillStyle = isHit
        ? '#FBBF24'
        : mult >= 10
          ? '#B45309'
          : mult >= 2
            ? '#047857'
            : mult >= 1
              ? '#0F766E'
              : '#1E293B';

      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 30, 5);
      ctx.fill();

      ctx.strokeStyle = isHit ? '#FEF08A' : 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = isHit ? '#0F172A' : '#F8FAFC';
      ctx.font = `bold ${curRows === 12 ? 9.5 : 10.5}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${mult}×`, bx + bw / 2, by + 15);
    });

    // Draw Active Balls
    for (const ball of ballsRef.current) {
      if (now < ball.startTime) continue;
      const t = Math.max(0, Math.min((now - ball.startTime) / ball.duration, 1));
      const segTotal = ball.waypoints.length - 1;
      const segFloat = t * segTotal;
      const segIdx = Math.max(0, Math.min(Math.floor(segFloat), segTotal - 1));
      const segT = Math.max(0, Math.min(segFloat - segIdx, 1));

      const pA = ball.waypoints[segIdx];
      const pB = ball.waypoints[segIdx + 1];
      if (!pA || !pB) continue;
      const bx = pA.x + (pB.x - pA.x) * segT;
      const arcLift = Math.sin(segT * Math.PI) * 5;
      const by = pA.y + (pB.y - pA.y) * segT - arcLift;

      // Glow aura
      ctx.beginPath();
      ctx.arc(bx, by, ball.isGolden ? 10 : 8.5, 0, Math.PI * 2);
      ctx.fillStyle = ball.isGolden
        ? 'rgba(56, 189, 248, 0.35)'
        : 'rgba(245, 158, 11, 0.28)';
      ctx.fill();

      // Core ball
      ctx.beginPath();
      ctx.arc(bx, by, curRows === 12 ? 5.5 : 6.5, 0, Math.PI * 2);
      ctx.fillStyle = ball.isGolden ? '#38BDF8' : '#F59E0B';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ball.isGolden ? '#E0F2FE' : '#FEF3C7';
      ctx.stroke();
    }
  };

  const ensureLoop = () => {
    if (rafRef.current !== null) return;

    const tick = (now: number) => {
      const survivors: ActiveBall[] = [];
      let changed = false;

      for (const ball of ballsRef.current) {
        if (now < ball.startTime) {
          survivors.push(ball);
          continue;
        }
        const t = Math.max(0, Math.min((now - ball.startTime) / ball.duration, 1));
        const segTotal = ball.waypoints.length - 1;
        const segFloat = t * segTotal;
        const segIdx = Math.max(0, Math.min(Math.floor(segFloat), segTotal - 1));

        if (segIdx !== ball.lastStep && segIdx < ball.rows) {
          ball.lastStep = segIdx;
          const peg = ball.pegCoords[segIdx];
          if (peg) {
            pegFlashesRef.current.push({
              key: `${peg.r}:${peg.c}`,
              until: now + 180,
            });
          }
          soundFx.playTick(500 + segIdx * 24);
        }

        if (t < 1) {
          survivors.push(ball);
        } else {
          changed = true;
          bucketFlashRef.current = {idx: ball.bucketIdx, until: now + 320};
          const baseMult = ball.buckets[ball.bucketIdx];
          const finalMult = ball.isGolden ? Number((baseMult * 2).toFixed(2)) : baseMult;
          const payout = Math.round(ball.bet * finalMult);

          setRecentDrops((prev) =>
            [{mult: finalMult, golden: ball.isGolden}, ...prev].slice(0, 10)
          );

          if (payout >= ball.bet) {
            soundFx.playWin();
            setStatusMessage(
              ball.isGolden
                ? `গোল্ডেন বল (২×)! ${baseMult}× → ${finalMult}× বাকেটে +${formatChips(payout)} কয়েন!`
                : `${finalMult}× বাকেটে পড়েছে! +${formatChips(payout)} কয়েন`
            );
          } else {
            soundFx.playLose();
            setStatusMessage(`${finalMult}× বাকেটে পড়েছে — ফেরত ${formatChips(payout)} কয়েন`);
          }

          onPayoutRef.current(
            ball.bet,
            payout,
            `${ball.isGolden ? 'গোল্ডেন বল ' : ''}${finalMult}× বাকেট (${ball.rows} সারি)`,
            'প্লাঙ্কো ড্রপ'
          );
        }
      }

      ballsRef.current = survivors;
      if (changed) {
        setActiveCount(survivors.length);
      }

      drawScene(now);

      const hasFlashes =
        pegFlashesRef.current.length > 0 ||
        (bucketFlashRef.current !== null && bucketFlashRef.current.until > now);

      if (survivors.length > 0 || hasFlashes) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    rowsRef.current = rows;
    riskRef.current = risk;
    drawScene(performance.now());
  }, [rows, risk]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const spawnBall = (committedBet: number, delayOffsetMs = 0) => {
    const curRows = rows;
    const curBuckets = BUCKET_TABLES[curRows][risk];
    const {startY, rowGap, pegGap} = getGeometry(curRows);

    const dirs: number[] = [];
    let rights = 0;
    let netOffset = 0;
    for (let r = 0; r < curRows; r++) {
      // Gentle outward peg spread so balls realistically reach 2x, 3x & side buckets
      const rightProb = netOffset === 0 ? 0.5 : netOffset > 0 ? 0.58 : 0.42;
      const goRight = Math.random() < rightProb ? 1 : 0;
      netOffset += goRight === 1 ? 1 : -1;
      rights += goRight;
      dirs.push(goRight);
    }

    const waypoints: Array<{x: number; y: number}> = [{x: CANVAS_W / 2, y: 14}];
    const pegCoords: Array<{r: number; c: number}> = [];
    let colFloat = 1; // middle peg index at row 0 (3 pegs: 0,1,2)
    let offset = 0;

    for (let r = 0; r < curRows; r++) {
      pegCoords.push({r, c: Math.round(colFloat)});
      offset += dirs[r] === 1 ? 0.5 : -0.5;
      colFloat += dirs[r] === 1 ? 1 : 0;
      waypoints.push({
        x: CANVAS_W / 2 + offset * pegGap,
        y: startY + r * rowGap + 10,
      });
    }

    const finalY = startY + curRows * rowGap + 14;
    waypoints.push({x: waypoints[waypoints.length - 1].x, y: finalY});

    const isGolden = Math.random() < 0.22;

    ballsRef.current.push({
      id: nextBallIdRef.current++,
      bet: committedBet,
      isGolden,
      waypoints,
      pegCoords,
      bucketIdx: rights,
      startTime: performance.now() + delayOffsetMs,
      duration: curRows === 12 ? 1950 : curRows === 10 ? 1750 : 1550,
      lastStep: -1,
      rows: curRows,
      buckets: curBuckets,
    });

    setActiveCount(ballsRef.current.length);
    ensureLoop();
  };

  const handleDropSingle = () => {
    if (bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;
    soundFx.playChip();
    spawnBall(bet, 0);
  };

  const handleDropThree = () => {
    if (bet <= 0 || bet * 3 > balance) return;
    if (!onPlaceBet(bet * 3)) return;
    soundFx.playChip();
    spawnBall(bet, 0);
    spawnBall(bet, 140);
    spawnBall(bet, 280);
  };

  const canChangeBoard = activeCount === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">প্লাঙ্কো প্রো (Plinko)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ৮/১০/১২ সারি পিরামিড · ৩টি রিস্ক লেভেল · মাল্টি-বল ড্রপ ও গোল্ডেন বল (২×)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono tabular-nums">
          <span className="text-slate-400 mr-1">শেষ ফলাফল:</span>
          {recentDrops.length === 0 ? (
            <span className="text-slate-500">এখনো নেই</span>
          ) : (
            recentDrops.slice(0, 7).map((d, idx) => (
              <span
                key={idx}
                className={`px-2 py-0.5 rounded border ${
                  d.golden
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-200 font-bold'
                    : d.mult >= 2
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                {d.mult}×
              </span>
            ))
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
        <div className="w-full flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 bg-[#0B1218]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400">সারি:</span>
            {ROW_OPTIONS.map((r) => (
              <button
                key={r}
                type="button"
                disabled={!canChangeBoard}
                onClick={() => setRows(r)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border cursor-pointer disabled:opacity-45 ${
                  rows === r
                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {r} সারি
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400">রিস্ক:</span>
            {RISK_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!canChangeBoard}
                onClick={() => setRisk(opt.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer disabled:opacity-45 ${
                  risk === opt.id
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 flex flex-col items-center gap-2.5 bg-[#090F17]">
          <canvas
            ref={canvasRef}
            className="w-full max-w-[540px] h-auto rounded-xl border border-slate-800/80"
          />
          <div className="w-full max-w-[540px] text-center py-1.5 px-3 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200">
            {statusMessage}
          </div>
        </div>

        <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={amt > balance}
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDropThree}
              disabled={bet * 3 > balance || balance <= 0}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Zap className="w-4 h-4" />
              <span>৩ বল ({bet * 3})</span>
            </button>
            <button
              type="button"
              onClick={handleDropSingle}
              disabled={bet > balance || balance <= 0}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" />
              <span>বল ছাড়ুন ({bet})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
