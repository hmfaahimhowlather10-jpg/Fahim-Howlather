import {ArrowDownLeft, ArrowUpRight, CheckCircle2, ShieldCheck, Vault, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {CashierRecord} from '../types/casino';
import {formatChips} from '../utils/formatters';
import {soundFx} from '../utils/soundFx';

interface CashierModalProps {
  isOpen: boolean;
  initialTab: 'deposit' | 'withdraw';
  balance: number;
  vaultBalance: number;
  history: CashierRecord[];
  onClose: () => void;
  onDeposit: (amount: number, source: 'pool' | 'vault') => {ok: boolean; message: string};
  onWithdraw: (amount: number) => {ok: boolean; message: string};
}

const DEPOSIT_PRESETS = [500, 1000, 2500, 5000];
const MIN_DEPOSIT = 100;
const MIN_WITHDRAW = 10;
const MAX_DEPOSIT = 50000;

export function CashierModal({
  isOpen,
  initialTab,
  balance,
  vaultBalance,
  history,
  onClose,
  onDeposit,
  onWithdraw,
}: CashierModalProps) {
  const [tab, setTab] = useState<'deposit' | 'withdraw'>(initialTab);
  const [depositAmount, setDepositAmount] = useState<string>('1000');
  const [depositSource, setDepositSource] = useState<'pool' | 'vault'>('pool');
  const [withdrawAmount, setWithdrawAmount] = useState<string>('500');
  const [feedback, setFeedback] = useState<{tone: 'success' | 'error'; text: string} | null>(null);
  const wasOpenRef = useRef<boolean>(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTab(initialTab);
      setFeedback(null);
      if (initialTab === 'withdraw') {
        setWithdrawAmount(balance > 0 ? String(Math.min(1000, balance)) : '');
      }
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialTab, balance]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.floor(Number(depositAmount));
    if (Number.isNaN(parsed) || parsed < MIN_DEPOSIT) {
      setFeedback({
        tone: 'error',
        text: `সর্বনিম্ন ${formatChips(MIN_DEPOSIT)} কয়েন ডিপোজিট করতে হবে।`,
      });
      return;
    }
    if (parsed > MAX_DEPOSIT) {
      setFeedback({
        tone: 'error',
        text: `একবারে সর্বোচ্চ ${formatChips(MAX_DEPOSIT)} কয়েন ডিপোজিট করা যাবে।`,
      });
      return;
    }

    const res = onDeposit(parsed, depositSource);
    if (res.ok) {
      soundFx.playWin();
      setFeedback({tone: 'success', text: res.message});
    } else {
      soundFx.playLose();
      setFeedback({tone: 'error', text: res.message});
    }
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.floor(Number(withdrawAmount));
    if (Number.isNaN(parsed) || parsed < MIN_WITHDRAW) {
      setFeedback({
        tone: 'error',
        text: `সর্বনিম্ন ${formatChips(MIN_WITHDRAW)} কয়েন উত্তোলন করতে হবে।`,
      });
      return;
    }

    const res = onWithdraw(parsed);
    if (res.ok) {
      soundFx.playChip();
      setFeedback({tone: 'success', text: res.message});
      const remaining = Math.max(0, balance - parsed);
      setWithdrawAmount(remaining >= MIN_WITHDRAW ? String(Math.min(parsed, remaining)) : '');
    } else {
      soundFx.playLose();
      setFeedback({tone: 'error', text: res.message});
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cashier-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-[#0F1722] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="cashier-modal-title" className="text-xl font-bold text-white">
              ভার্চুয়াল কয়েন ক্যাশিয়ার
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              খেলার কয়েন জমা (ডিপোজিট) এবং জিতে নেওয়া কয়েন ভল্টে উত্তোলন করুন
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ক্যাশিয়ার বন্ধ করুন"
            className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Balances Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#0B1218] border border-slate-800">
              <p className="text-xs text-slate-400">গেমিং ব্যালেন্স (খেলার জন্য)</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-400">
                {formatChips(balance)} <span className="text-xs font-sans text-slate-400">কয়েন</span>
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#0B1218] border border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">সঞ্চিত ভল্ট (উত্তোলিত)</p>
                <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-400">
                  {formatChips(vaultBalance)}{' '}
                  <span className="text-xs font-sans text-slate-400">কয়েন</span>
                </p>
              </div>
              <Vault className="w-6 h-6 text-emerald-400/80" />
            </div>
          </div>

          {/* Segmented Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B1218] border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setTab('deposit');
                setFeedback(null);
              }}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'deposit'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>ডিপোজিট (জমা)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('withdraw');
                setFeedback(null);
                setWithdrawAmount(balance > 0 ? String(Math.min(1000, balance)) : '');
              }}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'withdraw'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>উত্তোলন (ভল্টে নিন)</span>
            </button>
          </div>

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm flex items-center gap-2.5 ${
                feedback.tone === 'success'
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Deposit Form */}
          {tab === 'deposit' ? (
            <form onSubmit={handleDepositSubmit} noValidate className="space-y-5">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  উৎস নির্বাচন করুন
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setDepositSource('pool')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      depositSource === 'pool'
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-[#0B1218] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-sm font-semibold">ফ্রি ভার্চুয়াল পুল</div>
                    <div className="text-xs text-slate-400 mt-0.5">তাৎক্ষণিক ডেমো কয়েন যোগ করুন</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDepositSource('vault')}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      depositSource === 'vault'
                        ? 'bg-amber-500/15 border-amber-400 text-white'
                        : 'bg-[#0B1218] border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="text-sm font-semibold">সঞ্চিত ভল্ট থেকে আনুন</div>
                    <div className="text-xs font-mono tabular-nums text-emerald-400 mt-0.5">
                      উপলব্ধ: {formatChips(vaultBalance)} কয়েন
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="deposit-input" className="block text-xs font-medium text-slate-300">
                  ডিপোজিট পরিমাণ (সর্বনিম্ন ১০০ কয়েন)
                </label>
                <div className="flex flex-wrap gap-2">
                  {DEPOSIT_PRESETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDepositAmount(String(amt))}
                      className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                        depositAmount === String(amt)
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'bg-[#0B1218] border-slate-700 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      +{formatChips(amt)}
                    </button>
                  ))}
                </div>
                <input
                  id="deposit-input"
                  type="number"
                  step={1}
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B1218] px-4 py-2.5 text-base font-mono tabular-nums text-white focus:outline-none focus:border-amber-400"
                  placeholder="পরিমাণ লিখুন (যেমন: 1000)"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                ডিপোজিট নিশ্চিত করুন
              </button>
            </form>
          ) : (
            /* Withdraw Form */
            <form onSubmit={handleWithdrawSubmit} noValidate className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="withdraw-input" className="font-medium text-slate-300">
                    উত্তোলনের পরিমাণ (সর্বনিম্ন ১০ কয়েন)
                  </label>
                  <span className="text-slate-400 font-mono tabular-nums">
                    সর্বোচ্চ: {formatChips(balance)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    {label: '২৫%', val: Math.floor(balance * 0.25)},
                    {label: '৫০%', val: Math.floor(balance * 0.5)},
                    {label: '১,০০০', val: 1000},
                    {label: 'সব কয়েন', val: balance},
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={
                        balance < MIN_WITHDRAW ||
                        preset.val < MIN_WITHDRAW ||
                        preset.val > balance
                      }
                      onClick={() => setWithdrawAmount(String(preset.val))}
                      className="px-3.5 py-2 rounded-lg text-xs font-mono font-semibold border border-slate-700 bg-[#0B1218] hover:bg-slate-800 disabled:opacity-40 text-slate-200 transition-colors cursor-pointer disabled:cursor-not-allowed"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <input
                  id="withdraw-input"
                  type="number"
                  step={1}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-[#0B1218] px-4 py-2.5 text-base font-mono tabular-nums text-white focus:outline-none focus:border-emerald-400"
                  placeholder="উত্তোলনের পরিমাণ লিখুন"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-[#0B1218] border border-slate-800 text-xs text-slate-300 leading-relaxed">
                উত্তোলনকৃত কয়েন আপনার গেমিং ব্যালেন্স থেকে নিরাপদ <span className="text-emerald-400 font-semibold">সঞ্চিত ভল্টে</span> জমা হবে এবং যেকোনো সময় ডিপোজিট ট্যাব থেকে আবার খেলায় ফেরত আনা যাবে।
              </div>

              <button
                type="submit"
                disabled={balance < MIN_WITHDRAW}
                className="w-full py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold text-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                ভল্টে উত্তোলন নিশ্চিত করুন
              </button>
            </form>
          )}

          {/* Recent Cashier Transactions */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <h3 className="text-sm font-semibold text-white">সাম্প্রতিক ক্যাশিয়ার রিসিপ্ট</h3>
            {history.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                এখনো কোনো ডিপোজিট বা উত্তোলন হয়নি।
              </p>
            ) : (
              <div className="divide-y divide-slate-800/80 rounded-xl border border-slate-800 bg-[#0B1218] overflow-hidden">
                {history.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            item.type === 'deposit'
                              ? 'font-semibold text-amber-400'
                              : 'font-semibold text-emerald-400'
                          }
                        >
                          {item.type === 'deposit' ? 'ডিপোজিট' : 'উত্তোলন'}
                        </span>
                        <span className="text-slate-500" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-300">{item.channel}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {item.reference} · {item.timestamp}
                      </div>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-slate-100">
                      {item.type === 'deposit' ? '+' : '-'}
                      {formatChips(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 text-xs text-slate-400 pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              দ্রষ্টব্য: এটি ভার্চুয়াল কয়েন ক্যাশিয়ার — এখানে কোনো আসল টাকা, ব্যাংক কার্ড বা মোবাইল ব্যাংকিং লেনদেন হয় না।
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
