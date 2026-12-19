import crypto from 'crypto';
import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'players-store.json');

interface WalletSnapshot {
  balance: number;
  vaultBalance: number;
  cashierHistory: Array<{
    id: string;
    reference: string;
    type: 'deposit' | 'withdraw';
    channel: string;
    amount: number;
    timestamp: string;
  }>;
  stats: {
    totalGames: number;
    totalWins: number;
    biggestWin: number;
    totalWagered: number;
  };
  ledger: Array<{
    id: string;
    game: string;
    summary: string;
    bet: number;
    payout: number;
    net: number;
    timestamp: string;
  }>;
  dailyLogin: {
    lastClaimDate: string | null;
    streak: number;
    totalDaysClaimed: number;
  };
}

interface ServerUserRecord {
  id: string;
  name: string;
  username: string;
  passwordHash: string;
  createdAt: string;
  lastSeenAt: number;
  snapshot: WalletSnapshot;
}

interface StoreData {
  adminPasswordHash: string | null;
  users: ServerUserRecord[];
}

interface SessionPayload {
  role: 'player' | 'admin';
  userId?: string;
  username?: string;
  exp: number;
}

const DEFAULT_SNAPSHOT = (): WalletSnapshot => ({
  balance: 2500,
  vaultBalance: 0,
  cashierHistory: [],
  stats: {totalGames: 0, totalWins: 0, biggestWin: 0, totalWagered: 0},
  ledger: [],
  dailyLogin: {lastClaimDate: null, streak: 0, totalDaysClaimed: 0},
});

const guestPresence = new Map<string, number>();

function ensureStoreDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
}

function readStore(): StoreData {
  ensureStoreDir();
  if (!fs.existsSync(STORE_FILE)) {
    const initial: StoreData = {adminPasswordHash: null, users: []};
    fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      adminPasswordHash:
        typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
      users: Array.isArray(parsed.users) ? parsed.users : [],
    };
  } catch {
    return {adminPasswordHash: null, users: []};
  }
}

function writeStore(data: StoreData): void {
  ensureStoreDir();
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const candidate = crypto.scryptSync(plain, salt, 64);
  const existing = Buffer.from(hexHash, 'hex');
  if (candidate.length !== existing.length) return false;
  return crypto.timingSafeEqual(candidate, existing);
}

function verifyEnvPasscode(plain: string, envPasscode: string): boolean {
  const a = Buffer.from(plain, 'utf8');
  const b = Buffer.from(envPasscode, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signToken(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(body)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearer(req: express.Request): SessionPayload | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  return verifyToken(token);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(val)));
}

function sanitizeSnapshot(raw: unknown): WalletSnapshot {
  const def = DEFAULT_SNAPSHOT();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const rawStats =
    obj.stats && typeof obj.stats === 'object'
      ? (obj.stats as Record<string, unknown>)
      : {};
  const rawDaily =
    obj.dailyLogin && typeof obj.dailyLogin === 'object'
      ? (obj.dailyLogin as Record<string, unknown>)
      : {};

  return {
    balance: clampInt(obj.balance, 0, 100_000_000, def.balance),
    vaultBalance: clampInt(obj.vaultBalance, 0, 100_000_000, def.vaultBalance),
    cashierHistory: Array.isArray(obj.cashierHistory)
      ? (obj.cashierHistory.slice(0, 30) as WalletSnapshot['cashierHistory'])
      : [],
    stats: {
      totalGames: clampInt(rawStats.totalGames, 0, 10_000_000, 0),
      totalWins: clampInt(rawStats.totalWins, 0, 10_000_000, 0),
      biggestWin: clampInt(rawStats.biggestWin, 0, 100_000_000, 0),
      totalWagered: clampInt(rawStats.totalWagered, 0, 1_000_000_000, 0),
    },
    ledger: Array.isArray(obj.ledger)
      ? (obj.ledger.slice(0, 30) as WalletSnapshot['ledger'])
      : [],
    dailyLogin: {
      lastClaimDate:
        typeof rawDaily.lastClaimDate === 'string'
          ? rawDaily.lastClaimDate.slice(0, 20)
          : null,
      streak: clampInt(rawDaily.streak, 0, 10_000, 0),
      totalDaysClaimed: clampInt(rawDaily.totalDaysClaimed, 0, 10_000, 0),
    },
  };
}

