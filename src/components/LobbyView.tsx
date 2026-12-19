import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Award,
  Bird,
  Bomb,
  CalendarCheck,
  Car,
  Check,
  CircleDot,
  Coins,
  Crosshair,
  Crown,
  Dices,
  Disc,
  Flame,
  Gauge,
  Gem,
  Heart,
  History,
  Lock,
  LogIn,
  LogOut,
  Plane,
  Rocket,
  ShieldCheck,
  Spade,
  Sparkles,
  Star,
  Sun,
  Target,
  UserCheck,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import {useState} from 'react';
import {CasinoStats, DailyLoginState, GameRoute, LedgerEntry} from '../types/casino';
import {DAILY_LOGIN_REWARD, formatChips, formatSignedChips} from '../utils/formatters';

interface LobbyViewProps {
  balance: number;
  vaultBalance: number;
  stats: CasinoStats;
  ledger: LedgerEntry[];
  dailyLogin: DailyLoginState;
  canClaimDaily: boolean;
  currentUser: {name: string; username: string} | null;
  liveSummary: {
    totalRegistered: number;
    activeNow: number;
    totalCoinsAcrossPlayers: number;
  };
  onOpenPlayersModal: () => void;
  onOpenAuth: (tab: 'login' | 'register') => void;
  onLogout: () => void;
  onClaimDaily: () => void;
  onSelectGame: (route: GameRoute) => void;
  onClaimBonus: () => void;
  canClaimBonus: boolean;
  onOpenCashier: (tab: 'deposit' | 'withdraw') => void;
}

type GameCategory = 'all' | 'arcade' | 'cards' | 'wheel';

interface GameTableCard {
  id: Exclude<GameRoute, 'lobby'>;
  title: string;
  subtitle: string;
  minBet: number;
  payoutInfo: string;
  description: string;
  accentLabel: string;
  category: Exclude<GameCategory, 'all'>;
  disabled?: boolean;
  icon:
    | 'crown'
    | 'spade'
    | 'disc'
    | 'sparkles'
    | 'dices'
    | 'plane'
    | 'rocket'
    | 'zap'
    | 'bomb'
    | 'gem'
    | 'sun'
    | 'star'
    | 'heart'
    | 'bird'
    | 'car'
    | 'crosshair'
    | 'circleDot'
    | 'target'
    | 'gauge'
    | 'award'
    | 'arrowUp'
    | 'flame';
}

const CATEGORY_TABS: Array<{id: GameCategory; label: string}> = [
  {id: 'all', label: 'সবগুলো (২৪)'},
  {id: 'arcade', label: 'আর্কেড, গাড়ি ও শ্যুটিং (১৩)'},
  {id: 'wheel', label: 'বল, হুইল ও দ্রুত গেম (৮)'},
  {id: 'cards', label: 'কার্ড টেবিল (৩)'},
];

