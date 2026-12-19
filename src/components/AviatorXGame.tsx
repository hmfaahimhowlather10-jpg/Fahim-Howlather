import {Plane} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface AviatorXGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

interface TicketState {
  enabled: boolean;
  bet: number;
  autoCash: number | null;
  cashedAt: number | null;
  payout: number;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const AUTO_OPTIONS: Array<{label: string; value: number | null}> = [
  {label: 'ম্যানুয়াল', value: null},
  {label: '১.৫×', value: 1.5},
  {label: '২×', value: 2},
  {label: '৩×', value: 3},
  {label: '৫×', value: 5},
];

function sampleCrash(): number {
  const r = Math.random();
  if (r < 0.07) return 1.0;
  return Math.min(35, Math.max(1.06, Number((0.96 / (1 - r)).toFixed(2))));
}

function drawJetPlane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  crashed: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Flame plume when flying
  if (!crashed) {
    const flameLen = 16 + Math.random() * 10;
    const flameGrad = ctx.createLinearGradient(-16, 0, -16 - flameLen, 0);
    flameGrad.addColorStop(0, '#FEF08A');
    flameGrad.addColorStop(0.5, '#F59E0B');
    flameGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(-16 - flameLen, 0);
    ctx.lineTo(-14, 4);
    ctx.closePath();
    ctx.fillStyle = flameGrad;
    ctx.fill();
  }

  // Fuselage
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.quadraticCurveTo(8, -7, -14, -5);
  ctx.lineTo(-18, -11);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-16, 4);
  ctx.lineTo(8, 5);
  ctx.closePath();
  ctx.fillStyle = crashed ? '#F43F5E' : '#FBBF24';
  ctx.fill();

  // Wing
  ctx.beginPath();
  ctx.moveTo(2, 1);
  ctx.lineTo(-10, 12);
  ctx.lineTo(-14, 10);
  ctx.lineTo(-5, 1);
  ctx.closePath();
  ctx.fillStyle = crashed ? '#BE123C' : '#D97706';
  ctx.fill();

  // Cockpit window
  ctx.beginPath();
  ctx.ellipse(9, -1.5, 4.5, 2.2, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#E0F2FE';
  ctx.fill();

  ctx.restore();
}

