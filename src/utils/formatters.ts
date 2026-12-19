export const INITIAL_CHIPS = 5000;
export const REFILL_AMOUNT = 2500;
export const DAILY_LOGIN_REWARD = 15;

export function formatChips(amount: number): string {
  const rounded = Math.round(amount);
  return rounded.toLocaleString('en-US');
}

export function formatSignedChips(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded > 0) return `+${rounded.toLocaleString('en-US')}`;
  if (rounded < 0) return `-${Math.abs(rounded).toLocaleString('en-US')}`;
  return '0';
}

export function formatTimeLabel(date: Date = new Date()): string {
  return date.toLocaleTimeString('bn-BD', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date: Date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}