const GAME_TABLES: GameTableCard[] = [
  {
    id: 'super-ace',
    title: 'সুপার এইস',
    subtitle: '৫×৪ ক্যাসকেডিং গোল্ডেন কার্ড স্লট',
    minBet: 10,
    payoutInfo: 'উইন ১০–৪৬ · স্কেটার ৭৬৬ কয়েন',
    description:
      'সাধারণ উইনে ১০/১৫/২৯/৪৩/৪৬ কয়েন এবং ৩+ স্কেটার মিললে ৩৬০/৫৮৮/৬০০/৭৬৬ কয়েন ও ফ্রি স্পিন বোনাস।',
    accentLabel: 'ফিচার্ড আর্কেড',
    category: 'arcade',
    icon: 'crown',
  },
  {
    id: 'blackjack',
    title: 'ব্ল্যাকজ্যাক ২১',
    subtitle: 'ক্লাসিক ডিলার টেবিল',
    minBet: 10,
    payoutInfo: 'ব্ল্যাকজ্যাক ৩:২ পে-আউট',
    description:
      'ডিলারের বিরুদ্ধে ২১-এর সবচেয়ে কাছে পৌঁছান। হিট, স্ট্যান্ড এবং ডাবল ডাউনের পূর্ণ সুবিধা।',
    accentLabel: 'কার্ড গেম',
    category: 'cards',
    icon: 'spade',
  },
  {
    id: 'roulette',
    title: 'ইউরোপীয় রুলেট',
    subtitle: 'সিঙ্গেল জিরো চাকা (০–৩৬)',
    minBet: 10,
    payoutInfo: 'সর্বোচ্চ ৩৫:১ পে-আউট',
    description:
      'লাল-কালো, জোড়-বিজোড়, ডজন কিংবা নির্দিষ্ট নম্বরে চিপ বসিয়ে লাইভ চাকা ঘোরান।',
    accentLabel: 'টেবিল হুইল',
    category: 'wheel',
    icon: 'disc',
  },
  {
    id: 'slots',
    title: 'ক্লাসিক স্লট ৭৭৭',
    subtitle: '৩-রিল ১৭ সিম্বল প্রাইম মেশিন',
    minBet: 10,
    payoutInfo: '৭৭৭ (২০x) ও জ্যাকপট ৫০x',
    description:
      '১১১, ২২২, ৩৩৩ ও ৭৭৭ সহ ১৭টি সিম্বলের ক্লাসিক রিল স্পিন—মাইলস্টোন বোনাস মোডসহ।',
    accentLabel: 'আর্কেড রিল',
    category: 'arcade',
    icon: 'sparkles',
  },
  {
    id: 'crash',
    title: 'স্কাই ক্র্যাশ',
    subtitle: 'লাইভ মাল্টিপ্লায়ার ফ্লাইট',
    minBet: 10,
    payoutInfo: 'সর্বোচ্চ ২৫x ক্যাশ-আউট',
    description:
      'বিমান ওড়ার সাথে মাল্টিপ্লায়ার বাড়তে থাকে—ক্র্যাশ করার আগেই সঠিক মুহূর্তে ক্যাশ-আউট করুন।',
    accentLabel: 'ক্র্যাশ আর্কেড',
    category: 'arcade',
    icon: 'plane',
  },
  {
    id: 'mines',
    title: 'গোল্ড মাইনস',
    subtitle: '৫×৫ গ্রিড ট্রেজার হান্ট',
    minBet: 10,
    payoutInfo: 'প্রতি হীরায় বাড়তি মাল্টিপ্লায়ার',
    description:
      '৩, ৫ বা ৭টি বোমা এড়িয়ে নিরাপদ বক্স খুলে হীরা সংগ্রহ করুন এবং যেকোনো সময় ক্যাশ-আউট নিন।',
    accentLabel: 'স্ট্র্যাটেজি গ্রিড',
    category: 'arcade',
    icon: 'bomb',
  },
  {
    id: 'plinko',
    title: 'প্লাঙ্কো প্রো',
    subtitle: '৮–১২ সারি ও মাল্টি-বল ফিজিক্স',
    minBet: 10,
    payoutInfo: 'সর্বোচ্চ ৫০x ও গোল্ডেন বল ২×',
    description:
      'একসাথে একাধিক বল ও ৩-বল স্প্রে ছাড়ুন—৮/১০/১২ সারি ও হাই-রিস্কে ৫০× পর্যন্ত পুরস্কার।',
    accentLabel: 'আপগ্রেডেড আর্কেড',
    category: 'arcade',
    icon: 'gem',
  },
  {
    id: 'wheel',
    title: 'ফরচুন হুইল',
    subtitle: '১৬ সেগমেন্ট লাকি চাকা',
    minBet: 10,
    payoutInfo: 'সর্বোচ্চ ২০x গ্র্যান্ড প্রাইজ',
    description:
      'বাজি ধরে রঙিন প্রাইজ চাকা ঘোরান এবং ০.৫x থেকে শুরু করে ২০x পর্যন্ত তাৎক্ষণিক রিটার্ন জিতুন।',
    accentLabel: 'প্রাইজ হুইল',
    category: 'wheel',
    icon: 'sun',
  },
  {
    id: 'keno',
    title: 'লাকি কেনো প্রো',
    subtitle: '৩–৮ পিক ও গোল্ডেন পাওয়ার বল',
    minBet: 10,
    payoutInfo: 'সর্বোচ্চ ১৫০x ও পাওয়ার বল ২×',
    description:
      '৩ থেকে ৮টি নম্বর বাছুন, রিস্ক মোড ও টার্বো ড্র বেছে নিন—১০ম পাওয়ার বল মিললে পুরস্কার দ্বিগুণ!',
    accentLabel: 'আপগ্রেডেড ড্র',
    category: 'wheel',
    icon: 'star',
  },
  {
    id: 'dice',
    title: 'হাই-লো ডাইস',
    subtitle: 'দ্রুত স্ট্র্যাটেজি রোল',
    minBet: 10,
    payoutInfo: 'লাকি ৭ ও ডাবলস ৫x',
    description:
      'দুই ছক্কার যোগফল অনুমান করুন—ছোট (২–৬), লাকি ৭, বড় (৮–১২) অথবা ডাবলস।',
    accentLabel: 'ডাইস টেবিল',
    category: 'wheel',
    icon: 'dices',
  },
  {
    id: 'aviator-x',
    title: 'অ্যাভিয়েটর ডুয়াল',
    subtitle: 'ডুয়াল-টিকিট প্লেন টেকঅফ',
    minBet: 10,
    payoutInfo: 'সর্বোচ্চ ৩৫x ও অটো ক্যাশ-আউট',
    description:
      'একই ফ্লাইটে ২টি আলাদা টিকিট নিয়ে প্লেন উড়ান—একটি আগে ও অন্যটি বেশি উচ্চতায় ক্যাশ আউট করুন।',
    accentLabel: 'প্লেন ফ্লাইট',
    category: 'arcade',
    icon: 'plane',
  },
  {
    id: 'sky-rider',
    title: 'স্কাই রাইডার',
    subtitle: 'আপাতত বন্ধ রাখা হয়েছে',
    minBet: 10,
    payoutInfo: 'অফ রাখা হয়েছে',
    description:
      'আপনার নির্দেশনা অনুযায়ী স্কাই রাইডার গেমটি আপাতত অফ রাখা হয়েছে—আপনি চাইলে পুনরায় চালু করা যাবে।',
    accentLabel: 'সাময়িকভাবে বন্ধ',
    category: 'arcade',
    disabled: true,
    icon: 'zap',
  },
  {
    id: 'jet-rocket',
    title: 'জেট রকেট টার্বো',
    subtitle: 'সুপারসনিক অল্টিটিউড ফ্লাইট',
    minBet: 10,
    payoutInfo: '৫০% সেফ ক্যাশ আউট ও ৪০x পর্যন্ত',
    description:
      'সুপারসনিক জেট নিয়ে স্ট্র্যাটোস্ফিয়ার থেকে মহাকাশে উঠুন—মাঝপথে অর্ধেক কয়েন সংরক্ষণের সুবিধা।',
    accentLabel: 'জেট ফ্লাইট',
    category: 'arcade',
    icon: 'rocket',
  },
  {
    id: 'teen-patti',
    title: 'তিন পাত্তি',
    subtitle: '৩-কার্ড ফ্ল্যাশ টেবিল',
    minBet: 10,
    payoutInfo: 'ট্রেইল ৩x ও পিওর সিকোয়েন্স ২x বোনাস',
    description:
      'ট্রেইল, পিওর সিকোয়েন্স বা রঙিন জোড় বানিয়ে ডিলারের ৩-কার্ড হাতকে পরাজিত করুন।',
    accentLabel: '৩-কার্ড ফ্ল্যাশ',
    category: 'cards',
    icon: 'heart',
  },
  {
    id: 'chicken-road',
    title: 'চিকেন রোড',
    subtitle: '৮-লেন হাইওয়ে পারাপার',
    minBet: 10,
    payoutInfo: 'সহজ ১৩× ও হার্ড ৭২×',
    description: 'হঠাৎ ছুটে আসা গাড়ি এড়িয়ে প্রতিটি লেন পার হলে বাড়বে মাল্টিপ্লায়ার—যেকোনো সময় ক্যাশ আউট।',
    accentLabel: 'চিকেন আর্কেড',
    category: 'arcade',
    icon: 'bird',
  },
  {
    id: 'car-race',
    title: 'টার্বো কার রেস',
    subtitle: '৪-লেন নাইট্রো রেসিং বাজি',
    minBet: 10,
    payoutInfo: 'জয়ী গাড়িতে ৩.৬× পে-আউট',
    description: '৪টি স্পোর্টস কারের মধ্য থেকে বিজয়ী গাড়ি বাছাই করে লাইভ ট্র্যাক রেসে বাজি ধরুন।',
    accentLabel: 'গাড়ি রেসিং',
    category: 'arcade',
    icon: 'car',
  },
  {
    id: 'sniper-shot',
    title: 'টার্গেট শ্যুটার',
    subtitle: '৬-টার্গেট বুলেট শুটিং',
    minBet: 10,
    payoutInfo: 'বুলসআই ১০× পর্যন্ত পে-আউট',
    description: 'হাই-ভ্যালু টার্গেট লক্ষ্য করে গুলি ছুড়ুন—লক্ষ্যভেদ করলে তাৎক্ষণিক কয়েন পুরস্কার।',
    accentLabel: 'গুলিবর্ষণ আর্কেড',
    category: 'arcade',
    icon: 'crosshair',
  },
  {
    id: 'bullet-chamber',
    title: 'বুলেট চেম্বার',
    subtitle: '৬-চেম্বার রিভলভার চ্যালেঞ্জ',
    minBet: 10,
    payoutInfo: 'প্রতি শটে বাড়তি মাল্টিপ্লায়ার',
    description: '১, ২ বা ৩টি বুলেট লোড করে ট্রিগার চাপুন—ফাঁকা চেম্বারেই বাড়বে রিওয়ার্ড।',
    accentLabel: 'হাই রিস্ক শুট',
    category: 'arcade',
    icon: 'circleDot',
  },
  {
    id: 'penalty-kick',
    title: 'গোল্ডেন পেনাল্টি',
    subtitle: '৫-জোন ফুটবল শ্যুটআউট',
    minBet: 10,
    payoutInfo: 'টানা গোলে ১১.৫× পর্যন্ত',
    description: 'গোলকিপারকে পরাস্ত করে সঠিক কোণে বল শট নিন এবং স্ট্রিক বাড়িয়ে ক্যাশ আউট করুন।',
    accentLabel: 'বল শ্যুটআউট',
    category: 'wheel',
    icon: 'target',
  },
  {
    id: 'pinball-bounce',
    title: 'নিয়ন পিনবল',
    subtitle: 'লাইভ বাম্পার বল ফিজিক্স',
    minBet: 10,
    payoutInfo: 'বাম্পার বোনাস + ২.৫× পকেট',
    description: 'বাম্পারে ধাক্কা খেয়ে প্রতি হিটে +০.৩× থেকে +০.৮× বোনাস যোগ করে পকেটে নামবে বল।',
    accentLabel: 'নিয়ন বল গেম',
    category: 'wheel',
    icon: 'circleDot',
  },
  {
    id: 'moto-drift',
    title: 'নাইট্রো ড্রিফট',
    subtitle: 'হাইওয়ে স্পিড মাল্টিপ্লায়ার',
    minBet: 10,
    payoutInfo: 'ওভারহিটের আগেই ক্যাশ আউট',
    description: 'গাড়ির গতি ও মাল্টিপ্লায়ার বাড়ার সাথে সঠিক মুহূর্তে ক্যাশ আউট করুন।',
    accentLabel: 'কার ড্রিফট',
    category: 'arcade',
    icon: 'gauge',
  },
  {
    id: 'tower-climb',
    title: 'ট্রেজার টাওয়ার',
    subtitle: '৮-তলা ধনরত্ন আরোহণ',
    minBet: 10,
    payoutInfo: 'শীর্ষ তলায় ১৪× পর্যন্ত পুরস্কার',
    description: 'প্রতি তলার ৪টি দরজা থেকে বোমা এড়িয়ে হীরা খুঁজুন এবং ধাপে ধাপে উপরে উঠুন।',
    accentLabel: 'কৌশল আর্কেড',
    category: 'arcade',
    icon: 'award',
  },
  {
    id: 'hi-lo',
    title: 'হাই-লো কার্ড',
    subtitle: 'উচ্চ-নিম্ন কার্ড স্ট্রিক',
    minBet: 10,
    payoutInfo: 'প্রতি সঠিক উত্তরে বাড়তি গুণিতক',
    description: 'পরের কার্ড বর্তমান কার্ডের চেয়ে বড় নাকি ছোট হবে তা অনুমান করে জিতুন।',
    accentLabel: 'দ্রুত কার্ড',
    category: 'cards',
    icon: 'arrowUp',
  },
  {
    id: 'limbo',
    title: 'লিম্বো টার্গেট',
    subtitle: 'কাস্টম মাল্টিপ্লায়ার রোল',
    minBet: 10,
    payoutInfo: '১.৫× থেকে ২৫× টার্গেট',
    description: 'নিজের টার্গেট গুণিতক নির্ধারণ করে দ্রুত রোল করুন—টার্গেট পেরোলেই বাজিমাত!',
    accentLabel: 'তাৎক্ষণিক রোল',
    category: 'wheel',
    icon: 'flame',
  },
];

