import {
  ArrowLeft,
  CalendarCheck,
  Coins,
  LogIn,
  LogOut,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {AdminPlayersModal} from './components/AdminPlayersModal';
import {AuthModal} from './components/AuthModal';
import {AviatorXGame} from './components/AviatorXGame';
import {BlackjackGame} from './components/BlackjackGame';
import {BulletChamberGame} from './components/BulletChamberGame';
import {CarRaceGame} from './components/CarRaceGame';
import {CashierModal} from './components/CashierModal';
import {ChickenRoadGame} from './components/ChickenRoadGame';
import {CelebrationTrigger, CoinConfettiOverlay} from './components/CoinConfettiOverlay';
import {CrashGame} from './components/CrashGame';
import {DiceGame} from './components/DiceGame';
import {HiLoGame} from './components/HiLoGame';
import {JetMultiplierGame} from './components/JetMultiplierGame';
import {KenoGame} from './components/KenoGame';
import {LimboGame} from './components/LimboGame';
import {LobbyView} from './components/LobbyView';
import {MinesGame} from './components/MinesGame';
import {MotoDriftGame} from './components/MotoDriftGame';
import {PenaltyKickGame} from './components/PenaltyKickGame';
import {PinballBounceGame} from './components/PinballBounceGame';
import {PlinkoGame} from './components/PlinkoGame';
import {RouletteGame} from './components/RouletteGame';
import {SkyRiderGame} from './components/SkyRiderGame';
import {SlotsGame} from './components/SlotsGame';
import {SniperShotGame} from './components/SniperShotGame';
import {SuperAceGame} from './components/SuperAceGame';
import {TeenPattiGame} from './components/TeenPattiGame';
import {TowerClimbGame} from './components/TowerClimbGame';
import {WheelGame} from './components/WheelGame';
import {
  CashierRecord,
  CasinoGameName,
  CasinoStats,
  DailyLoginState,
  GameRoute,
  LedgerEntry,
  PlayerWalletSnapshot,
} from './types/casino';
import {
  DAILY_LOGIN_REWARD,
  formatChips,
  formatTimeLabel,
  getLocalDateKey,
  getYesterdayDateKey,
  INITIAL_CHIPS,
  REFILL_AMOUNT,
} from './utils/formatters';
import {soundFx} from './utils/soundFx';

const STORAGE_KEYS = {
  BALANCE: 'royal_felt_balance_v1',
  VAULT: 'royal_felt_vault_v1',
  CASHIER: 'royal_felt_cashier_v1',
  STATS: 'royal_felt_stats_v1',
  LEDGER: 'royal_felt_ledger_v1',
  DAILY_LOGIN: 'royal_felt_daily_login_v1',
};

interface ActivePlayerInfo {
  id: string;
  name: string;
  username: string;
}

interface LiveSummary {
  totalRegistered: number;
  activeLoggedIn: number;
  activeGuests: number;
  activeNow: number;
  totalCoinsAcrossPlayers: number;
}

const NAV_ITEMS: Array<{id: GameRoute; label: string}> = [
  {id: 'lobby', label: 'লবি'},
  {id: 'super-ace', label: 'সুপার এইস'},
  {id: 'blackjack', label: 'ব্ল্যাকজ্যাক'},
  {id: 'roulette', label: 'রুলেট'},
  {id: 'slots', label: 'স্লট ৭৭৭'},
];

const SKY_RIDER_ENABLED = false;

const QUICK_GAME_TABS: Array<{id: GameRoute; label: string}> = [
  {id: 'lobby', label: 'সব গেম'},
  {id: 'chicken-road', label: 'চিকেন রোড'},
  {id: 'car-race', label: 'কার রেস'},
  {id: 'sniper-shot', label: 'টার্গেট শ্যুটার'},
  {id: 'bullet-chamber', label: 'বুলেট চেম্বার'},
  {id: 'penalty-kick', label: 'পেনাল্টি বল'},
  {id: 'pinball-bounce', label: 'নিয়ন পিনবল'},
  {id: 'moto-drift', label: 'নাইট্রো ড্রিফট'},
  {id: 'tower-climb', label: 'ট্রেজার টাওয়ার'},
  {id: 'hi-lo', label: 'হাই-লো কার্ড'},
  {id: 'limbo', label: 'লিম্বো'},
  {id: 'super-ace', label: 'সুপার এইস'},
  {id: 'crash', label: 'স্কাই ক্র্যাশ'},
  {id: 'aviator-x', label: 'অ্যাভিয়েটর ডুয়াল'},
  {id: 'jet-rocket', label: 'জেট রকেট'},
  {id: 'mines', label: 'গোল্ড মাইনস'},
  {id: 'plinko', label: 'প্লাঙ্কো'},
  {id: 'slots', label: 'স্লট ৭৭৭'},
  {id: 'blackjack', label: 'ব্ল্যাকজ্যাক'},
  {id: 'roulette', label: 'রুলেট'},
  {id: 'wheel', label: 'ফরচুন হুইল'},
  {id: 'keno', label: 'লাকি কেনো'},
  {id: 'dice', label: 'হাই-লো ডাইস'},
  {id: 'teen-patti', label: 'তিন পাত্তি'},
];

export default function App() {
  const [route, setRoute] = useState<GameRoute>('lobby');
  const navigateTo = (target: GameRoute) => {
    if (target === 'sky-rider' && !SKY_RIDER_ENABLED) return;
    setRoute(target);
  };
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<CelebrationTrigger | null>(null);
  const [cashierOpen, setCashierOpen] = useState(false);
  const [cashierTab, setCashierTab] = useState<'deposit' | 'withdraw'>('deposit');
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [playersModalOpen, setPlayersModalOpen] = useState(false);

  // Server-issued Bearer token held strictly in React state memory (never localStorage)
  const [playerToken, setPlayerToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<ActivePlayerInfo | null>(null);
  const [liveSummary, setLiveSummary] = useState<LiveSummary>({
    totalRegistered: 0,
    activeLoggedIn: 0,
    activeGuests: 0,
    activeNow: 0,
    totalCoinsAcrossPlayers: 0,
  });
  const clientIdRef = useRef<string>(
    `tab-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
  );

  const [balance, setBalance] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BALANCE);
      if (saved !== null) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
      }
    } catch {
      // Ignore storage access errors
    }
    return INITIAL_CHIPS;
  });

  const [stats, setStats] = useState<CasinoStats>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.STATS);
      if (saved) return JSON.parse(saved) as CasinoStats;
    } catch {
      // Ignore storage access errors
    }
    return {totalGames: 0, totalWins: 0, biggestWin: 0, totalWagered: 0};
  });

  const [ledger, setLedger] = useState<LedgerEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LEDGER);
      if (saved) return JSON.parse(saved) as LedgerEntry[];
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  const [vaultBalance, setVaultBalance] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.VAULT);
      if (saved !== null) {
        const parsed = Number(saved);
        if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
      }
    } catch {
      // Ignore storage access errors
    }
    return 0;
  });

  const [cashierHistory, setCashierHistory] = useState<CashierRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CASHIER);
      if (saved) return JSON.parse(saved) as CashierRecord[];
    } catch {
      // Ignore storage access errors
    }
    return [];
  });

  const [dailyLogin, setDailyLogin] = useState<DailyLoginState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.DAILY_LOGIN);
      if (saved) return JSON.parse(saved) as DailyLoginState;
    } catch {
      // Ignore storage access errors
    }
    return {lastClaimDate: null, streak: 0, totalDaysClaimed: 0};
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BALANCE, String(balance));
    } catch {
      // Ignore storage access errors
    }
  }, [balance]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.VAULT, String(vaultBalance));
    } catch {
      // Ignore storage access errors
    }
  }, [vaultBalance]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CASHIER, JSON.stringify(cashierHistory.slice(0, 30)));
    } catch {
      // Ignore storage access errors
    }
  }, [cashierHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
    } catch {
      // Ignore storage access errors
    }
  }, [stats]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LEDGER, JSON.stringify(ledger.slice(0, 30)));
    } catch {
      // Ignore storage access errors
    }
  }, [ledger]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.DAILY_LOGIN, JSON.stringify(dailyLogin));
    } catch {
      // Ignore storage access errors
    }
  }, [dailyLogin]);

  // Poll live summary & send client presence heartbeat
  useEffect(() => {
    let active = true;
    const fetchSummary = async () => {
      try {
        const res = await fetch(
          `/api/stats/summary?clientId=${encodeURIComponent(clientIdRef.current)}&loggedIn=${
            currentUser ? '1' : '0'
          }`
        );
        if (res.ok && active) {
          const json = (await res.json()) as LiveSummary;
          setLiveSummary(json);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    fetchSummary();
    const timer = window.setInterval(fetchSummary, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [currentUser]);

  // Authenticated player heartbeat
  useEffect(() => {
    if (!playerToken) return;
    const timer = window.setInterval(() => {
      fetch('/api/player/heartbeat', {
        method: 'POST',
        headers: {Authorization: `Bearer ${playerToken}`},
      }).catch(() => {});
    }, 25000);
    return () => window.clearInterval(timer);
  }, [playerToken]);

  // Debounced wallet sync to server when logged in
  useEffect(() => {
    if (!playerToken || !currentUser) return;
    const timeout = window.setTimeout(() => {
      const snapshot: PlayerWalletSnapshot = {
        balance,
        vaultBalance,
        cashierHistory: cashierHistory.slice(0, 30),
        stats,
        ledger: ledger.slice(0, 30),
        dailyLogin,
      };
      fetch('/api/player/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${playerToken}`,
        },
        body: JSON.stringify({snapshot}),
      }).catch(() => {});
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [playerToken, currentUser, balance, vaultBalance, cashierHistory, stats, ledger, dailyLogin]);

  const applyWalletSnapshot = (snap: PlayerWalletSnapshot) => {
    setBalance(snap.balance);
    setVaultBalance(snap.vaultBalance);
    setCashierHistory(snap.cashierHistory);
    setStats(snap.stats);
    setLedger(snap.ledger);
    setDailyLogin(snap.dailyLogin);
  };

  const handleOpenAuth = (tab: 'login' | 'register') => {
    setAuthTab(tab);
    setAuthOpen(true);
  };

  const handleRegisterAccount = async (
    name: string,
    username: string,
    password: string
  ): Promise<{ok: boolean; message: string}> => {
    try {
      const initialSnapshot: PlayerWalletSnapshot = {
        balance,
        vaultBalance,
        cashierHistory: cashierHistory.slice(0, 30),
        stats,
        ledger: ledger.slice(0, 30),
        dailyLogin,
      };
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim().toLowerCase(),
          password,
          initialSnapshot,
        }),
      });
      const json = (await res.json()) as {
        token?: string;
        user?: {id: string; name: string; username: string; snapshot: PlayerWalletSnapshot};
        error?: string;
      };
      if (!res.ok || !json.token || !json.user) {
        return {
          ok: false,
          message: json.error || 'রেজিস্ট্রেশন সম্পন্ন করা যায়নি।',
        };
      }

      setPlayerToken(json.token);
      setCurrentUser({
        id: json.user.id,
        name: json.user.name,
        username: json.user.username,
      });
      applyWalletSnapshot(json.user.snapshot);
      setNotice(`স্বাগতম ${json.user.name}! আপনার অ্যাকাউন্ট তৈরি ও লগইন সম্পন্ন হয়েছে।`);
      window.setTimeout(() => setNotice(null), 3500);
      return {ok: true, message: 'রেজিস্ট্রেশন সফল! আপনাকে লগইন করা হয়েছে।'};
    } catch {
      return {ok: false, message: 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি।'};
    }
  };

  const handleLoginAccount = async (
    username: string,
    password: string
  ): Promise<{ok: boolean; message: string}> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          username: username.trim().toLowerCase(),
          password,
        }),
      });
      const json = (await res.json()) as {
        token?: string;
        user?: {id: string; name: string; username: string; snapshot: PlayerWalletSnapshot};
        error?: string;
      };
      if (!res.ok || !json.token || !json.user) {
        return {
          ok: false,
          message: json.error || 'ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়।',
        };
      }

      setPlayerToken(json.token);
      setCurrentUser({
        id: json.user.id,
        name: json.user.name,
        username: json.user.username,
      });
      applyWalletSnapshot(json.user.snapshot);
      setNotice(`স্বাগতম ${json.user.name}! সফলভাবে লগইন হয়েছে।`);
      window.setTimeout(() => setNotice(null), 3500);
      return {ok: true, message: `স্বাগতম ${json.user.name}! লগইন সফল হয়েছে।`};
    } catch {
      return {ok: false, message: 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি।'};
    }
  };

  const handleLogoutAccount = () => {
    setPlayerToken(null);
    setCurrentUser(null);
    setNotice('অ্যাকাউন্ট থেকে লগআউট সম্পন্ন হয়েছে।');
    window.setTimeout(() => setNotice(null), 3000);
  };

  const toggleMute = () => {
    const next = !muted;
    soundFx.muted = next;
    setMuted(next);
  };

  const canClaimBonus = balance < 1000;

  const handleClaimBonus = () => {
    if (!canClaimBonus) {
      setNotice('আপনার ব্যালেন্স ১,০০০ কয়েনের কম হলে ফ্রি রিফিল নিতে পারবেন।');
      window.setTimeout(() => setNotice(null), 3500);
      return;
    }
    soundFx.playWin();
    setBalance((prev) => prev + REFILL_AMOUNT);
    setLedger((prev) => [
      {
        id: `refill-${Date.now()}`,
        game: 'কয়েন রিফিল',
        summary: 'বিনামূল্যে বোনাস কয়েন যোগ হয়েছে',
        bet: 0,
        payout: REFILL_AMOUNT,
        net: REFILL_AMOUNT,
        timestamp: formatTimeLabel(),
      },
      ...prev,
    ]);
    setNotice(`+${formatChips(REFILL_AMOUNT)} ভার্চুয়াল কয়েন আপনার ব্যালেন্সে যোগ হয়েছে!`);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const todayKey = getLocalDateKey();
  const canClaimDaily = dailyLogin.lastClaimDate !== todayKey;

  const handleClaimDailyBonus = () => {
    if (!canClaimDaily) {
      setNotice('আজকের দৈনিক +১৫ কয়েন ইতিমধ্যেই সংগ্রহ করা হয়েছে। আগামীকাল আবার আসুন!');
      window.setTimeout(() => setNotice(null), 3500);
      return;
    }

    const yesterdayKey = getYesterdayDateKey();
    const nextStreak = dailyLogin.lastClaimDate === yesterdayKey ? dailyLogin.streak + 1 : 1;

    soundFx.playWin();
    setBalance((prev) => prev + DAILY_LOGIN_REWARD);
    setDailyLogin((prev) => ({
      lastClaimDate: todayKey,
      streak: nextStreak,
      totalDaysClaimed: prev.totalDaysClaimed + 1,
    }));
    setLedger((prev) => [
      {
        id: `daily-${Date.now()}`,
        game: 'দৈনিক বোনাস',
        summary: `দৈনিক লগইন ইভেন্ট (দিন ${nextStreak})`,
        bet: 0,
        payout: DAILY_LOGIN_REWARD,
        net: DAILY_LOGIN_REWARD,
        timestamp: formatTimeLabel(),
      },
      ...prev.slice(0, 29),
    ]);
    setNotice(`দৈনিক লগইন বোনাস: আজকের +${DAILY_LOGIN_REWARD} কয়েন যোগ হয়েছে!`);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleOpenCashier = (tab: 'deposit' | 'withdraw') => {
    setCashierTab(tab);
    setCashierOpen(true);
  };

  const handleDeposit = (
    amount: number,
    source: 'pool' | 'vault'
  ): {ok: boolean; message: string} => {
    if (source === 'vault' && amount > vaultBalance) {
      return {
        ok: false,
        message: `সঞ্চিত ভল্টে পর্যাপ্ত কয়েন নেই (উপলব্ধ: ${formatChips(vaultBalance)})।`,
      };
    }

    const reference = `RF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const channelLabel = source === 'vault' ? 'সঞ্চিত ভল্ট' : 'ভার্চুয়াল পুল';
    const timeLabel = formatTimeLabel();

    if (source === 'vault') {
      setVaultBalance((prev) => prev - amount);
    }
    setBalance((prev) => prev + amount);

    setCashierHistory((prev) => [
      {
        id: `csh-${Date.now()}`,
        reference,
        type: 'deposit',
        channel: channelLabel,
        amount,
        timestamp: timeLabel,
      },
      ...prev.slice(0, 29),
    ]);

    setLedger((prev) => [
      {
        id: `dep-${Date.now()}`,
        game: 'ডিপোজিট',
        summary: `${channelLabel} থেকে জমা (${reference})`,
        bet: 0,
        payout: amount,
        net: amount,
        timestamp: timeLabel,
      },
      ...prev.slice(0, 29),
    ]);

    return {
      ok: true,
      message: `${formatChips(amount)} কয়েন সফলভাবে গেমিং ব্যালেন্সে ডিপোজিট হয়েছে (${reference})।`,
    };
  };

  const handleWithdraw = (amount: number): {ok: boolean; message: string} => {
    if (amount > balance) {
      return {
        ok: false,
        message: `আপনার গেমিং ব্যালেন্সে পর্যাপ্ত কয়েন নেই (উপলব্ধ: ${formatChips(balance)})।`,
      };
    }

    const reference = `RF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const timeLabel = formatTimeLabel();

    setBalance((prev) => prev - amount);
    setVaultBalance((prev) => prev + amount);

    setCashierHistory((prev) => [
      {
        id: `csh-${Date.now()}`,
        reference,
        type: 'withdraw',
        channel: 'সঞ্চিত ভল্ট',
        amount,
        timestamp: timeLabel,
      },
      ...prev.slice(0, 29),
    ]);

    setLedger((prev) => [
      {
        id: `wdr-${Date.now()}`,
        game: 'উত্তোলন',
        summary: `সঞ্চিত ভল্টে উত্তোলন (${reference})`,
        bet: 0,
        payout: 0,
        net: -amount,
        timestamp: timeLabel,
      },
      ...prev.slice(0, 29),
    ]);

    return {
      ok: true,
      message: `${formatChips(amount)} কয়েন সফলভাবে সঞ্চিত ভল্টে উত্তোলন হয়েছে (${reference})।`,
    };
  };

  const handlePlaceBet = (amount: number): boolean => {
    if (amount <= 0 || amount > balance) return false;
    setBalance((prev) => prev - amount);
    return true;
  };

  const handlePayout = (
    bet: number,
    payout: number,
    summary: string,
    gameName: CasinoGameName
  ) => {
    if (payout > 0) {
      setBalance((prev) => prev + payout);
    }

    const net = payout - bet;
    const isLargeWin =
      net > 0 && (bet > 0 ? payout >= bet * 2.5 || net >= 250 : net >= 150);
    if (isLargeWin) {
      const isJackpot = bet > 0 ? payout >= bet * 5 || net >= 1000 : net >= 500;
      setCelebration({
        id: Date.now(),
        amount: payout,
        intensity: isJackpot ? 'jackpot' : 'standard',
      });
      setNotice(
        isJackpot
          ? `মেগা জয়! ${gameName} থেকে আপনি জিতেছেন ${formatChips(payout)} কয়েন!`
          : `দারুণ জয়! +${formatChips(net)} কয়েন লাভ করেছেন!`
      );
      window.setTimeout(() => setNotice(null), 4000);
    }

    setStats((prev) => ({
      totalGames: prev.totalGames + 1,
      totalWins: prev.totalWins + (net > 0 ? 1 : 0),
      biggestWin: Math.max(prev.biggestWin, net > 0 ? payout : 0),
      totalWagered: prev.totalWagered + bet,
    }));

    setLedger((prev) => [
      {
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        game: gameName,
        summary,
        bet,
        payout,
        net,
        timestamp: formatTimeLabel(),
      },
      ...prev.slice(0, 29),
    ]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1218] text-[#F1F5F9]">
      <CoinConfettiOverlay trigger={celebration} />
      <CashierModal
        isOpen={cashierOpen}
        initialTab={cashierTab}
        balance={balance}
        vaultBalance={vaultBalance}
        history={cashierHistory}
        onClose={() => setCashierOpen(false)}
        onDeposit={handleDeposit}
        onWithdraw={handleWithdraw}
      />
      <AuthModal
        isOpen={authOpen}
        initialTab={authTab}
        onClose={() => setAuthOpen(false)}
        onLogin={handleLoginAccount}
        onRegister={handleRegisterAccount}
      />
      <AdminPlayersModal
        isOpen={playersModalOpen}
        onClose={() => setPlayersModalOpen(false)}
      />
      {/* Strictly 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#0B1218]/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <button
            type="button"
            onClick={() => setRoute('lobby')}
            className="text-xl font-serif font-bold tracking-tight text-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            রয়েল ফেল্ট
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  route === item.id
                    ? 'border-amber-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
            <button
              type="button"
              onClick={() => setPlayersModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-sky-500/45 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>প্লেয়ার ({liveSummary.activeNow} অনলাইন)</span>
            </button>
            {currentUser ? (
              <>
                <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs font-medium text-emerald-300 whitespace-nowrap">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span className="max-w-[100px] truncate">{currentUser.name}</span>
                </div>
                <button
                  type="button"
                  onClick={handleLogoutAccount}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-400" />
                  <span>লগআউট</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleOpenAuth('login')}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-emerald-500/50 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>লগইন</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenAuth('register')}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>রেজিস্ট্রেশন</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => handleOpenCashier('deposit')}
              className="px-3 sm:px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ডিপোজিট / উত্তোলন
            </button>
          </div>
        </div>
      </header>

      {/* Workspace HUD & Mobile Navigation Strip */}
      <div className="border-b border-slate-800/80 bg-[#0F1722]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs sm:text-sm">
            {route !== 'lobby' && (
              <button
                type="button"
                onClick={() => setRoute('lobby')}
                className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>লবি</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-slate-400">ব্যালেন্স:</span>
              <span className="font-mono tabular-nums font-bold text-amber-400">
                {formatChips(balance)}
              </span>
              <span className="text-slate-400 text-xs">কয়েন</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleClaimDailyBonus}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                canClaimDaily
                  ? 'border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400'
              }`}
            >
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>
                {canClaimDaily ? `দৈনিক +${DAILY_LOGIN_REWARD} কয়েন` : 'দৈনিক বোনাস সংগৃহীত'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenCashier('deposit')}
              className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-medium text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ডিপোজিট
            </button>
            <button
              type="button"
              onClick={() => handleOpenCashier('withdraw')}
              className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-medium text-emerald-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              উত্তোলন
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
              <span>{muted ? 'শব্দ বন্ধ' : 'শব্দ চালু'}</span>
            </button>
          </div>
        </div>

        {/* Quick Game Switcher Strip (All 14 Games + Lobby) */}
        <div className="border-t border-slate-800/80 bg-[#0B131C]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 overflow-x-auto">
            {QUICK_GAME_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  route === item.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-900/90 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Transient Notice Banner */}
      {notice && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs sm:text-sm text-amber-200">
            {notice}
          </div>
        </div>
      )}

      {/* Main Active View */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {route === 'lobby' && (
          <LobbyView
            balance={balance}
            vaultBalance={vaultBalance}
            stats={stats}
            ledger={ledger}
            dailyLogin={dailyLogin}
            canClaimDaily={canClaimDaily}
            currentUser={
              currentUser ? {name: currentUser.name, username: currentUser.username} : null
            }
            liveSummary={liveSummary}
            onOpenPlayersModal={() => setPlayersModalOpen(true)}
            onOpenAuth={handleOpenAuth}
            onLogout={handleLogoutAccount}
            onClaimDaily={handleClaimDailyBonus}
            onSelectGame={navigateTo}
            onClaimBonus={handleClaimBonus}
            canClaimBonus={canClaimBonus}
            onOpenCashier={handleOpenCashier}
          />
        )}
        {route === 'super-ace' && (
          <SuperAceGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'blackjack' && (
          <BlackjackGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'roulette' && (
          <RouletteGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'slots' && (
          <SlotsGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'dice' && (
          <DiceGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'crash' && (
          <CrashGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'mines' && (
          <MinesGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'plinko' && (
          <PlinkoGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'wheel' && (
          <WheelGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'keno' && (
          <KenoGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'aviator-x' && (
          <AviatorXGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {SKY_RIDER_ENABLED && route === 'sky-rider' && (
          <SkyRiderGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'jet-rocket' && (
          <JetMultiplierGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'teen-patti' && (
          <TeenPattiGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'chicken-road' && (
          <ChickenRoadGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'car-race' && (
          <CarRaceGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'sniper-shot' && (
          <SniperShotGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'bullet-chamber' && (
          <BulletChamberGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'penalty-kick' && (
          <PenaltyKickGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'pinball-bounce' && (
          <PinballBounceGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'moto-drift' && (
          <MotoDriftGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'tower-climb' && (
          <TowerClimbGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'hi-lo' && (
          <HiLoGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
        {route === 'limbo' && (
          <LimboGame
            balance={balance}
            onPlaceBet={handlePlaceBet}
            onPayout={handlePayout}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-800/80 bg-[#090F15] py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <span>রয়েল ফেল্ট · ভার্চুয়াল কয়েন ক্যাসিনো লাউঞ্জ</span>
          <span>কেবল বিনোদনের জন্য নির্মিত — কোনো আসল অর্থের লেনদেন হয় না।</span>
        </div>
      </footer>
    </div>
  );
}
