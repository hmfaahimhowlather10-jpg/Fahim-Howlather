export type GameRoute =
  | 'lobby'
  | 'super-ace'
  | 'chicken-road'
  | 'car-race'
  | 'sniper-shot'
  | 'bullet-chamber'
  | 'penalty-kick'
  | 'pinball-bounce'
  | 'moto-drift'
  | 'tower-climb'
  | 'hi-lo'
  | 'limbo'
  | 'blackjack'
  | 'roulette'
  | 'slots'
  | 'dice'
  | 'crash'
  | 'aviator-x'
  | 'sky-rider'
  | 'jet-rocket'
  | 'mines'
  | 'plinko'
  | 'wheel'
  | 'keno'
  | 'teen-patti';

export type Suit = '♠' | '♥' | '♦' | '♣';

export type Rank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K';

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
  faceDown?: boolean;
}

export type CasinoGameName =
  | 'সুপার এইস'
  | 'চিকেন রোড'
  | 'টার্বো কার রেস'
  | 'টার্গেট শ্যুটার'
  | 'বুলেট চেম্বার'
  | 'গোল্ডেন পেনাল্টি'
  | 'নিয়ন পিনবল'
  | 'নাইট্রো ড্রিফট'
  | 'ট্রেজার টাওয়ার'
  | 'হাই-লো কার্ড'
  | 'লিম্বো টার্গেট'
  | 'ব্ল্যাকজ্যাক ২১'
  | 'ইউরোপীয় রুলেট'
  | 'স্লট ৭৭৭'
  | 'হাই-লো ডাইস'
  | 'স্কাই ক্র্যাশ'
  | 'অ্যাভিয়েটর ডুয়াল'
  | 'স্কাই রাইডার'
  | 'জেট রকেট টার্বো'
  | 'গোল্ড মাইনস'
  | 'প্লাঙ্কো ড্রপ'
  | 'ফরচুন হুইল'
  | 'লাকি কেনো'
  | 'তিন পাত্তি';

export interface LedgerEntry {
  id: string;
  game: CasinoGameName | 'কয়েন রিফিল' | 'ডিপোজিট' | 'উত্তোলন' | 'দৈনিক বোনাস';
  summary: string;
  bet: number;
  payout: number;
  net: number;
  timestamp: string;
}

export interface DailyLoginState {
  lastClaimDate: string | null;
  streak: number;
  totalDaysClaimed: number;
}

export interface CashierRecord {
  id: string;
  reference: string;
  type: 'deposit' | 'withdraw';
  channel: string;
  amount: number;
  timestamp: string;
}

export interface CasinoStats {
  totalGames: number;
  totalWins: number;
  biggestWin: number;
  totalWagered: number;
}

export interface PlayerWalletSnapshot {
  balance: number;
  vaultBalance: number;
  cashierHistory: CashierRecord[];
  stats: CasinoStats;
  ledger: LedgerEntry[];
  dailyLogin: DailyLoginState;
}

export interface StoredUserAccount {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  createdAt: string;
  snapshot: PlayerWalletSnapshot;
}