export function LobbyView({
  balance,
  vaultBalance,
  stats,
  ledger,
  dailyLogin,
  canClaimDaily,
  currentUser,
  liveSummary,
  onOpenPlayersModal,
  onOpenAuth,
  onLogout,
  onClaimDaily,
  onSelectGame,
  onClaimBonus,
  canClaimBonus,
  onOpenCashier,
}: LobbyViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [activeCategory, setActiveCategory] = useState<GameCategory>('all');

  const renderIcon = (icon: GameTableCard['icon']) => {
    switch (icon) {
      case 'crown':
        return <Crown className="w-5 h-5 text-amber-400" />;
      case 'spade':
        return <Spade className="w-5 h-5 text-emerald-400" />;
      case 'disc':
        return <Disc className="w-5 h-5 text-amber-400" />;
      case 'sparkles':
        return <Sparkles className="w-5 h-5 text-rose-400" />;
      case 'dices':
        return <Dices className="w-5 h-5 text-sky-400" />;
      case 'plane':
        return <Plane className="w-5 h-5 text-sky-400" />;
      case 'rocket':
        return <Rocket className="w-5 h-5 text-cyan-400" />;
      case 'zap':
        return <Zap className="w-5 h-5 text-amber-300" />;
      case 'bomb':
        return <Bomb className="w-5 h-5 text-rose-400" />;
      case 'gem':
        return <Gem className="w-5 h-5 text-amber-300" />;
      case 'sun':
        return <Sun className="w-5 h-5 text-amber-400" />;
      case 'star':
        return <Star className="w-5 h-5 text-emerald-400" />;
      case 'heart':
        return <Heart className="w-5 h-5 text-rose-400" />;
      case 'bird':
        return <Bird className="w-5 h-5 text-amber-300" />;
      case 'car':
        return <Car className="w-5 h-5 text-sky-400" />;
      case 'crosshair':
        return <Crosshair className="w-5 h-5 text-rose-400" />;
      case 'circleDot':
        return <CircleDot className="w-5 h-5 text-amber-400" />;
      case 'target':
        return <Target className="w-5 h-5 text-emerald-400" />;
      case 'gauge':
        return <Gauge className="w-5 h-5 text-orange-400" />;
      case 'award':
        return <Award className="w-5 h-5 text-amber-300" />;
      case 'arrowUp':
        return <ArrowUp className="w-5 h-5 text-emerald-400" />;
      case 'flame':
        return <Flame className="w-5 h-5 text-orange-400" />;
    }
  };

  const renderGameProfileArt = (table: GameTableCard) => {
    const commonIcon = renderIcon(table.icon);

    if (table.disabled) {
      return (
        <div className="aspect-[4/3] w-full rounded-lg bg-[#0A0F16] border border-slate-800/80 flex flex-col items-center justify-center gap-2 relative overflow-hidden">
          <Lock className="w-7 h-7 text-slate-500" />
          <span className="text-[11px] font-medium text-slate-500">আপাতত অফ</span>
        </div>
      );
    }

    switch (table.id) {
      case 'super-ace':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#3A194D] via-[#221233] to-[#4A2F09] border border-amber-500/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Crown className="w-8 h-8 text-amber-300 group-hover:scale-110 transition-transform" />
            <div className="flex items-center gap-1.5 font-mono font-extrabold text-sm text-amber-200">
              <span>A♠</span>
              <span className="text-rose-300">★</span>
              <span>K♥</span>
            </div>
          </div>
        );
      case 'slots':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#3B0D1E] via-[#1C0B19] to-[#2B1D08] border border-rose-500/30 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Sparkles className="w-7 h-7 text-rose-400 group-hover:scale-110 transition-transform" />
            <span className="font-mono font-extrabold text-lg tracking-widest text-amber-300">
              7 · 7 · 7
            </span>
          </div>
        );
      case 'crash':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#0A1F38] via-[#0B1626] to-[#2B1B09] border border-sky-500/30 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Plane className="w-8 h-8 text-amber-400 -rotate-12 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-300">২৫× ফ্লাইট</span>
          </div>
        );
      case 'aviator-x':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#2B0E24] via-[#131526] to-[#0A1F33] border border-amber-500/30 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Plane className="w-8 h-8 text-sky-400 -rotate-12 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
            <span className="font-mono font-bold text-xs text-emerald-300">২ টিকিট · ৩৫×</span>
          </div>
        );
      case 'jet-rocket':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#071B36] via-[#0F1330] to-[#05293A] border border-cyan-500/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Rocket className="w-8 h-8 text-cyan-300 group-hover:-translate-y-1 transition-transform" />
            <span className="font-mono font-bold text-xs text-cyan-200">টার্বো ৪০×</span>
          </div>
        );
      case 'mines':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#0A2622] via-[#0D1A26] to-[#26111B] border border-emerald-500/30 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <div className="flex items-center gap-2 group-hover:scale-105 transition-transform">
              <Gem className="w-7 h-7 text-emerald-400" />
              <Bomb className="w-6 h-6 text-rose-400" />
            </div>
            <span className="font-mono font-bold text-xs text-emerald-300">৫×৫ ট্রেজার</span>
          </div>
        );
      case 'plinko':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#131C3A] via-[#0E1826] to-[#2A1D08] border border-amber-400/30 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Gem className="w-8 h-8 text-amber-300 group-hover:translate-y-1 transition-transform" />
            <span className="font-mono font-bold text-xs text-sky-300">০.৬× – ৫০×</span>
          </div>
        );
      case 'blackjack':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#0B3B24] via-[#092419] to-[#0A131C] border border-emerald-500/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Spade className="w-8 h-8 text-emerald-300 group-hover:scale-110 transition-transform" />
            <span className="font-mono font-extrabold text-sm text-white">A♠ K♥ · ২১</span>
          </div>
        );
      case 'teen-patti':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#3A0E1E] via-[#1C0E18] to-[#0F2419] border border-rose-500/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Heart className="w-8 h-8 text-rose-400 group-hover:scale-110 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-200">৩ কার্ড ফ্ল্যাশ</span>
          </div>
        );
      case 'roulette':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#2C180E] via-[#0F281C] to-[#0A1219] border border-amber-500/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Disc className="w-8 h-8 text-amber-400 group-hover:rotate-45 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-200">০–৩৬ চাকা</span>
          </div>
        );
      case 'wheel':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#2E1A0B] via-[#1E142E] to-[#0A2229] border border-amber-400/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Sun className="w-8 h-8 text-amber-300 group-hover:rotate-45 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-200">২০× ফরচুন</span>
          </div>
        );
      case 'keno':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#0E223D] via-[#0B1626] to-[#1A2411] border border-emerald-400/30 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Star className="w-8 h-8 text-emerald-400 group-hover:scale-110 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-200">১–৪০ · ১৫০×</span>
          </div>
        );
      case 'dice':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#0B2336] via-[#0F1726] to-[#1B192E] border border-sky-400/30 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Dices className="w-8 h-8 text-sky-400 group-hover:rotate-12 transition-transform" />
            <span className="font-mono font-bold text-xs text-sky-200">হাই-লো · ৫×</span>
          </div>
        );
      case 'chicken-road':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#2B1F09] via-[#1B1710] to-[#0B2018] border border-amber-400/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Bird className="w-8 h-8 text-amber-300 group-hover:translate-x-1 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-200">রাস্তা পার · ৭২×</span>
          </div>
        );
      case 'car-race':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#0B1E38] via-[#101829] to-[#2B0F1A] border border-sky-400/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Car className="w-8 h-8 text-sky-300 group-hover:translate-x-1.5 transition-transform" />
            <span className="font-mono font-bold text-xs text-sky-200">৪ লেন · ৩.৬×</span>
          </div>
        );
      case 'sniper-shot':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#330F1A] via-[#19111B] to-[#0F1726] border border-rose-500/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Crosshair className="w-8 h-8 text-rose-400 group-hover:scale-110 transition-transform" />
            <span className="font-mono font-bold text-xs text-rose-200">গুলি শ্যুট · ১০×</span>
          </div>
        );
      case 'bullet-chamber':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#24130D] via-[#171219] to-[#0B131E] border border-amber-500/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <CircleDot className="w-8 h-8 text-amber-400 group-hover:rotate-45 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-200">৬ চেম্বার · রিস্ক</span>
          </div>
        );
      case 'penalty-kick':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#08301B] via-[#0B1E1A] to-[#0B131C] border border-emerald-400/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Target className="w-8 h-8 text-emerald-300 group-hover:scale-110 transition-transform" />
            <span className="font-mono font-bold text-xs text-emerald-200">ফুটবল · ১১.৫×</span>
          </div>
        );
      case 'pinball-bounce':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#1B1238] via-[#0F162A] to-[#072638] border border-cyan-400/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <CircleDot className="w-8 h-8 text-cyan-300 group-hover:translate-y-1 transition-transform" />
            <span className="font-mono font-bold text-xs text-cyan-200">নিয়ন বল · বাম্পার</span>
          </div>
        );
      case 'moto-drift':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#2B1708] via-[#151524] to-[#0A1F30] border border-orange-400/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Gauge className="w-8 h-8 text-orange-400 group-hover:scale-110 transition-transform" />
            <span className="font-mono font-bold text-xs text-orange-200">হাইওয়ে ড্রিফট</span>
          </div>
        );
      case 'tower-climb':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#1A2914] via-[#131C21] to-[#261D09] border border-amber-400/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Award className="w-8 h-8 text-amber-300 group-hover:-translate-y-1 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-200">৮ তলা · ১৪×</span>
          </div>
        );
      case 'hi-lo':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#0F2C22] via-[#101824] to-[#2B111C] border border-emerald-400/30 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <ArrowUp className="w-8 h-8 text-emerald-300 group-hover:-translate-y-1 transition-transform" />
            <span className="font-mono font-bold text-xs text-emerald-200">বড় / ছোট কার্ড</span>
          </div>
        );
      case 'limbo':
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-gradient-to-br from-[#30130B] via-[#191220] to-[#0B1726] border border-orange-500/35 flex flex-col items-center justify-center gap-1.5 relative overflow-hidden">
            <Flame className="w-8 h-8 text-orange-400 group-hover:scale-110 transition-transform" />
            <span className="font-mono font-bold text-xs text-amber-200">টার্গেট · ২৫×</span>
          </div>
        );
      default:
        return (
          <div className="aspect-[4/3] w-full rounded-lg bg-[#0B1218] border border-slate-800 flex items-center justify-center">
            {commonIcon}
          </div>
        );
    }
  };

  const visibleTables =
    activeCategory === 'all'
      ? GAME_TABLES
      : GAME_TABLES.filter((table) => table.category === activeCategory);

  const winRate =
    stats.totalGames > 0 ? Math.round((stats.totalWins / stats.totalGames) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Hero Banner Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative overflow-hidden rounded-xl border border-slate-800 bg-[#0F2419] min-h-[300px] flex flex-col justify-end">
          {!imgFailed ? (
            <img
              src="/src/assets/images/game_card_table_felt_1797440583099.jpg"
              alt="সবুজ ফেল্ট ও মেহগনি কাঠের লাক্সারি ক্যাসিনো টেবিল"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#0F5132] via-[#0B3B24] to-[#091E14]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#081016] via-[#081016]/70 to-black/25" />

          <div className="relative z-10 p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300/90 font-medium">
              <span>ভার্চুয়াল কয়েন লাউঞ্জ</span>
              <span aria-hidden="true">·</span>
              <span>২৪টি পূর্ণাঙ্গ ক্যাসিনো গেম</span>
              <span aria-hidden="true">·</span>
              <span>১০০% বিনোদনমূলক</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold text-white leading-tight max-w-xl">
              রয়েল ফেল্ট ক্যাসিনো লাউঞ্জে আপনাকে স্বাগতম
            </h1>

            <p className="text-sm sm:text-base text-slate-200/90 max-w-xl leading-relaxed">
              আসল টাকা ছাড়াই ভার্চুয়াল চিপস দিয়ে খেলুন চিকেন রোড, সুপার এইস, টার্বো কার রেস, টার্গেট শ্যুটার, পিনবল, প্লাঙ্কো এবং জেট রকেট-সহ ২৪টি গেম।
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectGame('super-ace')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                <span>সুপার এইস খেলুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectGame('chicken-road')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-100 border border-slate-700 font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bird className="w-4 h-4 text-amber-400" />
                <span>চিকেন রোড</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectGame('jet-rocket')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-100 border border-slate-700 font-medium text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plane className="w-4 h-4 text-sky-400" />
                <span>জেট রকেট টার্বো</span>
              </button>
            </div>
          </div>
        </div>

        {/* Wallet & Session Metrics Panel */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111923] p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-400">আপনার বর্তমান ব্যালেন্স</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-bold font-mono tabular-nums text-amber-400">
                    {formatChips(balance)}
                  </span>
                  <span className="text-sm text-slate-300">ভার্চুয়াল কয়েন</span>
                </div>
                <p className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
                  সঞ্চিত ভল্ট: <span className="text-emerald-400 font-semibold">{formatChips(vaultBalance)}</span> কয়েন
                </p>
              </div>
              <div className="w-11 h-11 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center">
                <Coins className="w-5 h-5 text-amber-400" />
              </div>
            </div>

            {/* Deposit & Withdraw Quick Actions + Login/Register Right Beside It */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onOpenCashier('deposit')}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>ডিপোজিট</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCashier('withdraw')}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>উত্তোলন</span>
                </button>
              </div>

              {currentUser ? (
                <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg border border-emerald-500/35 bg-emerald-950/30 text-xs">
                  <div className="flex items-center gap-2 text-emerald-300 font-medium truncate">
                    <UserCheck className="w-4 h-4 shrink-0" />
                    <span className="truncate">
                      {currentUser.name} ({currentUser.username})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-rose-300 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>লগআউট</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-emerald-500/45 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>লগইন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-amber-400/45 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>রেজিস্ট্রেশন</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onOpenPlayersModal}
                className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg border border-sky-500/35 bg-sky-500/10 hover:bg-sky-500/20 text-xs transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
                  <Users className="w-3.5 h-3.5" />
                  <span>প্লেয়ার ও কয়েন তালিকা দেখুন</span>
                </span>
                <span className="font-mono tabular-nums text-slate-300">
                  {liveSummary.activeNow} অনলাইন · {liveSummary.totalRegistered} নিবন্ধিত
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3.5 rounded-lg bg-[#0B1218] border border-slate-800/80">
                <p className="text-xs text-slate-400">মোট খেলা</p>
                <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-100">
                  {stats.totalGames}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#0B1218] border border-slate-800/80">
                <p className="text-xs text-slate-400">জয়ের হার</p>
                <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-400">
                  {winRate}%
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#0B1218] border border-slate-800/80">
                <p className="text-xs text-slate-400">সর্বোচ্চ জয়</p>
                <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-amber-300">
                  {formatChips(stats.biggestWin)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#0B1218] border border-slate-800/80">
                <p className="text-xs text-slate-400">মোট বাজি</p>
                <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-100">
                  {formatChips(stats.totalWagered)}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>নিরাপদ ভার্চুয়াল গেমিং — কোনো আসল অর্থের লেনদেন নেই।</span>
            </div>
            <button
              type="button"
              onClick={onClaimBonus}
              disabled={!canClaimBonus}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                canClaimBonus
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {canClaimBonus ? '+২,৫০০ রিফিল নিন' : 'ব্যালেন্স যথেষ্ট'}
            </button>
          </div>
        </div>
      </section>

      {/* Daily Login Bonus Event (+15 Coins / Day) */}
      <section className="rounded-xl border border-slate-800 bg-[#111923] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-semibold text-white">দৈনিক লগইন ইভেন্ট</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>প্রতিদিন লগইনে +{DAILY_LOGIN_REWARD} কয়েন</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                ধারাবাহিক লগইন: {dailyLogin.streak} দিন
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                মোট সংগৃহীত: {dailyLogin.totalDaysClaimed} দিন
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClaimDaily}
            disabled={!canClaimDaily}
            className={`px-5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              canClaimDaily
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-400 cursor-not-allowed'
            }`}
          >
            {canClaimDaily
              ? `আজকের +${DAILY_LOGIN_REWARD} কয়েন সংগ্রহ করুন`
              : 'আজকের +১৫ কয়েন সংগৃহীত'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {Array.from({length: 7}, (_, idx) => {
            const dayNum = idx + 1;
            const cycleCompleted =
              dailyLogin.streak > 0 ? ((dailyLogin.streak - 1) % 7) + 1 : 0;
            const isClaimedInCycle = canClaimDaily
              ? dailyLogin.streak % 7 >= dayNum
              : cycleCompleted >= dayNum;
            const isTodayTarget = canClaimDaily && (dailyLogin.streak % 7) + 1 === dayNum;

            return (
              <div
                key={dayNum}
                className={`rounded-lg border p-3.5 flex flex-col items-center justify-between gap-2 text-center transition-colors ${
                  isTodayTarget
                    ? 'border-amber-400 bg-amber-500/15'
                    : isClaimedInCycle
                      ? 'border-emerald-500/40 bg-emerald-950/35'
                      : 'border-slate-800 bg-[#0B1218]'
                }`}
              >
                <span className="text-xs text-slate-400">দিন {dayNum}</span>
                <span
                  className={`text-base font-mono tabular-nums font-bold ${
                    isTodayTarget
                      ? 'text-amber-300'
                      : isClaimedInCycle
                        ? 'text-emerald-400'
                        : 'text-slate-200'
                  }`}
                >
                  +{DAILY_LOGIN_REWARD}
                </span>
                <span className="text-[11px] font-medium inline-flex items-center gap-1">
                  {isClaimedInCycle ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <Check className="w-3 h-3" />
                      <span>সংগৃহীত</span>
                    </span>
                  ) : isTodayTarget ? (
                    <span className="text-amber-300">আজকের পুরস্কার</span>
                  ) : (
                    <span className="text-slate-500">অপেক্ষমাণ</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 24 Casino Games Grid with Category Filter */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-xl font-semibold text-white">গেম টেবিল ও আর্কেড সমূহ (২৪টি)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              যেকোনো গেম নির্বাচন করে ভার্চুয়াল কয়েনে খেলা শুরু করুন
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveCategory(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === tab.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-[#111923] border border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {visibleTables.map((table) => (
            <button
              key={table.id}
              type="button"
              disabled={Boolean(table.disabled)}
              onClick={() => {
                if (!table.disabled) onSelectGame(table.id);
              }}
              className={`group text-center rounded-xl border bg-[#111923] p-3.5 transition-all duration-150 flex flex-col justify-between gap-3 ${
                table.disabled
                  ? 'border-slate-800/70 opacity-50 cursor-not-allowed'
                  : table.id === 'super-ace'
                    ? 'border-amber-500/45 hover:bg-[#15202D] hover:border-amber-400/80 cursor-pointer'
                    : 'border-slate-800 hover:bg-[#15202D] hover:border-slate-700 cursor-pointer'
              }`}
            >
              {renderGameProfileArt(table)}

              <div className="space-y-1 px-1">
                <h3
                  className={`text-sm sm:text-base font-semibold leading-snug transition-colors ${
                    table.disabled ? 'text-slate-400' : 'text-white group-hover:text-amber-300'
                  }`}
                >
                  {table.title}
                </h3>
                <p
                  className={`text-[11px] leading-tight ${
                    table.disabled ? 'text-slate-500' : 'text-amber-400/90'
                  }`}
                >
                  {table.disabled ? 'আপাতত অফ আছে' : table.payoutInfo}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Ledger Table */}
      <section className="rounded-xl border border-slate-800 bg-[#111923] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <History className="w-4 h-4 text-slate-400" />
            <h2 className="text-base font-semibold text-white">সাম্প্রতিক খেলার হিসাব</h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            সর্বশেষ {ledger.length} টি এন্ট্রি
          </span>
        </div>

        {ledger.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-400">
            এখনো কোনো খেলা হয়নি। উপরের যেকোনো টেবিলে ক্লিক করে প্রথম বাজি ধরুন।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0B1218] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-6 py-3 font-medium">গেম</th>
                  <th className="px-6 py-3 font-medium">বিবরণ</th>
                  <th className="px-6 py-3 font-medium text-right">বাজি</th>
                  <th className="px-6 py-3 font-medium text-right">ফলাফল (নিট)</th>
                  <th className="px-6 py-3 font-medium text-right">সময়</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {ledger.slice(0, 10).map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-6 py-3 font-medium text-slate-200 whitespace-nowrap">
                      {entry.game}
                    </td>
                    <td className="px-6 py-3 text-slate-300">{entry.summary}</td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-300">
                      {entry.bet > 0 ? formatChips(entry.bet) : '—'}
                    </td>
                    <td
                      className={`px-6 py-3 text-right font-mono tabular-nums font-medium ${
                        entry.net > 0
                          ? 'text-emerald-400'
                          : entry.net < 0
                            ? 'text-rose-400'
                            : 'text-slate-300'
                      }`}
                    >
                      {formatSignedChips(entry.net)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-xs text-slate-400 whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
