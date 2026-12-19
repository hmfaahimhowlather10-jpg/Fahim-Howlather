import {CheckCircle2, LogIn, ShieldCheck, UserPlus, X} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {soundFx} from '../utils/soundFx';

interface AuthModalProps {
  isOpen: boolean;
  initialTab: 'login' | 'register';
  onClose: () => void;
  onLogin: (username: string, password: string) => Promise<{ok: boolean; message: string}>;
  onRegister: (
    name: string,
    username: string,
    password: string
  ) => Promise<{ok: boolean; message: string}>;
}

export function AuthModal({
  isOpen,
  initialTab,
  onClose,
  onLogin,
  onRegister,
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{tone: 'success' | 'error'; text: string} | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTab(initialTab);
      setFeedback(null);
      setPassword('');
      setConfirmPassword('');
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanUser = username.trim();

    if (tab === 'login') {
      if (!cleanUser || !password) {
        setFeedback({tone: 'error', text: 'ইউজারনেম/মোবাইল এবং পাসওয়ার্ড দিন।'});
        return;
      }
      setSubmitting(true);
      try {
        const res = await onLogin(cleanUser, password);
        if (res.ok) {
          soundFx.playWin();
          setFeedback({tone: 'success', text: res.message});
          window.setTimeout(() => onClose(), 550);
        } else {
          soundFx.playLose();
          setFeedback({tone: 'error', text: res.message});
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setFeedback({tone: 'error', text: 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।'});
      return;
    }
    if (cleanUser.length < 3) {
      setFeedback({
        tone: 'error',
        text: 'ইউজারনেম বা মোবাইল নম্বর কমপক্ষে ৩ অক্ষরের হতে হবে।',
      });
      return;
    }
    if (password.length < 4) {
      setFeedback({tone: 'error', text: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।'});
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({tone: 'error', text: 'পাসওয়ার্ড দুটি মেলেনি। আবার পরীক্ষা করুন।'});
      return;
    }

    setSubmitting(true);
    try {
      const res = await onRegister(cleanName, cleanUser, password);
      if (res.ok) {
        soundFx.playWin();
        setFeedback({tone: 'success', text: res.message});
        window.setTimeout(() => onClose(), 550);
      } else {
        soundFx.playLose();
        setFeedback({tone: 'error', text: res.message});
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0F1722] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold text-white">
              প্লেয়ার অ্যাকাউন্ট (টাকা ছাড়া)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              কোনো টাকা নয় — ভার্চুয়াল কয়েন ও খেলার হিসাব আলাদা প্রোফাইলে সেভ করুন
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 flex items-center justify-center text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0B1218] border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setFeedback(null);
              }}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'login'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>লগইন</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setFeedback(null);
              }}
              className={`inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'register'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>রেজিস্ট্রেশন</span>
            </button>
          </div>

          {feedback && (
            <div
              className={`rounded-lg border px-4 py-2.5 text-xs sm:text-sm flex items-center gap-2 ${
                feedback.tone === 'success'
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {tab === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-xs font-medium text-slate-300">
                  আপনার নাম
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: ফাহিম আহমেদ"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1218] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-username" className="block text-xs font-medium text-slate-300">
                ইউজারনেম বা মোবাইল নম্বর
              </label>
              <input
                id="auth-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="যেমন: fahim01 বা 017..."
                className="w-full rounded-lg border border-slate-700 bg-[#0B1218] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300">
                পাসওয়ার্ড
              </label>
              <input
                id="auth-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="কমপক্ষে ৪ অক্ষর"
                className="w-full rounded-lg border border-slate-700 bg-[#0B1218] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            {tab === 'register' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-medium text-slate-300"
                >
                  পাসওয়ার্ড নিশ্চিত করুন
                </label>
                <input
                  id="auth-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="পুনরায় পাসওয়ার্ড দিন"
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1218] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3 rounded-lg font-bold text-sm transition-colors cursor-pointer disabled:opacity-50 ${
                tab === 'login'
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {submitting
                ? 'অপেক্ষা করুন...'
                : tab === 'login'
                  ? 'লগইন করুন'
                  : 'নতুন অ্যাকাউন্ট তৈরি করুন'}
            </button>
          </form>

          <div className="flex items-start gap-2 text-xs text-slate-400 pt-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              কোনো আসল টাকা লাগে না—সার্ভারে আপনার কয়েন ও অ্যাকাউন্ট নিরাপদভাবে সংরক্ষিত থাকে।
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
