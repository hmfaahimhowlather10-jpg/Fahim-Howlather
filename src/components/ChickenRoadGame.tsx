import {Bird, Car, Flame, ShieldAlert} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface ChickenRoadGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

interface AmbientCar {
  lane: number;
  y: number;
  speed: number;
  color: string;
}

interface SuddenCrashCar {
  lane: number;
  y: number;
  targetY: number;
  active: boolean;
  impacted: boolean;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const LANE_MULTS: Record<'easy' | 'hard', number[]> = {
  easy: [1.3, 1.8, 2.5, 3.5, 4.8, 6.7, 9.3, 13.0],
  hard: [1.6, 2.8, 4.8, 8.2, 14.0, 24.0, 42.0, 72.0],
};

const CAR_COLORS = ['#EF4444', '#38BDF8', '#F97316', '#A855F7', '#EC4899'];

export function ChickenRoadGame({balance, onPlaceBet, onPayout}: ChickenRoadGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [mode, setMode] = useState<'easy' | 'hard'>('easy');
  const [phase, setPhase] = useState<'IDLE' | 'PLAYING' | 'STEPPING' | 'CRASHED' | 'CASHED'>('IDLE');
  const [currentLane, setCurrentLane] = useState<number>(-1);
  const [trapLanes, setTrapLanes] = useState<boolean[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>(
    'বাজি ধরে মুরগি নিয়ে হাইওয়ে পার হওয়া শুরু করুন — হঠাৎ গাড়ি আসার আগেই ক্যাশ আউট করুন!'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const onPayoutRef = useRef(onPayout);
  onPayoutRef.current = onPayout;

  const stateRef = useRef({
    phase: 'IDLE' as 'IDLE' | 'PLAYING' | 'STEPPING' | 'CRASHED' | 'CASHED',
    currentLane: -1,
    trapLanes: [] as boolean[],
    mode: 'easy' as 'easy' | 'hard',
    chickenVisualLane: -1,
    hopFromLane: -1,
    hopToLane: -1,
    hopStart: 0,
    ambientCars: [] as AmbientCar[],
    suddenCar: null as SuddenCrashCar | null,
    activeBet: 0,
  });

  stateRef.current.phase = phase;
  stateRef.current.mode = mode;

  const mults = LANE_MULTS[mode];
  const hitChance = mode === 'easy' ? 0.28 : 0.42;
  const currentMult = currentLane >= 0 ? mults[currentLane] : 1.0;
  const isRoundActive = phase === 'PLAYING' || phase === 'STEPPING';
  const stakeForPreview = isRoundActive ? activeBet : bet;
  const currentCashoutPayout =
    currentLane >= 0 ? Math.round(stakeForPreview * currentMult) : 0;
  const currentNetProfit = currentCashoutPayout - stakeForPreview;
  const nextLaneIdx = Math.min(mults.length - 1, currentLane + 1);
  const nextStepMult = mults[nextLaneIdx];
  const nextStepPayout = Math.round(stakeForPreview * nextStepMult);

  const drawCarShape = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    color: string,
    headlights: boolean
  ) => {
    const cw = 32;
    const ch = 54;

    if (headlights) {
      const grad = ctx.createLinearGradient(cx, cy + ch / 2, cx, cy + ch / 2 + 44);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + ch / 2);
      ctx.lineTo(cx + 14, cy + ch / 2);
      ctx.lineTo(cx + 24, cy + ch / 2 + 44);
      ctx.lineTo(cx - 24, cy + ch / 2 + 44);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(cx - cw / 2, cy - ch / 2, cw, ch, 8);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(cx - cw / 2 + 4, cy - 4, cw - 8, 18, 4);
    ctx.fill();

    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(cx - 12, cy + ch / 2 - 5, 7, 4);
    ctx.fillRect(cx + 5, cy + ch / 2 - 5, 7, 4);

    ctx.fillStyle = '#FB7185';
    ctx.fillRect(cx - 12, cy - ch / 2 + 1, 7, 3);
    ctx.fillRect(cx + 5, cy - ch / 2 + 1, 7, 3);
  };

  useEffect(() => {
    let lastTime = performance.now();
    let spawnCooldown = 0.4;

    const renderLoop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const st = stateRef.current;
        const shoulderW = 54;
        const roadW = w - shoulderW * 2;
        const laneW = roadW / 8;
        const chickenY = h * 0.56;

        spawnCooldown -= dt;
        if (spawnCooldown <= 0) {
          spawnCooldown = 0.35 + Math.random() * 0.45;
          const minFreeLane = Math.max(0, st.currentLane + 1);
          if (minFreeLane < 8 && st.ambientCars.length < 7) {
            const lane = minFreeLane + Math.floor(Math.random() * (8 - minFreeLane));
            const laneHasCloseCar = st.ambientCars.some((c) => c.lane === lane && c.y < 110);
            if (!laneHasCloseCar) {
              st.ambientCars.push({
                lane,
                y: -45,
                speed: 230 + Math.random() * 190,
                color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
              });
            }
          }
        }

        st.ambientCars = st.ambientCars.filter((car) => {
          car.y += car.speed * dt;
          return car.y < h + 70;
        });

        if (st.phase === 'STEPPING') {
          const hopElapsed = Math.max(0, now - st.hopStart);
          const hopProgress = Math.min(1, hopElapsed / 220);
          st.chickenVisualLane =
            st.hopFromLane + (st.hopToLane - st.hopFromLane) * hopProgress;
        }

        if (st.suddenCar && st.suddenCar.active && !st.suddenCar.impacted) {
          st.suddenCar.y += 1250 * dt;
          if (st.suddenCar.y >= st.suddenCar.targetY - 12) {
            st.suddenCar.y = st.suddenCar.targetY - 12;
            st.suddenCar.impacted = true;
            setPhase('CRASHED');
            soundFx.playLose();
            const failedLane = st.suddenCar.lane;
            setStatusMessage(
              `হঠাৎ গাড়ি এসে লেন ${failedLane + 1}-এ ধাক্কা দিয়েছে! বাজি শেষ`
            );
            onPayoutRef.current(
              st.activeBet,
              0,
              `লেন ${failedLane + 1}-এ হঠাৎ গাড়ি ক্র্যাশ`,
              'চিকেন রোড'
            );
          }
        }

        ctx.clearRect(0, 0, w, h);

        ctx.fillStyle = '#0D291C';
        ctx.fillRect(0, 0, shoulderW, h);
        ctx.fillStyle = '#1E2912';
        ctx.fillRect(w - shoulderW, 0, shoulderW, h);

        ctx.fillStyle = '#101824';
        ctx.fillRect(shoulderW, 0, roadW, h);

        const activeMults = LANE_MULTS[st.mode];

        for (let i = 0; i < 8; i++) {
          const lx = shoulderW + i * laneW;
          const isPassed =
            i < st.currentLane || (i === st.currentLane && st.phase !== 'CRASHED');
          const isCrashedHere = i === st.currentLane && st.phase === 'CRASHED';
          const isRevealedTrap =
            (st.phase === 'CRASHED' || st.phase === 'CASHED') && st.trapLanes[i];

          if (isCrashedHere) {
            ctx.fillStyle = 'rgba(225, 29, 72, 0.25)';
            ctx.fillRect(lx, 0, laneW, h);
          } else if (isPassed) {
            ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
            ctx.fillRect(lx, 0, laneW, h);
          } else if (i === st.currentLane + 1 && st.phase === 'PLAYING') {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.10)';
            ctx.fillRect(lx, 0, laneW, h);
          }

          ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
          ctx.lineWidth = 2;
          ctx.setLineDash([12, 12]);
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, h);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isPassed) {
            ctx.fillStyle = '#10B981';
            ctx.fillRect(lx + 10, 46, laneW - 20, 7);
          }

          ctx.fillStyle = isCrashedHere
            ? '#FDA4AF'
            : isPassed
              ? '#6EE7B7'
              : '#FCD34D';
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${activeMults[i]}×`, lx + laneW / 2, 26);

          if (isRevealedTrap && !isCrashedHere) {
            ctx.fillStyle = 'rgba(244, 63, 94, 0.85)';
            ctx.font = 'bold 11px sans-serif';
            ctx.fillText('বিপদ', lx + laneW / 2, h - 18);
          }
        }

        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w - shoulderW, 0);
        ctx.lineTo(w - shoulderW, h);
        ctx.stroke();

        ctx.fillStyle = '#FBBF24';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('লক্ষ্য', w - shoulderW / 2, h / 2);

        ctx.fillStyle = '#6EE7B7';
        ctx.fillText('শুরু', shoulderW / 2, 26);

        st.ambientCars.forEach((car) => {
          if (car.lane <= st.currentLane && st.phase !== 'IDLE') return;
          const cx = shoulderW + car.lane * laneW + laneW / 2;
          drawCarShape(ctx, cx, car.y, car.color, false);
        });

        if (st.suddenCar && st.suddenCar.active) {
          const cx = shoulderW + st.suddenCar.lane * laneW + laneW / 2;
          drawCarShape(ctx, cx, st.suddenCar.y, '#DC2626', true);

          if (st.suddenCar.impacted) {
            ctx.beginPath();
            ctx.arc(cx, chickenY, 26, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
            ctx.fill();
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        }

        const chickenCenterX =
          st.chickenVisualLane < 0
            ? shoulderW / 2
            : shoulderW + st.chickenVisualLane * laneW + laneW / 2;
        const hopBounce =
          st.phase === 'STEPPING'
            ? Math.sin(((now - st.hopStart) / 220) * Math.PI) * 14
            : 0;
        const cy = chickenY - hopBounce;

        ctx.save();
        ctx.translate(chickenCenterX, cy);
        if (st.phase === 'CRASHED') {
          ctx.globalAlpha = 0.65;
          ctx.rotate(0.7);
        }

        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(0, 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#F59E0B';
        ctx.stroke();

        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(-2, -11, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(11, -1);
        ctx.lineTo(19, 3);
        ctx.lineTo(11, 6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(5, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(renderLoop);
    };

    rafRef.current = requestAnimationFrame(renderLoop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startRun = () => {
    if (isRoundActive || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const generatedTraps = mults.map(() => Math.random() < hitChance);
    setTrapLanes(generatedTraps);
    setActiveBet(bet);
    setCurrentLane(-1);
    stateRef.current.trapLanes = generatedTraps;
    stateRef.current.activeBet = bet;
    stateRef.current.currentLane = -1;
    stateRef.current.chickenVisualLane = -1;
    stateRef.current.suddenCar = null;
    setPhase('PLAYING');
    setStatusMessage('সামনে এগোতে ক্লিক করুন — যেকোনো লেনে হঠাৎ গাড়ি চলে আসতে পারে!');
    soundFx.playChip();
  };

  const handleStepForward = () => {
    if (phase !== 'PLAYING') return;
    const nextLane = currentLane + 1;
    if (nextLane >= mults.length) return;

    const isCrash = trapLanes[nextLane];
    const now = performance.now();

    stateRef.current.hopFromLane = currentLane;
    stateRef.current.hopToLane = nextLane;
    stateRef.current.hopStart = now;
    setPhase('STEPPING');

    window.setTimeout(() => {
      stateRef.current.chickenVisualLane = nextLane;
      stateRef.current.currentLane = nextLane;
      setCurrentLane(nextLane);

      if (isCrash) {
        const canvasH = canvasRef.current?.height ?? 270;
        stateRef.current.suddenCar = {
          lane: nextLane,
          y: -50,
          targetY: canvasH * 0.56,
          active: true,
          impacted: false,
        };
        soundFx.playTick(220);
        return;
      }

      const reachedMult = mults[nextLane];
      if (nextLane === mults.length - 1) {
        const payout = Math.round(activeBet * reachedMult);
        setPhase('CASHED');
        soundFx.playWin();
        setStatusMessage(
          `অসাধারণ! সব ৮ লেন পার হয়ে গ্র্যান্ড ${reachedMult}× (+${formatChips(payout)} কয়েন)!`
        );
        onPayout(activeBet, payout, `সব ৮ লেন পার (${reachedMult}×)`, 'চিকেন রোড');
      } else {
        setPhase('PLAYING');
        soundFx.playTick(560 + nextLane * 55);
        setStatusMessage(
          `নিরাপদে লেন ${nextLane + 1} পার (${reachedMult}×)! এখন বের হলে পাবেন ${formatChips(
            Math.round(activeBet * reachedMult)
          )} কয়েন`
        );
      }
    }, 220);
  };

  const handleCashOut = () => {
    if (phase !== 'PLAYING' || currentLane < 0) return;
    const payout = Math.round(activeBet * currentMult);
    setPhase('CASHED');
    soundFx.playWin();
    setStatusMessage(
      `সময়মতো বের হয়েছেন (${currentMult}×)! পেলেন ${formatChips(payout)} কয়েন`
    );
    onPayout(activeBet, payout, `লেন ${currentLane + 1} ক্যাশ আউট (${currentMult}×)`, 'চিকেন রোড');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Bird className="w-7 h-7 text-amber-400" />
            <span>চিকেন রোড (Chicken Road)</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            রাস্তার লেনে হঠাৎ গাড়ি ছুটে আসে · পাশে থাকা প্যানেলেই বেট ও বের হলে কতো কয়েন পাবেন তা দেখুন
          </p>
        </div>

        <div className="flex items-center gap-2">
          {(['easy', 'hard'] as const).map((m) => (
            <button
              key={m}
              type="button"
              disabled={isRoundActive}
              onClick={() => setMode(m)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer disabled:opacity-45 ${
                mode === m
                  ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {m === 'easy' ? 'সহজ (২৮% ঝুঁকি · ১৩×)' : 'হার্ড (৪২% ঝুঁকি · ৭২×)'}
            </button>
          ))}
        </div>
      </div>

      {/* Side-by-side Game Track + Close Bet & Payout Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Live Highway Canvas + Attached Action Dock + Per-Lane Coin Payout Strip */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden flex flex-col justify-between">
          <div>
            <div className="relative bg-[#0A111A]">
              <canvas
                ref={canvasRef}
                width={760}
                height={270}
                className="w-full h-auto block"
              />
            </div>

            {/* Attached Action & Quick Bet Bar Directly Under Road Monitor */}
            <div className="bg-[#0B1218] border-y border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-400 mr-1">বাজি:</span>
                {BET_OPTIONS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={isRoundActive || amt > balance}
                    onClick={() => {
                      soundFx.playChip();
                      setBet(amt);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer disabled:opacity-40 ${
                      bet === amt
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-slate-900 border-slate-700 text-slate-200'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
              </div>

              {isRoundActive ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={phase === 'STEPPING'}
                    onClick={handleStepForward}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
                  >
                    {phase === 'STEPPING'
                      ? 'মুরগি হাঁটছে...'
                      : `সামনে এগোন (লেন ${currentLane + 2})`}
                  </button>
                  <button
                    type="button"
                    disabled={phase === 'STEPPING' || currentLane < 0}
                    onClick={handleCashOut}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {currentLane >= 0
                      ? `বের হন (+${formatChips(currentCashoutPayout)})`
                      : 'ক্যাশ আউট'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={startRun}
                  disabled={bet > balance || balance <= 0}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
                >
                  রাস্তা পার শুরু করুন ({bet})
                </button>
              )}
            </div>
          </div>

          <div className="p-4 space-y-3">
            {/* Per-lane Payout Table (Shows exact coins per lane) */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {mults.map((m, idx) => {
                const passed = idx < currentLane || (idx === currentLane && phase !== 'CRASHED');
                const isCrashedHere = idx === currentLane && phase === 'CRASHED';
                const isRevealedTrap =
                  (phase === 'CRASHED' || phase === 'CASHED') && trapLanes[idx];
                const laneCoins = Math.round(stakeForPreview * m);

                return (
                  <div
                    key={idx}
                    className={`rounded-lg border px-2 py-2 flex flex-col items-center justify-center gap-0.5 text-center font-mono ${
                      isCrashedHere
                        ? 'bg-rose-950/70 border-rose-500 text-rose-200'
                        : passed
                          ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-300'
                          : idx === currentLane + 1 && phase === 'PLAYING'
                            ? 'bg-amber-500/15 border-amber-400 text-amber-300'
                            : 'bg-[#0B1218] border-slate-800 text-slate-300'
                    }`}
                  >
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <span>লেন {idx + 1}</span>
                      {(isCrashedHere || isRevealedTrap) && (
                        <Car className="w-3 h-3 text-rose-400" />
                      )}
                    </span>
                    <span className="text-xs font-bold">{m}×</span>
                    <span className="text-[11px] font-semibold text-amber-300 tabular-nums">
                      {formatChips(laneCoins)}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="text-center py-2 px-4 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200 flex items-center justify-center gap-2">
              {phase === 'CRASHED' ? (
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>{statusMessage}</span>
            </div>
          </div>
        </div>

        {/* Right: Adjacent Bet + Live Cash Out Payout Breakdown */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#111923] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-semibold text-white">বাজি ও ক্যাশ আউট হিসাব</h2>
              <span className="text-xs font-mono text-slate-400">
                বাজি: <strong className="text-amber-300">{formatChips(stakeForPreview)}</strong>
              </span>
            </div>

            {/* Live "বের করলে কতো পাবেন" Preview Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-3">
                <p className="text-[11px] text-slate-400">এখন বের করলে পাবেন</p>
                <p className="mt-1 text-lg font-mono font-extrabold tabular-nums text-emerald-400">
                  {currentLane >= 0 ? `${formatChips(currentCashoutPayout)} কয়েন` : '—'}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-emerald-300/80">
                  {currentLane >= 0
                    ? `নিট লাভ: +${formatChips(Math.max(0, currentNetProfit))}`
                    : 'কমপক্ষে লেন ১ পার হোন'}
                </p>
              </div>

              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3">
                <p className="text-[11px] text-slate-400">
                  পরের লেন ({nextLaneIdx + 1}) জিতলে
                </p>
                <p className="mt-1 text-lg font-mono font-extrabold tabular-nums text-amber-300">
                  {formatChips(nextStepPayout)} কয়েন
                </p>
                <p className="text-[11px] font-mono tabular-nums text-amber-200/80">
                  গুণিতক: {nextStepMult}×
                </p>
              </div>
            </div>

            {/* Fine-tune Bet Controls */}
            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <span>দ্রুত +১০ / -১০ বাজি:</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isRoundActive || bet <= 10}
                  onClick={() => {
                    soundFx.playChip();
                    setBet((prev) => Math.max(10, prev - 10));
                  }}
                  className="px-2.5 py-1 rounded border border-slate-700 bg-[#0B1218] text-slate-200 font-mono cursor-pointer disabled:opacity-40"
                >
                  -১০
                </button>
                <button
                  type="button"
                  disabled={isRoundActive || bet + 10 > balance}
                  onClick={() => {
                    soundFx.playChip();
                    setBet((prev) => Math.min(balance, prev + 10));
                  }}
                  className="px-2.5 py-1 rounded border border-slate-700 bg-[#0B1218] text-slate-200 font-mono cursor-pointer disabled:opacity-40"
                >
                  +১০
                </button>
              </div>
            </div>
          </div>

          {/* Live Return Summary Table */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1218] p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-slate-400">
              <span>সর্বোচ্চ লেন ৮ জিতলে:</span>
              <span className="font-mono font-bold text-amber-300">
                {formatChips(Math.round(stakeForPreview * mults[mults.length - 1]))} কয়েন
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>লেন ঝুঁকি:</span>
              <span className="font-mono text-rose-300">
                {mode === 'easy' ? '২৮% (হঠাৎ গাড়ি)' : '৪২% (উচ্চ ঝুঁকি)'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
