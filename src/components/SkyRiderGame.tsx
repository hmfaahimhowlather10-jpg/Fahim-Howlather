import {ArrowDown, ArrowUp, Plane} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface SkyRiderGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

interface SkyItem {
  id: number;
  x: number;
  y: number;
  kind: 'coin' | 'ring' | 'storm';
  radius: number;
  collected?: boolean;
}

const BET_OPTIONS = [10, 25, 50, 100, 250];
const W = 680;
const H = 300;
const PLANE_X = 110;

export function SkyRiderGame({balance, onPlaceBet, onPayout}: SkyRiderGameProps) {
  const [bet, setBet] = useState<number>(25);
  const [activeBet, setActiveBet] = useState<number>(0);
  const [phase, setPhase] = useState<'IDLE' | 'FLYING' | 'CRASHED' | 'LANDED'>('IDLE');
  const [multiplier, setMultiplier] = useState<number>(1.0);
  const [coinsPicked, setCoinsPicked] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>(
    'উপরে/নিচে চালিয়ে কয়েন ও বুস্ট রিং ধরুন — বজ্রমেঘ এড়িয়ে নিরাপদে অবতরণ করুন!'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<'IDLE' | 'FLYING' | 'CRASHED' | 'LANDED'>('IDLE');
  const planeYRef = useRef<number>(H / 2);
  const planeVyRef = useRef<number>(0);
  const thrustRef = useRef<number>(0); // -1 up, +1 down, 0 neutral
  const multRef = useRef<number>(1.0);
  const coinsRef = useRef<number>(0);
  const activeBetRef = useRef<number>(0);
  const itemsRef = useRef<SkyItem[]>([]);
  const nextIdRef = useRef<number>(1);
  const spawnTimerRef = useRef<number>(0);

  const drawScene = (py: number, crashed: boolean, elapsed: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Sky backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#09152B');
    grad.addColorStop(1, '#122846');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Distant scrolling horizon hills
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) {
      const hill = Math.sin((x + elapsed * 70) * 0.015) * 14 + H - 26;
      ctx.lineTo(x, hill);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Draw sky collectibles and hazards
    for (const item of itemsRef.current) {
      if (item.collected) continue;
      if (item.kind === 'coin') {
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#FBBF24';
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#78350F';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', item.x, item.y + 0.5);
      } else if (item.kind === 'ring') {
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.fillStyle = '#A7F3D0';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×1.5', item.x, item.y);
      } else {
        // Storm hazard cloud
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#EF4444';
        ctx.fill();
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚡', item.x, item.y + 1);
      }
    }

    // Draw pilot plane
    ctx.save();
    ctx.translate(PLANE_X, py);
    const tilt = crashed ? 0.5 : Math.max(-0.35, Math.min(0.35, planeVyRef.current * 0.002));
    ctx.rotate(tilt);

    if (!crashed) {
      ctx.beginPath();
      ctx.moveTo(-18, -3);
      ctx.lineTo(-32 - Math.random() * 8, 0);
      ctx.lineTo(-18, 3);
      ctx.closePath();
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
    }

    // Body
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-16, -9);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-16, 9);
    ctx.closePath();
    ctx.fillStyle = crashed ? '#F43F5E' : '#F8FAFC';
    ctx.fill();

    // Accent stripe
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-10, 4);
    ctx.closePath();
    ctx.fillStyle = crashed ? '#9F1239' : '#F59E0B';
    ctx.fill();

    ctx.restore();
  };

  useEffect(() => {
    drawScene(H / 2, false, 0);

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'FLYING') return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        thrustRef.current = -1;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        thrustRef.current = 1;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowUp' ||
        e.key === 'w' ||
        e.key === 'W' ||
        e.key === ' ' ||
        e.key === 'ArrowDown' ||
        e.key === 's' ||
        e.key === 'S'
      ) {
        thrustRef.current = 0;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const startFlight = () => {
    if (phase === 'FLYING' || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    activeBetRef.current = bet;
    setActiveBet(bet);
    planeYRef.current = H / 2;
    planeVyRef.current = 0;
    thrustRef.current = 0;
    multRef.current = 1.0;
    coinsRef.current = 0;
    itemsRef.current = [];
    spawnTimerRef.current = 0;

    phaseRef.current = 'FLYING';
    setPhase('FLYING');
    setMultiplier(1.0);
    setCoinsPicked(0);
    setStatusMessage('প্লেন আকাশে! উপরে/নিচে চালিয়ে কয়েন ধরুন, ⚡ এড়িয়ে চলুন');
    soundFx.playChip();

    let lastNow = performance.now();
    const startTime = lastNow;

    const tick = (now: number) => {
      if (phaseRef.current !== 'FLYING') return;

      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const elapsed = (now - startTime) / 1000;

      // Steering + gentle gravity/return damping
      if (thrustRef.current !== 0) {
        planeVyRef.current += thrustRef.current * 640 * dt;
      } else {
        planeVyRef.current *= 0.92;
      }
      planeVyRef.current = Math.max(-240, Math.min(240, planeVyRef.current));
      planeYRef.current = Math.max(26, Math.min(H - 36, planeYRef.current + planeVyRef.current * dt));

      // Passive distance multiplier growth
      multRef.current = Number((multRef.current + 0.08 * dt).toFixed(2));

      // Spawn sky items
      spawnTimerRef.current += dt;
      if (spawnTimerRef.current >= 0.55) {
        spawnTimerRef.current = 0;
        const r = Math.random();
        const kind: SkyItem['kind'] = r < 0.44 ? 'coin' : r < 0.58 ? 'ring' : 'storm';
        itemsRef.current.push({
          id: nextIdRef.current++,
          x: W + 24,
          y: 34 + Math.random() * (H - 76),
          kind,
          radius: kind === 'ring' ? 16 : kind === 'storm' ? 15 : 12,
        });
      }

      const speed = 220 + Math.min(180, elapsed * 12);
      for (const item of itemsRef.current) {
        item.x -= speed * dt;
        if (!item.collected) {
          const dx = item.x - PLANE_X;
          const dy = item.y - planeYRef.current;
          const dist = Math.hypot(dx, dy);
          if (dist < item.radius + 14) {
            item.collected = true;
            if (item.kind === 'coin') {
              coinsRef.current += 1;
              multRef.current = Number((multRef.current + 0.25).toFixed(2));
              setCoinsPicked(coinsRef.current);
              soundFx.playChip();
            } else if (item.kind === 'ring') {
              coinsRef.current += 2;
              multRef.current = Number(Math.min(30, multRef.current * 1.25).toFixed(2));
              setCoinsPicked(coinsRef.current);
              soundFx.playWin();
            } else {
              // Hit storm!
              phaseRef.current = 'CRASHED';
              setPhase('CRASHED');
              drawScene(planeYRef.current, true, elapsed);
              soundFx.playLose();
              setStatusMessage(
                `বজ্রমেঘে ধাক্কা লেগেছে (${multRef.current.toFixed(2)}× এ ধ্বংস)!`
              );
              onPayout(
                activeBetRef.current,
                0,
                `বজ্রমেঘে ক্র্যাশ (${coinsRef.current} কয়েন ধরা হয়েছিল)`,
                'স্কাই রাইডার'
              );
              return;
            }
          }
        }
      }

      itemsRef.current = itemsRef.current.filter((it) => it.x > -40 && !it.collected);
      setMultiplier(multRef.current);
      drawScene(planeYRef.current, false, elapsed);

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleLandSafely = () => {
    if (phaseRef.current !== 'FLYING') return;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    phaseRef.current = 'LANDED';
    setPhase('LANDED');
    const payout = Math.round(activeBetRef.current * multRef.current);
    soundFx.playWin();
    setStatusMessage(
      `নিরাপদ অবতরণ! ${coinsRef.current}টি কয়েন/রিং সংগ্রহ করে জিতেছেন ${formatChips(payout)} কয়েন!`
    );
    onPayout(
      activeBetRef.current,
      payout,
      `নিরাপদ অবতরণ ${multRef.current.toFixed(2)}× (${coinsRef.current} সংগ্রহ)`,
      'স্কাই রাইডার'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">স্কাই রাইডার (Sky Rider)</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            নিজেই প্লেন চালান · কয়েন ও বুস্ট রিং ধরে মাল্টিপ্লায়ার বাড়ান, ⚡ মেঘ এড়িয়ে অবতরণ করুন
          </p>
        </div>

        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-xs text-slate-400">সংগৃহীত</p>
            <p className="text-xl font-mono tabular-nums font-bold text-emerald-400">
              {coinsPicked}টি
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">মাল্টিপ্লায়ার</p>
            <p className="text-xl font-mono tabular-nums font-bold text-amber-400">
              {multiplier.toFixed(2)}×
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0D1520] p-6 space-y-5">
        <div className="relative rounded-xl border border-slate-800 overflow-hidden bg-[#09152B]">
          <canvas ref={canvasRef} className="w-full h-[260px] sm:h-[300px] block" />
          <div className="absolute top-3 right-4 text-right pointer-events-none">
            <span className="text-xs text-slate-300">সম্ভাব্য পুরস্কার:</span>{' '}
            <span className="text-sm font-mono tabular-nums font-bold text-amber-300">
              {formatChips(Math.round((phase === 'FLYING' ? activeBet : bet) * multiplier))} কয়েন
            </span>
          </div>
        </div>

        {/* Pilot Controls (Mouse / Touch Friendly + Keyboard Arrow Keys) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={phase !== 'FLYING'}
            onMouseDown={() => {
              thrustRef.current = -1;
            }}
            onMouseUp={() => {
              thrustRef.current = 0;
            }}
            onMouseLeave={() => {
              thrustRef.current = 0;
            }}
            onTouchStart={() => {
              thrustRef.current = -1;
            }}
            onTouchEnd={() => {
              thrustRef.current = 0;
            }}
            className="inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 active:bg-sky-500/40 border border-sky-500/40 text-sky-200 font-semibold text-sm disabled:opacity-40 cursor-pointer select-none"
          >
            <ArrowUp className="w-4 h-4" />
            <span>উপরে উঠুন (↑)</span>
          </button>

          <button
            type="button"
            disabled={phase !== 'FLYING'}
            onMouseDown={() => {
              thrustRef.current = 1;
            }}
            onMouseUp={() => {
              thrustRef.current = 0;
            }}
            onMouseLeave={() => {
              thrustRef.current = 0;
            }}
            onTouchStart={() => {
              thrustRef.current = 1;
            }}
            onTouchEnd={() => {
              thrustRef.current = 0;
            }}
            className="inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 active:bg-indigo-500/40 border border-indigo-500/40 text-indigo-200 font-semibold text-sm disabled:opacity-40 cursor-pointer select-none"
          >
            <ArrowDown className="w-4 h-4" />
            <span>নিচে নামুন (↓)</span>
          </button>

          <button
            type="button"
            disabled={phase !== 'FLYING'}
            onClick={handleLandSafely}
            className="col-span-2 sm:col-span-1 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            নিরাপদ অবতরণ ({formatChips(Math.round(activeBet * multiplier))})
          </button>
        </div>

        <div className="text-center py-2.5 px-4 rounded-lg bg-black/35 border border-slate-800">
          <p className="text-sm font-medium text-amber-200">{statusMessage}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={phase === 'FLYING' || amt > balance}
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

          <button
            type="button"
            disabled={phase === 'FLYING' || bet > balance || balance <= 0}
            onClick={startFlight}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Plane className="w-4 h-4" />
            <span>{phase === 'FLYING' ? 'প্লেন উড়ছে...' : `প্লেন উড়ান (${bet})`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
