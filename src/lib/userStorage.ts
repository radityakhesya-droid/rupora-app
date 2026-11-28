import type { PortfolioHolding, NotificationItem } from '@/types/market';

/**
 * State per-akun di localStorage.
 *
 * Setiap key WAJIB memakai suffix user id. Key global lama (rupora_cash,
 * rupora_holdings, ...) adalah sumber bug "akun baru melihat saldo & portofolio
 * akun admin", jadi tidak boleh dipakai lagi.
 */

export interface PersistedTrade {
  id: string;
  ticker: string;
  side: 'BUY' | 'SELL';
  price: number;
  quantity: number;
  time: string;
  pointRatio: number;
  realizedPL?: number;
  createdAt?: string;
}

export interface UserScopedState {
  holdings: PortfolioHolding[];
  cashBalance: number;
  watchlist: string[];
  trades: PersistedTrade[];
  notifications: NotificationItem[];
  dailyClaimsCount: number;
  lastDailyClaimAt: string | null;
}

const PREFIX = 'rupora_state_v2_';

export const DEFAULT_WATCHLIST = ['BBCA', 'BBRI', 'NVDA', 'AAPL'];
export const STARTING_CASH = 5_000_000;

export function storageKey(userId: string): string {
  return `${PREFIX}${userId}`;
}

export function readUserState(userId: string): UserScopedState | null {
  if (typeof window === 'undefined' || !userId) return null;
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserScopedState>;
    return {
      holdings: Array.isArray(parsed.holdings) ? parsed.holdings : [],
      cashBalance:
        typeof parsed.cashBalance === 'number' && Number.isFinite(parsed.cashBalance)
          ? parsed.cashBalance
          : STARTING_CASH,
      watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : DEFAULT_WATCHLIST,
      trades: Array.isArray(parsed.trades) ? parsed.trades : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      dailyClaimsCount:
        typeof parsed.dailyClaimsCount === 'number' ? parsed.dailyClaimsCount : 0,
      lastDailyClaimAt:
        typeof parsed.lastDailyClaimAt === 'string' ? parsed.lastDailyClaimAt : null,
    };
  } catch {
    return null;
  }
}

export function writeUserState(userId: string, state: UserScopedState): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    // Storage penuh atau diblokir — state tetap hidup di memori.
  }
}

export function clearUserState(userId: string): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.removeItem(storageKey(userId));
  } catch {
    // abaikan
  }
}

/** Hapus key global warisan versi lama agar tidak bocor antar akun. */
export function purgeLegacyGlobalKeys(): void {
  if (typeof window === 'undefined') return;
  const legacy = [
    'rupora_cash',
    'rupora_holdings',
    'rupora_watchlist',
    'rupora_trades',
    'rupora_user',
    'rupora_session',
  ];
  try {
    legacy.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // abaikan
  }
}

export const SESSION_KEY = 'rupora_session_v2';
