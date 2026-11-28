export type AssetCategory = 'Saham' | 'Indeks' | 'ETF' | 'Komoditas' | 'Kripto';

export type PageRoute =
  | 'login'
  | 'signup'
  | 'home'
  | 'market'
  | 'stock-detail'
  | 'portfolio'
  | 'leaderboard'
  | 'watchlist'
  | 'notifications'
  | 'settings';

export interface AssetItem {
  ticker: string;
  name: string;
  category: AssetCategory;
  exchange: string;
  price: number;
  prevClose: number;
  volume: string;
  marketCap: string;
  peRatio: string;
  pbRatio: string;
  divYield: string;
  high52w: number;
  low52w: number;
  description: string;
  color: string;
  history: Record<string, number[]>;
}

export interface PortfolioHolding {
  ticker: string;
  name: string;
  category: 'Saham' | 'ETF' | 'Other assets';
  quantity: number;
  avgPrice: number;
}

export interface NotificationItem {
  id: string;
  type: 'market' | 'watchlist' | 'portfolio' | 'leaderboard' | 'system';
  title: string;
  message: string;
  time: string;
  unread: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  accountType: string;
  avatarInitials: string;
  isAdmin: boolean;
  rankName: string;
  rankLevel: number;
  cashBalance: number;
}

export interface DailyClaimState {
  /** Berapa kali bonus harian sudah diklaim. */
  count: number;
  /** ISO timestamp klaim terakhir (sumber kebenaran: kolom profiles.last_daily_claim_at). */
  lastClaimAt: string | null;
  /** Epoch ms kapan klaim berikutnya boleh dilakukan (null = bisa klaim sekarang). */
  nextClaimAt: number | null;
  /** Sisa waktu cooldown dalam ms; 0 berarti siap diklaim. */
  remainingMs: number;
  /** true hanya jika cooldown lewat dan kuota 7 hari belum habis. */
  available: boolean;
  totalDays: number;
}