import {
  CheckCircle2,
  Coins,
  Lock,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {formatChips} from '../utils/formatters';

interface AdminPlayersModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PlayerOverviewRow {
  id: string;
  name: string;
  username: string;
  balance: number;
  vaultBalance: number;
  totalCoins: number;
  totalGames: number;
  totalWins: number;
  biggestWin: number;
  isOnline: boolean;
  lastSeenAgoSec: number;
  createdAt: string;
}

interface PlayersDashboardData {
  totalRegistered: number;
  activeLoggedIn: number;
  activeGuests: number;
  activeNow: number;
  totalCoinsAcrossPlayers: number;
  players: PlayerOverviewRow[];
}

export function AdminPlayersModal({isOpen, onClose}: AdminPlayersModalProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [feedback, setFeedback] = useState<{tone: 'success' | 'error'; text: string} | null>(null);
  const [data, setData] = useState<PlayersDashboardData | null>(null);

  const checkAdminStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/status');
      if (res.ok) {
        const json = (await res.json()) as {configured: boolean};
        setConfigured(json.configured);
      }
    } catch {
      setConfigured(true);
    }
  }, []);

  const fetchPlayers = useCallback(async (token: string) => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/admin/players', {
        headers: {Authorization: `Bearer ${token}`},
      });
      if (res.status === 401) {
        setAdminToken(null);
        setData(null);
        setFeedback({tone: 'error', text: 'সেশন শেষ হয়েছে। আবার অ্যাডমিন পাসকোড দিন।'});
        return;
      }
      if (!res.ok) {
        setFeedback({tone: 'error', text: 'প্লেয়ার তালিকা লোড করতে সমস্যা হয়েছে।'});
        return;
      }
      const json = (await res.json()) as PlayersDashboardData;
      setData(json);
    } catch {
      setFeedback({tone: 'error', text: 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি।'});
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    checkAdminStatus();
    if (adminToken) {
      fetchPlayers(adminToken);
    }
  }, [isOpen, adminToken, checkAdminStatus, fetchPlayers]);

  useEffect(() => {
    if (!isOpen || !adminToken) return;
    const timer = window.setInterval(() => {
      fetchPlayers(adminToken);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isOpen, adminToken, fetchPlayers]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (configured === false) {
      if (passcode.trim().length < 4) {
        setFeedback({tone: 'error', text: 'কমপক্ষে ৪ অক্ষরের অ্যাডমিন পাসকোড দিন।'});
        return;
      }
      if (passcode !== confirmPasscode) {
        setFeedback({tone: 'error', text: 'পাসকোড দুটি মেলেনি।'});
        return;
      }

      setSubmitting(true);
      try {
        const res = await fetch('/api/admin/claim', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({passcode: passcode.trim()}),
        });
        const json = (await res.json()) as {token?: string; error?: string};
        if (!res.ok || !json.token) {
          setFeedback({
            tone: 'error',
            text: json.error || 'অ্যাডমিন পাসকোড সেট করা যায়নি।',
          });
          await checkAdminStatus();
          return;
        }
        setConfigured(true);
        setAdminToken(json.token);
        setPasscode('');
        setConfirmPasscode('');
        setFeedback({tone: 'success', text: 'অ্যাডমিন পাসকোড সফলভাবে সেট হয়েছে!'});
      } catch {
        setFeedback({tone: 'error', text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।'});
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!passcode.trim()) {
      setFeedback({tone: 'error', text: 'অ্যাডমিন পাসকোড লিখুন।'});
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({passcode: passcode.trim()}),
      });
      const json = (await res.json()) as {token?: string; error?: string};
      if (!res.ok || !json.token) {
        setFeedback({tone: 'error', text: json.error || 'ভুল অ্যাডমিন পাসকোড!'});
        return;
      }
      setAdminToken(json.token);
      setPasscode('');
      setFeedback(null);
    } catch {
      setFeedback({tone: 'error', text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।'});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-players-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0F1722] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-400" />
            <div>
              <h2 id="admin-players-title" className="text-lg sm:text-xl font-bold text-white">
                অ্যাপের প্লেয়ার ও কয়েন ড্যাশবোর্ড
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                কতজন খেলছেন ও কার কাছে কত কয়েন আছে তা লাইভ দেখুন (টাকা ছাড়াই ভার্চুয়াল কয়েন)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {adminToken && (
              <>
                <button
                  type="button"
                  onClick={() => fetchPlayers(adminToken)}
                  disabled={loadingList}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  <span>রিফ্রেশ</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminToken(null);
                    setData(null);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-500/40 bg-rose-950/30 hover:bg-rose-950/50 text-xs text-rose-300 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>লক</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {feedback && (
            <div
              className={`rounded-lg border px-4 py-3 text-xs sm:text-sm flex items-center gap-2 ${
                feedback.tone === 'success'
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {!adminToken ? (
            <form onSubmit={handleAuthSubmit} noValidate className="max-w-md mx-auto space-y-4 py-4">
              <div className="p-4 rounded-xl bg-[#0B1218] border border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
                  <Lock className="w-4 h-4" />
                  <span>
                    {configured === false
                      ? 'প্রথমবার অ্যাডমিন পাসকোড সেট করুন'
                      : 'প্লেয়ার তালিকা দেখতে অ্যাডমিন পাসকোড দিন'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {configured === false
                    ? 'অন্যান্য প্লেয়ারদের কয়েন ও লাইভ তথ্য নিরাপদ রাখতে আপনার পছন্দমতো একটি পাসকোড সেট করুন।'
                    : 'আপনার নির্ধারিত অ্যাডমিন পাসকোড দিয়ে সকল প্লেয়ারের নাম, অবস্থা ও কয়েন ব্যালেন্স দেখুন।'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="admin-passcode" className="block text-xs font-medium text-slate-300">
                  অ্যাডমিন পাসকোড
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="কমপক্ষে ৪ অক্ষর"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1218] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              {configured === false && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-passcode-confirm"
                    className="block text-xs font-medium text-slate-300"
                  >
                    পাসকোড নিশ্চিত করুন
                  </label>
                  <input
                    id="admin-passcode-confirm"
                    type="password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="পুনরায় পাসকোড লিখুন"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1218] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || configured === null}
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                {submitting
                  ? 'যাচাই হচ্ছে...'
                  : configured === false
                    ? 'পাসকোড সেট করে ড্যাশবোর্ড খুলুন'
                    : 'ড্যাশবোর্ড খুলুন'}
              </button>
            </form>
          ) : (
            <div className="space-y-6">
              {/* Summary Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-[#0B1218] border border-slate-800">
                  <p className="text-xs text-slate-400">মোট নিবন্ধিত প্লেয়ার</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-white">
                    {data ? data.totalRegistered : 0} জন
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[#0B1218] border border-emerald-500/35">
                  <p className="text-xs text-slate-400">এখন খেলছেন (অনলাইন)</p>
                  <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
                    {data ? data.activeNow : 0} জন
                  </p>
                  {data && (
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      লগইন: {data.activeLoggedIn} · অতিথি: {data.activeGuests}
                    </p>
                  )}
                </div>
                <div className="p-4 rounded-xl bg-[#0B1218] border border-amber-500/35 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400">সব প্লেয়ারের মোট কয়েন</p>
                    <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-400">
                      {data ? formatChips(data.totalCoinsAcrossPlayers) : '0'}
                    </p>
                  </div>
                  <Coins className="w-6 h-6 text-amber-400/80" />
                </div>
              </div>

              {/* Players Table */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1218] overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">প্লেয়ার ও কয়েন তালিকা</h3>
                  <span className="text-xs text-slate-400">প্রতি ৫ সেকেন্ডে অটো আপডেট</span>
                </div>

                {!data || data.players.length === 0 ? (
                  <div className="px-6 py-10 text-center text-sm text-slate-400">
                    এখনো কোনো প্লেয়ার রেজিস্ট্রেশন করেননি। প্লেয়াররা রেজিস্ট্রেশন করলে তাদের নাম ও কয়েন এখানে দেখা যাবে।
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead className="bg-[#111923] text-xs text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="px-4 py-3 font-medium">প্লেয়ার</th>
                          <th className="px-4 py-3 font-medium">অবস্থা</th>
                          <th className="px-4 py-3 font-medium text-right">গেমিং কয়েন</th>
                          <th className="px-4 py-3 font-medium text-right">ভল্ট কয়েন</th>
                          <th className="px-4 py-3 font-medium text-right">মোট কয়েন</th>
                          <th className="px-4 py-3 font-medium text-right">খেলা / সেরা জয়</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {data.players.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-800/30">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{p.name}</div>
                              <div className="text-[11px] font-mono text-slate-400">
                                @{p.username}
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {p.isOnline ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                  <span>খেলছেন</span>
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 font-mono">
                                  অফলাইন ({p.lastSeenAgoSec < 60
                                    ? `${p.lastSeenAgoSec}s`
                                    : `${Math.floor(p.lastSeenAgoSec / 60)}m`}{' '}
                                  আগে)
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-300 font-semibold">
                              {formatChips(p.balance)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-300">
                              {formatChips(p.vaultBalance)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-white font-bold">
                              {formatChips(p.totalCoins)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-300">
                              {p.totalGames} · {formatChips(p.biggestWin)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-2 text-xs text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  সমস্ত তথ্য কেবল ভার্চুয়াল কয়েনের হিসাব — কোনো আসল টাকা বা আর্থিক লেনদেন যুক্ত নয়।
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