export function AviatorXGame({balance, onPlaceBet, onPayout}: AviatorXGameProps) {
  const [phase, setPhase] = useState<'IDLE' | 'FLYING' | 'ENDED'>('IDLE');
  const [ticketsSettled, setTicketsSettled] = useState<boolean>(false);
  const [multiplier, setMultiplier] = useState<number>(1.0);
  const [history, setHistory] = useState<number[]>([3.12, 1.44, 8.6, 1.92, 2.75]);
  const [statusMessage, setStatusMessage] = useState<string>(
    '১টি বা ২টি টিকিট নিয়ে প্লেন উড়ান — ক্যাশ আউটের পরও বিমান কতদূর যায় দেখতে পাবেন!'
  );

  const [t1, setT1] = useState<TicketState>({
    enabled: true,
    bet: 25,
    autoCash: 2,
    cashedAt: null,
    payout: 0,
  });

  const [t2, setT2] = useState<TicketState>({
    enabled: true,
    bet: 25,
    autoCash: null,
    cashedAt: null,
    payout: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<'IDLE' | 'FLYING' | 'ENDED'>('IDLE');
  const settledRef = useRef<boolean>(false);
  const t1Ref = useRef<TicketState>(t1);
  const t2Ref = useRef<TicketState>(t2);
  const crashAtRef = useRef<number>(2.0);
  const multRef = useRef<number>(1.0);

  const drawSky = (curMult: number, crashed: boolean, tickSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 680;
    const h = 270;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Night sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#070E1A');
    skyGrad.addColorStop(1, '#101D30');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Moving stars / clouds
    ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 97 - tickSec * 45) % w + w) % w;
      const sy = (i * 43) % (h - 45);
      ctx.fillRect(sx, sy, 2, 2);
    }

    // Runway line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(20, h - 28);
    ctx.lineTo(w - 20, h - 28);
    ctx.stroke();
    ctx.setLineDash([]);

    const progress = Math.min(1, Math.log(curMult) / Math.log(14));
    const endX = 48 + progress * (w - 115);
    const endY = h - 34 - progress * (h - 88);

    // Trail glow
    ctx.beginPath();
    ctx.moveTo(48, h - 34);
    ctx.quadraticCurveTo(48 + (endX - 48) * 0.52, h - 34, endX, endY);
    ctx.lineTo(endX, h - 28);
    ctx.lineTo(48, h - 28);
    ctx.closePath();
    const trailGrad = ctx.createLinearGradient(0, endY, 0, h - 28);
    trailGrad.addColorStop(0, crashed ? 'rgba(244, 63, 94, 0.34)' : 'rgba(245, 158, 11, 0.28)');
    trailGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = trailGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(48, h - 34);
    ctx.quadraticCurveTo(48 + (endX - 48) * 0.52, h - 34, endX, endY);
    ctx.strokeStyle = crashed ? '#F43F5E' : '#FBBF24';
    ctx.lineWidth = 3;
    ctx.stroke();

    const climbAngle = crashed ? 0.48 : -0.22 - progress * 0.14;
    drawJetPlane(ctx, endX, endY, climbAngle, crashed);
  };

  useEffect(() => {
    drawSky(1.0, false, 0);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const totalPendingBet = (t1.enabled ? t1.bet : 0) + (t2.enabled ? t2.bet : 0);

  const settleFlightIfDone = (
    nextT1: TicketState,
    nextT2: TicketState,
    endedByCrash: boolean,
    crashVal: number
  ) => {
    const t1Done = !nextT1.enabled || nextT1.cashedAt !== null;
    const t2Done = !nextT2.enabled || nextT2.cashedAt !== null;

    if (!endedByCrash && (!t1Done || !t2Done)) return;

    const totalStake =
      (nextT1.enabled ? nextT1.bet : 0) + (nextT2.enabled ? nextT2.bet : 0);
    const totalReturn = nextT1.payout + nextT2.payout;

    if (!settledRef.current) {
      settledRef.current = true;
      setTicketsSettled(true);

      const parts: string[] = [];
      if (nextT1.enabled) {
        parts.push(nextT1.cashedAt ? `টিকিট১ ${nextT1.cashedAt.toFixed(2)}×` : 'টিকিট১ ক্র্যাশ');
      }
      if (nextT2.enabled) {
        parts.push(nextT2.cashedAt ? `টিকিট২ ${nextT2.cashedAt.toFixed(2)}×` : 'টিকিট২ ক্র্যাশ');
      }

      if (totalReturn > 0) {
        soundFx.playWin();
      } else {
        soundFx.playLose();
      }

      onPayout(totalStake, totalReturn, parts.join(' · '), 'অ্যাভিয়েটর ডুয়াল');
    }

    if (!endedByCrash) {
      setStatusMessage(
        `সব টিকিট ক্যাশড (+${formatChips(totalReturn)} কয়েন)! বিমান কতদূর যায় দেখুন...`
      );
      return;
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    phaseRef.current = 'ENDED';
    setPhase('ENDED');
    setHistory((prev) => [crashVal, ...prev].slice(0, 10));

    if (totalReturn > 0) {
      setStatusMessage(
        `বিমান ${crashVal.toFixed(2)}× পর্যন্ত উড়েছে! আপনার মোট সংগ্রহ ${formatChips(totalReturn)} কয়েন`
      );
    } else {
      setStatusMessage(`প্লেন ${crashVal.toFixed(2)}× এ চলে গেছে — আবার চেষ্টা করুন`);
    }
  };

  const handleCashTicket = (slot: 1 | 2, atMult?: number) => {
    if (phaseRef.current !== 'FLYING') return;
    const currentM = atMult ?? multRef.current;

    if (slot === 1 && t1Ref.current.enabled && t1Ref.current.cashedAt === null) {
      const win = Math.round(t1Ref.current.bet * currentM);
      const updated = {...t1Ref.current, cashedAt: currentM, payout: win};
      t1Ref.current = updated;
      setT1(updated);
      soundFx.playChip();
      settleFlightIfDone(updated, t2Ref.current, false, crashAtRef.current);
    } else if (slot === 2 && t2Ref.current.enabled && t2Ref.current.cashedAt === null) {
      const win = Math.round(t2Ref.current.bet * currentM);
      const updated = {...t2Ref.current, cashedAt: currentM, payout: win};
      t2Ref.current = updated;
      setT2(updated);
      soundFx.playChip();
      settleFlightIfDone(t1Ref.current, updated, false, crashAtRef.current);
    }
  };

  const handleTakeOff = () => {
    const canLaunchNow = phase !== 'FLYING' || ticketsSettled;
    if (!canLaunchNow) return;
    if (totalPendingBet <= 0 || totalPendingBet > balance) return;
    if (!onPlaceBet(totalPendingBet)) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const reset1: TicketState = {...t1, cashedAt: null, payout: 0};
    const reset2: TicketState = {...t2, cashedAt: null, payout: 0};
    t1Ref.current = reset1;
    t2Ref.current = reset2;
    setT1(reset1);
    setT2(reset2);

    const targetCrash = sampleCrash();
    crashAtRef.current = targetCrash;
    multRef.current = 1.0;
    settledRef.current = false;
    setTicketsSettled(false);
    phaseRef.current = 'FLYING';
    setPhase('FLYING');
    setMultiplier(1.0);
    setStatusMessage('প্লেন টেক-অফ করেছে! সুবিধামতো টিকিট ১ ও ২ ক্যাশ আউট করুন');
    soundFx.playChip();

    const startTime = performance.now();

    const step = (now: number) => {
      if (phaseRef.current !== 'FLYING') return;
      const elapsedSec = (now - startTime) / 1000;
      const curMult = Math.max(1.0, Number(Math.pow(Math.E, 0.21 * elapsedSec).toFixed(2)));
      multRef.current = curMult;

      // Auto cash-outs before crash check
      if (
        !settledRef.current &&
        t1Ref.current.enabled &&
        t1Ref.current.cashedAt === null &&
        t1Ref.current.autoCash !== null &&
        curMult >= t1Ref.current.autoCash &&
        t1Ref.current.autoCash < targetCrash
      ) {
        const autoM = t1Ref.current.autoCash;
        const win = Math.round(t1Ref.current.bet * autoM);
        t1Ref.current = {...t1Ref.current, cashedAt: autoM, payout: win};
        setT1(t1Ref.current);
        soundFx.playChip();
        settleFlightIfDone(t1Ref.current, t2Ref.current, false, targetCrash);
      }

      if (
        !settledRef.current &&
        t2Ref.current.enabled &&
        t2Ref.current.cashedAt === null &&
        t2Ref.current.autoCash !== null &&
        curMult >= t2Ref.current.autoCash &&
        t2Ref.current.autoCash < targetCrash
      ) {
        const autoM = t2Ref.current.autoCash;
        const win = Math.round(t2Ref.current.bet * autoM);
        t2Ref.current = {...t2Ref.current, cashedAt: autoM, payout: win};
        setT2(t2Ref.current);
        soundFx.playChip();
        settleFlightIfDone(t1Ref.current, t2Ref.current, false, targetCrash);
      }

      if (curMult >= targetCrash) {
        setMultiplier(targetCrash);
        drawSky(targetCrash, true, elapsedSec);
        settleFlightIfDone(t1Ref.current, t2Ref.current, true, targetCrash);
        return;
      }

      setMultiplier(curMult);
      drawSky(curMult, false, elapsedSec);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const renderTicketCard = (
    slot: 1 | 2,
    ticket: TicketState,
    setTicket: (updater: (prev: TicketState) => TicketState) => void
  ) => {
    const isFlying = phase === 'FLYING';

    return (
      <div className="rounded-xl border border-slate-800 bg-[#0B1218] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm font-semibold text-white">
            টিকিট {slot === 1 ? '১' : '২'} সেটিংস ({ticket.bet} কয়েন)
          </span>
          <button
            type="button"
            disabled={isFlying}
            onClick={() => setTicket((prev) => ({...prev, enabled: !prev.enabled}))}
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-medium cursor-pointer disabled:opacity-50 ${
              ticket.enabled
                ? 'bg-emerald-600/25 border border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800 text-slate-400 border border-slate-700'
            }`}
          >
            {ticket.enabled ? 'সক্রিয়' : 'বন্ধ'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400 mr-0.5">বাজি:</span>
          {BET_OPTIONS.map((amt) => (
            <button
              key={amt}
              type="button"
              disabled={isFlying || !ticket.enabled}
              onClick={() => setTicket((prev) => ({...prev, bet: amt}))}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border cursor-pointer disabled:opacity-40 ${
                ticket.bet === amt
                  ? 'bg-amber-500 border-amber-400 text-slate-950'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {amt}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400 mr-0.5">অটো:</span>
          {AUTO_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              disabled={isFlying || !ticket.enabled}
              onClick={() => setTicket((prev) => ({...prev, autoCash: opt.value}))}
              className={`px-2 py-1 rounded-md text-[11px] font-mono border cursor-pointer disabled:opacity-40 ${
                ticket.autoCash === opt.value
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-semibold'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderQuickCashButton = (slot: 1 | 2, ticket: TicketState) => {
    const isFlying = phase === 'FLYING';
    const canCash = isFlying && ticket.enabled && ticket.cashedAt === null;

    return (
      <button
        type="button"
        disabled={!canCash}
        onClick={() => handleCashTicket(slot)}
        className={`w-full py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:cursor-not-allowed flex flex-col items-center justify-center leading-tight gap-0.5 ${
          ticket.cashedAt !== null
            ? 'bg-emerald-950/75 border border-emerald-500/50 text-emerald-300'
            : canCash
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm'
              : 'bg-slate-900 text-slate-500 border border-slate-800'
        }`}
      >
        <span className="text-[11px] opacity-90">
          টিকিট {slot === 1 ? '১' : '২'} {ticket.autoCash ? `(অটো ${ticket.autoCash}×)` : ''}
        </span>
        <span className="font-mono tabular-nums">
          {ticket.cashedAt !== null
            ? `ক্যাশড ${ticket.cashedAt.toFixed(2)}× (+${formatChips(ticket.payout)})`
            : canCash
              ? `ক্যাশ আউট · ${formatChips(Math.round(ticket.bet * multiplier))}`
              : ticket.enabled
                ? `বাজি ${ticket.bet} কয়েন`
                : 'বন্ধ আছে'}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">অ্যাভিয়েটর ডুয়াল</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            দুই টিকিটে বিমান উড্ডয়ন · মনিটরের সাথেই ডুয়াল ক্যাশ আউট বাটন
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
          <span className="text-slate-400">শেষ ফ্লাইট:</span>
          {history.slice(0, 6).map((val, idx) => (
            <span
              key={idx}
              className={val >= 2 ? 'text-emerald-400 font-bold' : 'text-rose-400'}
            >
              {val.toFixed(2)}×
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0D1520] overflow-hidden">
        {/* Flight Monitor */}
        <div className="relative bg-[#070E1A]">
          <canvas ref={canvasRef} className="w-full h-[215px] sm:h-[245px] block" />
          <div className="absolute top-3.5 left-4 pointer-events-none">
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Plane className="w-3.5 h-3.5 text-amber-400" />
              <span>লাইভ আল্টিটিউড মাল্টিপ্লায়ার</span>
            </p>
            <p
              className={`text-4xl sm:text-5xl font-mono tabular-nums font-extrabold mt-0.5 ${
                phase === 'ENDED' && t1.payout + t2.payout === 0
                  ? 'text-rose-400'
                  : 'text-amber-300'
              }`}
            >
              {multiplier.toFixed(2)}×
            </p>
          </div>
          <div className="absolute bottom-2 inset-x-3 flex justify-center pointer-events-none">
            <span className="px-3 py-1 rounded-md bg-black/65 border border-slate-700/80 text-[11px] sm:text-xs text-amber-200 text-center">
              {statusMessage}
            </span>
          </div>
        </div>

        {/* Dual Cash Out Buttons + Takeoff Dock Directly Attached to Monitor */}
        <div className="bg-[#0B1218] border-t border-slate-800 p-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            {renderQuickCashButton(1, t1)}
            {renderQuickCashButton(2, t2)}
          </div>

          <button
            type="button"
            disabled={(phase === 'FLYING' && !ticketsSettled) || totalPendingBet <= 0 || totalPendingBet > balance}
            onClick={handleTakeOff}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Plane className="w-4 h-4" />
            <span>
              {phase === 'FLYING' && !ticketsSettled
                ? 'বিমান আকাশে উড়ছে — উপরের বাটনে ক্যাশ আউট করুন'
                : `টেক-অফ শুরু করুন (মোট ${totalPendingBet} কয়েন)`}
            </span>
          </button>
        </div>

        {/* Compact Ticket Bet & Auto Settings Right Below */}
        <div className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3 border-t border-slate-800/80">
          {renderTicketCard(1, t1, setT1)}
          {renderTicketCard(2, t2, setT2)}
        </div>
      </div>
    </div>
  );
}
