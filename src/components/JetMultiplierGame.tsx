import {Rocket} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface JetMultiplierGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];

const ALTITUDE_ZONES = [
  {min: 1.0, label: 'টেক-অফ'},
  {min: 2.0, label: 'স্ট্র্যাটোস্ফিয়ার'},
  {min: 5.0, label: 'মেসোস্ফিয়ার'},
  {min: 10.0, label: 'মহাকাশ কক্ষপথ'},
];

function sampleJetCrash(): number {
  const r = Math.random();
  if (r < 0.06) return 1.02;
  return Math.min(40, Math.max(1.08, Number((0.97 / (1 - r)).toFixed(2))));
}

export function JetMultiplierGame({balance, onPlaceBet, onPayout}: JetMultiplierGameProps) {
  const [bet, setBet] = useState<number>(50);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [halfCashed, setHalfCashed] = useState<boolean>(false);
  const [halfPayout, setHalfPayout] = useState<number>(0);
  const [cashedFullInfo, setCashedFullInfo] = useState<{mult: number; payout: number} | null>(null);
  const [phase, setPhase] = useState<'IDLE' | 'FLYING' | 'CRASHED'>('IDLE');
  const [multiplier, setMultiplier] = useState<number>(1.0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'সুপারসনিক জেট উড্ডয়ন করুন — ক্যাশ আউটের পরও জেট কতদূর ওঠে তা দেখুন!'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<'IDLE' | 'FLYING' | 'CRASHED'>('IDLE');
  const crashAtRef = useRef<number>(2.5);
  const activeBetRef = useRef<number>(0);
  const halfCashedRef = useRef<boolean>(false);
  const halfPayoutRef = useRef<number>(0);
  const cashedFullRef = useRef<{mult: number; payout: number} | null>(null);
  const multRef = useRef<number>(1.0);

  const drawJetCanvas = (curMult: number, crashed: boolean, elapsed: number) => {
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

    // Space-to-sky dynamic atmosphere color based on multiplier
    const altRatio = Math.min(1, Math.log(curMult) / Math.log(15));
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, altRatio > 0.5 ? '#050714' : '#091428');
    grad.addColorStop(1, altRatio > 0.5 ? '#171236' : '#112947');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Speed streaks
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const lx = ((i * 89 - elapsed * (180 + curMult * 20)) % w + w) % w;
      const ly = (i * 37) % h;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 24, ly + 8);
      ctx.stroke();
    }

    const jx = 90 + altRatio * (w - 200);
    const jy = h - 48 - altRatio * (h - 105);

    // Sonic shockwave ring when >= 3x
    if (!crashed && curMult >= 2) {
      ctx.beginPath();
      ctx.arc(jx + 10, jy - 4, 28, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Jet vector sprite
    ctx.save();
    ctx.translate(jx, jy);
    ctx.rotate(crashed ? 0.55 : -0.32);

    if (!crashed) {
      const plume = 22 + Math.random() * 14;
      const pGrad = ctx.createLinearGradient(-16, 0, -16 - plume, 0);
      pGrad.addColorStop(0, '#E0F2FE');
      pGrad.addColorStop(0.45, '#38BDF8');
      pGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.beginPath();
      ctx.moveTo(-14, -5);
      ctx.lineTo(-16 - plume, 0);
      ctx.lineTo(-14, 5);
      ctx.closePath();
      ctx.fillStyle = pGrad;
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(-16, -9);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-16, 9);
    ctx.closePath();
    ctx.fillStyle = crashed ? '#FB7185' : '#38BDF8';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-8, 15);
    ctx.lineTo(-13, 12);
    ctx.lineTo(-3, 0);
    ctx.closePath();
    ctx.fillStyle = crashed ? '#BE123C' : '#0284C7';
    ctx.fill();

    ctx.restore();
  };

  useEffect(() => {
    drawJetCanvas(1.0, false, 0);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const currentZone =
    [...ALTITUDE_ZONES].reverse().find((z) => multiplier >= z.min)?.label ?? 'টেক-অফ';

  const handleLaunch = () => {
    const canLaunch = phase !== 'FLYING' || cashedFullInfo !== null;
    if (!canLaunch || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const targetCrash = sampleJetCrash();
    crashAtRef.current = targetCrash;
    activeBetRef.current = bet;
    halfCashedRef.current = false;
    halfPayoutRef.current = 0;
    cashedFullRef.current = null;
    multRef.current = 1.0;

    setActiveBet(bet);
    setHalfCashed(false);
    setHalfPayout(0);
    setCashedFullInfo(null);
    phaseRef.current = 'FLYING';
    setPhase('FLYING');
    setMultiplier(1.0);
    setStatusMessage('জেট সুপারসনিক গতিতে উঠছে — ৫০% বা পূর্ণ ক্যাশ আউট করুন!');
    soundFx.playChip();

    const startTime = performance.now();

    const step = (now: number) => {
      if (phaseRef.current !== 'FLYING') return;
      const elapsedSec = (now - startTime) / 1000;
      const curMult = Math.max(1.0, Number(Math.pow(Math.E, 0.24 * elapsedSec).toFixed(2)));
      multRef.current = curMult;

      if (curMult >= targetCrash) {
        phaseRef.current = 'CRASHED';
        rafRef.current = null;
        setPhase('CRASHED');
        setMultiplier(targetCrash);
        drawJetCanvas(targetCrash, true, elapsedSec);

        if (cashedFullRef.current) {
          setStatusMessage(
            `জেট শেষ পর্যন্ত ${targetCrash.toFixed(2)}× এ পৌঁছেছে (আপনার ক্যাশ আউট ${cashedFullRef.current.mult.toFixed(2)}× = +${formatChips(cashedFullRef.current.payout)} কয়েন)`
          );
        } else {
          const totalReturn = halfPayoutRef.current;
          if (totalReturn > 0) {
            soundFx.playWin();
            setStatusMessage(
              `জেট ${targetCrash.toFixed(2)}× এ বিস্ফোরিত হলেও আগে ৫০% ক্যাশ আউটে পেয়েছেন ${formatChips(totalReturn)} কয়েন!`
            );
          } else {
            soundFx.playLose();
            setStatusMessage(`জেট ${targetCrash.toFixed(2)}× এ ক্র্যাশ করেছে!`);
          }

          onPayout(
            activeBetRef.current,
            totalReturn,
            totalReturn > 0
              ? `৫০% ক্যাশ আউট + ${targetCrash.toFixed(2)}× ক্র্যাশ`
              : `${targetCrash.toFixed(2)}× এ জেট ক্র্যাশ`,
            'জেট রকেট টার্বো'
          );
        }
        return;
      }

      setMultiplier(curMult);
      drawJetCanvas(curMult, false, elapsedSec);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  const handleHalfCashOut = () => {
    if (phaseRef.current !== 'FLYING' || halfCashedRef.current || cashedFullRef.current) return;
    const halfStake = Math.floor(activeBetRef.current / 2);
    const curM = multRef.current;
    const win = Math.round(halfStake * curM);
    halfCashedRef.current = true;
    halfPayoutRef.current = win;
    setHalfCashed(true);
    setHalfPayout(win);
    soundFx.playChip();
    setStatusMessage(
      `৫০% নিরাপদ ক্যাশ আউট (${curM.toFixed(2)}× = +${formatChips(win)})! বাকি ৫০% উড়ছে...`
    );
  };

  const handleFullCashOut = () => {
    if (phaseRef.current !== 'FLYING' || cashedFullRef.current !== null) return;

    const curM = multRef.current;
    const remaining = halfCashedRef.current
      ? activeBetRef.current - Math.floor(activeBetRef.current / 2)
      : activeBetRef.current;
    const secondWin = Math.round(remaining * curM);
    const totalPayout = halfPayoutRef.current + secondWin;

    const info = {mult: curM, payout: totalPayout};
    cashedFullRef.current = info;
    setCashedFullInfo(info);

    soundFx.playWin();
    setStatusMessage(
      `সফল ক্যাশ আউট ${curM.toFixed(2)}× (+${formatChips(totalPayout)} কয়েন)! জেট কতদূর ওঠে দেখুন...`
    );
    onPayout(
      activeBetRef.current,
      totalPayout,
      `জেট ক্যাশ আউট ${curM.toFixed(2)}×`,
      'জেট রকেট টার্বো'
    );
  };

  const remainingStake = halfCashed
    ? activeBet - Math.floor(activeBet / 2)
    : activeBet;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">জেট রকেট টার্বো</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            উচ্চ-গতির জেট ফ্লাইট · মাঝপথে ৫০% নিরাপদ ক্যাশ আউট ও মহাকাশ জোন মাল্টিপ্লায়ার
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-slate-400">বর্তমান স্তর</p>
          <p className="text-base font-semibold text-sky-400">{currentZone}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0D1520] overflow-hidden">
        <div className="relative bg-[#091428]">
          <canvas ref={canvasRef} className="w-full h-[230px] sm:h-[265px] block" />
          <div className="absolute top-4 left-5 pointer-events-none">
            <span className="text-xs text-sky-300 font-medium">{currentZone}</span>
            <p
              className={`text-4xl sm:text-5xl font-mono tabular-nums font-extrabold mt-0.5 ${
                phase === 'CRASHED'
                  ? 'text-rose-400'
                  : cashedFullInfo
                    ? 'text-emerald-400'
                    : 'text-sky-300'
              }`}
            >
              {multiplier.toFixed(2)}×
            </p>
            {cashedFullInfo && (
              <p className="text-xs font-mono text-emerald-300 mt-1">
                ক্যাশড {cashedFullInfo.mult.toFixed(2)}× (+{formatChips(cashedFullInfo.payout)} কয়েন)
              </p>
            )}
            {halfCashed && !cashedFullInfo && (
              <p className="text-xs font-mono text-emerald-300 mt-1">
                ৫০% সংরক্ষিত: +{formatChips(halfPayout)} কয়েন
              </p>
            )}
          </div>
          <div className="absolute bottom-2.5 inset-x-3 flex justify-center pointer-events-none">
            <span className="px-3 py-1 rounded-md bg-black/65 border border-slate-700/80 text-xs text-amber-200">
              {statusMessage}
            </span>
          </div>
        </div>

        {/* Attached Launch & Cashout Dock on Jet Monitor */}
        <div className="bg-[#0B1218] border-t border-slate-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={(phase === 'FLYING' && cashedFullInfo === null) || amt > balance}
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

          {phase === 'FLYING' && cashedFullInfo === null ? (
            <div className="flex flex-wrap items-center gap-2">
              {!halfCashed && (
                <button
                  type="button"
                  onClick={handleHalfCashOut}
                  className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  ৫০% নিন ({formatChips(Math.round(Math.floor(activeBet / 2) * multiplier))})
                </button>
              )}
              <button
                type="button"
                onClick={handleFullCashOut}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-colors cursor-pointer"
              >
                ক্যাশ আউট ({formatChips(Math.round(remainingStake * multiplier))})
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={bet > balance || balance <= 0}
              onClick={handleLaunch}
              className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <Rocket className="w-4 h-4" />
              <span>জেট উড়ান ({bet})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
