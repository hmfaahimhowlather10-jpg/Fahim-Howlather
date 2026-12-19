import {Car} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CasinoGameName} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface CarRaceGameProps {
  balance: number;
  onPlaceBet: (amount: number) => boolean;
  onPayout: (bet: number, payout: number, summary: string, gameName: CasinoGameName) => void;
}

const CARS = [
  {id: 0, name: 'লাল ফিউরি', color: '#F43F5E', border: 'border-rose-500', text: 'text-rose-400'},
  {id: 1, name: 'সোনালি টার্বো', color: '#F59E0B', border: 'border-amber-400', text: 'text-amber-300'},
  {id: 2, name: 'নীল থান্ডার', color: '#38BDF8', border: 'border-sky-400', text: 'text-sky-300'},
  {id: 3, name: 'সবুজ নাইট্রো', color: '#10B981', border: 'border-emerald-400', text: 'text-emerald-400'},
];

const BET_OPTIONS = [10, 25, 50, 100, 250];
const WIN_MULT = 3.6;

export function CarRaceGame({balance, onPlaceBet, onPayout}: CarRaceGameProps) {
  const [selectedCar, setSelectedCar] = useState<number>(0);
  const [bet, setBet] = useState<number>(25);
  const [isRacing, setIsRacing] = useState(false);
  const [winner, setWinner] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    '৪টি গাড়ির মধ্যে ১টি বেছে রেস শুরু করুন — আপনার গাড়ি ১ম হলে ৩.৬× পুরস্কার!'
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const drawTrack = (positions: number[], finishedWinner: number | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 680;
    const h = 240;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Asphalt
    ctx.fillStyle = '#0D131C';
    ctx.fillRect(0, 0, w, h);

    // Finish line checkered
    const finishX = w - 48;
    for (let y = 10; y < h - 10; y += 12) {
      ctx.fillStyle = (y / 12) % 2 === 0 ? '#E2E8F0' : '#1E293B';
      ctx.fillRect(finishX, y, 8, 12);
    }

    const laneH = h / 4;
    CARS.forEach((car, idx) => {
      const cy = idx * laneH + laneH / 2;

      if (idx > 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(0, idx * laneH);
        ctx.lineTo(w, idx * laneH);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const x = 36 + positions[idx] * (finishX - 66);

      // Speed trail
      if (positions[idx] > 0.02) {
        const grad = ctx.createLinearGradient(x - 36, cy, x, cy);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, car.color);
        ctx.fillStyle = grad;
        ctx.fillRect(Math.max(12, x - 34), cy - 4, 34, 8);
      }

      // Car body
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.roundRect(x - 20, cy - 11, 42, 22, 6);
      ctx.fill();

      // Windshield
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(x + 2, cy - 8, 12, 16, 3);
      ctx.fill();

      // Wheels
      ctx.fillStyle = '#020617';
      ctx.fillRect(x - 16, cy - 14, 10, 4);
      ctx.fillRect(x + 6, cy - 14, 10, 4);
      ctx.fillRect(x - 16, cy + 10, 10, 4);
      ctx.fillRect(x + 6, cy + 10, 10, 4);

      if (finishedWinner === idx) {
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('১ম', x - 26, cy + 4);
      }
    });
  };

  useEffect(() => {
    drawTrack([0, 0, 0, 0], null);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleRace = () => {
    if (isRacing || bet <= 0 || bet > balance) return;
    if (!onPlaceBet(bet)) return;

    const committedBet = bet;
    const pick = selectedCar;
    setIsRacing(true);
    setWinner(null);
    setStatusMessage('নাইট্রো রেস চলছে — কোন গাড়ি আগে ফিনিশ লাইনে পৌঁছে দেখুন!');
    soundFx.playChip();

    const pos = [0, 0, 0, 0];
    const baseSpeeds = CARS.map(() => 0.22 + Math.random() * 0.08);
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      let leadIdx = -1;
      for (let i = 0; i < 4; i++) {
        const nitroBurst = Math.random() < 0.14 ? 0.28 : Math.random() * 0.14;
        pos[i] = Math.min(1, pos[i] + (baseSpeeds[i] + nitroBurst) * dt);
        if (pos[i] >= 1 && leadIdx === -1) {
          leadIdx = i;
        }
      }

      drawTrack(pos, leadIdx >= 0 ? leadIdx : null);

      if (leadIdx !== -1) {
        setIsRacing(false);
        setWinner(leadIdx);
        const won = leadIdx === pick;
        const payout = won ? Math.round(committedBet * WIN_MULT) : 0;

        if (won) {
          soundFx.playWin();
          setStatusMessage(
            `আপনার ${CARS[leadIdx].name} ১ম হয়েছে! জিতেছেন ${formatChips(payout)} কয়েন (${WIN_MULT}×)`
          );
        } else {
          soundFx.playLose();
          setStatusMessage(
            `${CARS[leadIdx].name} ১ম হয়েছে — আপনার গাড়ি এবার জিততে পারেনি`
          );
        }

        onPayout(
          committedBet,
          payout,
          `জয়ী: ${CARS[leadIdx].name} (বাছাই: ${CARS[pick].name})`,
          'টার্বো কার রেস'
        );
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">টার্বো কার রেস</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ৪ লেনের নাইট্রো কার রেসিং · ১ম গাড়ি অনুমান করলে ৩.৬× পুরস্কার
          </p>
        </div>
        {winner !== null && (
          <span className={`text-sm font-semibold ${CARS[winner].text}`}>
            শেষ জয়ী: {CARS[winner].name}
          </span>
        )}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#111923] overflow-hidden">
        <canvas
          ref={canvasRef}
          className="w-full h-[210px] sm:h-[240px] block"
        />

        {/* Attached Start Race & Bet Bar Directly Under Track Monitor */}
        <div className="bg-[#0B1218] border-y border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 mr-1">বাজি:</span>
            {BET_OPTIONS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={isRacing || amt > balance}
                onClick={() => setBet(amt)}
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

          <button
            type="button"
            disabled={isRacing || bet > balance || balance <= 0}
            onClick={handleRace}
            className="px-7 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
          >
            {isRacing ? 'রেস চলছে...' : `রেস শুরু করুন (${bet})`}
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {CARS.map((car) => (
              <button
                key={car.id}
                type="button"
                disabled={isRacing}
                onClick={() => {
                  soundFx.playChip();
                  setSelectedCar(car.id);
                }}
                className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  selectedCar === car.id
                    ? `${car.border} bg-white/10 text-white`
                    : 'border-slate-800 bg-[#0B1218] text-slate-300 hover:border-slate-700'
                }`}
              >
                <Car className={`w-4 h-4 ${car.text}`} />
                <span>{car.name}</span>
              </button>
            ))}
          </div>

          <div className="text-center py-2 px-3 rounded-lg bg-[#0B1218] border border-slate-800 text-xs sm:text-sm text-amber-200">
            {statusMessage}
          </div>
        </div>
      </div>
    </div>
  );
}