function pruneGuests(now: number): void {
  for (const [key, seenAt] of guestPresence.entries()) {
    if (now - seenAt > 90_000) {
      guestPresence.delete(key);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '256kb'}));

  // Public aggregate stats & optional guest heartbeat (no PII exposed)
  app.get('/api/stats/summary', (req, res) => {
    const now = Date.now();
    const clientId =
      typeof req.query.clientId === 'string' ? req.query.clientId.trim() : '';
    const isLogged = req.query.loggedIn === '1';

    if (clientId && /^[a-zA-Z0-9_-]{4,48}$/.test(clientId)) {
      if (isLogged) {
        guestPresence.delete(clientId);
      } else {
        guestPresence.set(clientId, now);
      }
    }
    pruneGuests(now);

    const store = readStore();
    const activeLoggedIn = store.users.filter((u) => now - u.lastSeenAt < 90_000).length;
    const totalCoinsAcrossPlayers = store.users.reduce(
      (sum, u) => sum + u.snapshot.balance + u.snapshot.vaultBalance,
      0
    );

    res.json({
      totalRegistered: store.users.length,
      activeLoggedIn,
      activeGuests: guestPresence.size,
      activeNow: activeLoggedIn + guestPresence.size,
      totalCoinsAcrossPlayers,
    });
  });

  // Register a new virtual-coin player account
  app.post('/api/auth/register', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (name.length < 2 || name.length > 60) {
      res.status(400).json({error: 'নাম ২ থেকে ৬০ অক্ষরের মধ্যে হতে হবে।'});
      return;
    }
    if (username.length < 3 || username.length > 40) {
      res.status(400).json({error: 'ইউজারনেম বা মোবাইল ৩ থেকে ৪০ অক্ষরের হতে হবে।'});
      return;
    }
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।'});
      return;
    }

    const store = readStore();
    if (store.users.some((u) => u.username === username)) {
      res.status(409).json({error: 'এই ইউজারনেম বা মোবাইল নম্বরটি ইতিমধ্যেই নিবন্ধিত।'});
      return;
    }

    const now = Date.now();
    const newUser: ServerUserRecord = {
      id: `usr-${now}-${crypto.randomBytes(3).toString('hex')}`,
      name,
      username,
      passwordHash: hashSecret(password),
      createdAt: new Date(now).toISOString(),
      lastSeenAt: now,
      snapshot: body.initialSnapshot
        ? sanitizeSnapshot(body.initialSnapshot)
        : DEFAULT_SNAPSHOT(),
    };

    store.users.push(newUser);
    writeStore(store);

    const token = signToken({
      role: 'player',
      userId: newUser.id,
      username: newUser.username,
      exp: now + 7 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        username: newUser.username,
        snapshot: newUser.snapshot,
      },
    });
  });

  // Login player account
  app.post('/api/auth/login', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({error: 'ইউজারনেম এবং পাসওয়ার্ড দিন।'});
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.username === username);
    if (!user || !verifySecret(password, user.passwordHash)) {
      res.status(401).json({error: 'ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়।'});
      return;
    }

    const now = Date.now();
    user.lastSeenAt = now;
    writeStore(store);

    const token = signToken({
      role: 'player',
      userId: user.id,
      username: user.username,
      exp: now + 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        snapshot: user.snapshot,
      },
    });
  });

  // Authenticated player wallet & activity sync
  app.post('/api/player/sync', (req, res) => {
    const payload = extractBearer(req);
    if (!payload || payload.role !== 'player' || !payload.userId) {
      res.status(401).json({error: 'অননুমোদিত অনুরোধ'});
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.id === payload.userId);
    if (!user) {
      res.status(404).json({error: 'প্লেয়ার পাওয়া যায়নি'});
      return;
    }

    user.lastSeenAt = Date.now();
    if (req.body && typeof req.body === 'object' && 'snapshot' in req.body) {
      user.snapshot = sanitizeSnapshot((req.body as {snapshot: unknown}).snapshot);
    }
    writeStore(store);

    res.json({ok: true});
  });

  // Authenticated player heartbeat
  app.post('/api/player/heartbeat', (req, res) => {
    const payload = extractBearer(req);
    if (!payload || payload.role !== 'player' || !payload.userId) {
      res.status(401).json({error: 'অননুমোদিত অনুরোধ'});
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.id === payload.userId);
    if (!user) {
      res.status(404).json({error: 'প্লেয়ার পাওয়া যায়নি'});
      return;
    }

    user.lastSeenAt = Date.now();
    writeStore(store);
    res.json({ok: true});
  });

  // Admin passcode status
  app.get('/api/admin/status', (_req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = readStore();
    res.json({
      configured: Boolean(envPass || store.adminPasswordHash),
      usesEnvSecret: Boolean(envPass),
    });
  });

  // First-run inline admin passcode claim (locks immediately once claimed or env set)
  app.post('/api/admin/claim', (req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = readStore();
    if (envPass || store.adminPasswordHash) {
      res.status(403).json({error: 'অ্যাডমিন পাসকোড ইতিমধ্যেই সেট করা আছে।'});
      return;
    }

    const passcode =
      req.body && typeof req.body.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({error: 'কমপক্ষে ৪ অক্ষরের পাসকোড দিন।'});
      return;
    }

    store.adminPasswordHash = hashSecret(passcode);
    writeStore(store);

    const token = signToken({
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.status(201).json({token});
  });

  // Admin login
  app.post('/api/admin/login', (req, res) => {
    const passcode =
      req.body && typeof req.body.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({error: 'অ্যাডমিন পাসকোড দিন।'});
      return;
    }

    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const store = readStore();

    let valid = false;
    if (envPass) {
      valid = verifyEnvPasscode(passcode, envPass);
    } else if (store.adminPasswordHash) {
      valid = verifySecret(passcode, store.adminPasswordHash);
    } else {
      res.status(400).json({error: 'প্রথমে অ্যাডমিন পাসকোড সেট করুন।'});
      return;
    }

    if (!valid) {
      res.status(401).json({error: 'ভুল অ্যাডমিন পাসকোড!'});
      return;
    }

    const token = signToken({
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.json({token});
  });

  // Protected Owner Players & Coins Monitor
  app.get('/api/admin/players', (req, res) => {
    const payload = extractBearer(req);
    if (!payload || payload.role !== 'admin') {
      res.status(401).json({error: 'অ্যাডমিন অনুমোদন প্রয়োজন'});
      return;
    }

    const now = Date.now();
    pruneGuests(now);
    const store = readStore();

    const players = [...store.users]
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .map((u) => {
        const isOnline = now - u.lastSeenAt < 90_000;
        return {
          id: u.id,
          name: u.name,
          username: u.username,
          balance: u.snapshot.balance,
          vaultBalance: u.snapshot.vaultBalance,
          totalCoins: u.snapshot.balance + u.snapshot.vaultBalance,
          totalGames: u.snapshot.stats.totalGames,
          totalWins: u.snapshot.stats.totalWins,
          biggestWin: u.snapshot.stats.biggestWin,
          isOnline,
          lastSeenAgoSec: Math.max(0, Math.floor((now - u.lastSeenAt) / 1000)),
          createdAt: u.createdAt,
        };
      });

    const activeLoggedIn = players.filter((p) => p.isOnline).length;
    const totalCoinsAcrossPlayers = players.reduce((s, p) => s + p.totalCoins, 0);

    res.json({
      totalRegistered: players.length,
      activeLoggedIn,
      activeGuests: guestPresence.size,
      activeNow: activeLoggedIn + guestPresence.size,
      totalCoinsAcrossPlayers,
      players,
    });
  });

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
