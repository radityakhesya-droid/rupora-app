import type { SupabaseClient } from '@supabase/supabase-js';
import type { PortfolioHolding, UserProfile } from '@/types/market';

/** Email satu-satunya yang boleh menjadi admin bila kolom role belum diisi. */
export const ADMIN_EMAIL = 'radityakhesya@gmail.com';

export interface ProfileRow {
  id: string;
  full_name: string | null;
  avatar_initials: string | null;
  email: string | null;
  cash_balance: number | string | null;
  role: string | null;
  rank_name: string | null;
  rank_level: number | null;
  daily_claims_count: number | null;
  last_daily_claim_at: string | null;
}

export function initialsOf(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'RP'
  );
}

/**
 * Admin ditentukan HANYA dari baris profil milik user itu sendiri.
 * Tidak ada pembacaan state global, tidak ada default admin.
 */
export function isAdminProfile(row: ProfileRow | null, email: string | null): boolean {
  if (!row) return false;
  const mail = (row.email || email || '').toLowerCase();
  return row.role === 'admin' || mail === ADMIN_EMAIL;
}

export function mapProfile(row: ProfileRow, email: string | null): UserProfile {
  const name = row.full_name || (email ? email.split('@')[0] : 'Trader');
  const admin = isAdminProfile(row, email);
  const rankName = row.rank_name || (admin ? 'Overlord' : 'Pemula');
  return {
    id: row.id,
    name,
    email: row.email || email || '',
    accountType: `${rankName} • ${admin ? 'Admin' : 'Trader'}`,
    avatarInitials: row.avatar_initials || initialsOf(name),
    isAdmin: admin,
    rankName,
    rankLevel: Number(row.rank_level) || 0,
    cashBalance: Number(row.cash_balance) || 0,
  };
}

export async function fetchProfile(
  supabase: SupabaseClient,
  userId: string,
  email: string | null
): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, full_name, avatar_initials, email, cash_balance, role, rank_name, rank_level, daily_claims_count, last_daily_claim_at'
    )
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return mapProfile(data as ProfileRow, email);
}

/** Membuat baris profil bila trigger handle_new_user belum terpasang. */
export async function ensureProfile(
  supabase: SupabaseClient,
  userId: string,
  email: string | null,
  name: string
): Promise<UserProfile> {
  const existing = await fetchProfile(supabase, userId, email);
  if (existing) return existing;

  const row = {
    id: userId,
    full_name: name || (email ? email.split('@')[0] : 'Trader'),
    email,
    avatar_initials: initialsOf(name || email || 'RP'),
    cash_balance: 5_000_000,
    role: (email || '').toLowerCase() === ADMIN_EMAIL ? 'admin' : 'user',
    rank_name: (email || '').toLowerCase() === ADMIN_EMAIL ? 'Overlord' : 'Pemula',
    rank_level: 0,
    daily_claims_count: 0,
  };

  const { data, error } = await supabase
    .from('profiles')
    .upsert(row, { onConflict: 'id' })
    .select(
      'id, full_name, avatar_initials, email, cash_balance, role, rank_name, rank_level, daily_claims_count, last_daily_claim_at'
    )
    .single();

  if (error || !data) {
    // Tetap kembalikan profil sintetis agar UI tidak blank saat RLS menolak.
    return mapProfile({ ...row, last_daily_claim_at: null } as ProfileRow, email);
  }
  return mapProfile(data as ProfileRow, email);
}

export async function fetchHoldings(
  supabase: SupabaseClient,
  userId: string
): Promise<PortfolioHolding[] | null> {
  const { data, error } = await supabase
    .from('holdings')
    .select('ticker, name, category, quantity, avg_price')
    .eq('user_id', userId)
    .order('ticker', { ascending: true });

  // null = tabel belum ada / RLS menolak → pemanggil pakai cache lokal.
  // [] = query sukses dan user memang tidak punya holding.
  if (error || !data) return null;
  return (data as { ticker: string; name: string | null; category: string | null; quantity: number | string; avg_price: number | string }[])
    .map((row) => ({
      ticker: row.ticker,
      name: row.name || row.ticker,
      category: (row.category as PortfolioHolding['category']) || 'Saham',
      quantity: Number(row.quantity) || 0,
      avgPrice: Number(row.avg_price) || 0,
    }))
    .filter((h) => h.quantity > 0);
}

export async function upsertHolding(
  supabase: SupabaseClient,
  userId: string,
  holding: PortfolioHolding
): Promise<void> {
  await supabase.from('holdings').upsert(
    {
      user_id: userId,
      ticker: holding.ticker,
      name: holding.name,
      category: holding.category,
      quantity: holding.quantity,
      avg_price: holding.avgPrice,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,ticker' }
  );
}

export async function deleteHolding(
  supabase: SupabaseClient,
  userId: string,
  ticker: string
): Promise<void> {
  await supabase.from('holdings').delete().eq('user_id', userId).eq('ticker', ticker);
}

export async function fetchWatchlist(
  supabase: SupabaseClient,
  userId: string
): Promise<string[] | null> {
  const { data, error } = await supabase
    .from('watchlist')
    .select('ticker')
    .eq('user_id', userId);
  if (error || !data) return null;
  return (data as { ticker: string }[]).map((r) => r.ticker);
}

export async function addWatchlistTicker(
  supabase: SupabaseClient,
  userId: string,
  ticker: string
): Promise<void> {
  await supabase
    .from('watchlist')
    .upsert({ user_id: userId, ticker }, { onConflict: 'user_id,ticker' });
}

export async function removeWatchlistTicker(
  supabase: SupabaseClient,
  userId: string,
  ticker: string
): Promise<void> {
  await supabase.from('watchlist').delete().eq('user_id', userId).eq('ticker', ticker);
}

export interface TradeLogInput {
  ticker: string;
  side: 'BUY' | 'SELL';
  price: number;
  quantity: number;
  realizedPL: number;
}

export async function insertTradeLog(
  supabase: SupabaseClient,
  userId: string,
  trade: TradeLogInput
): Promise<void> {
  await supabase.from('trade_logs').insert({
    user_id: userId,
    ticker: trade.ticker,
    side: trade.side,
    price: trade.price,
    quantity: trade.quantity,
    realized_pl: trade.realizedPL,
  });
}

export async function insertTradeLogs(
  supabase: SupabaseClient,
  userId: string,
  trades: TradeLogInput[]
): Promise<void> {
  if (trades.length === 0) return;
  await supabase.from('trade_logs').insert(
    trades.map((trade) => ({
      user_id: userId,
      ticker: trade.ticker,
      side: trade.side,
      price: trade.price,
      quantity: trade.quantity,
      realized_pl: trade.realizedPL,
    }))
  );
}

export async function updateCashBalance(
  supabase: SupabaseClient,
  userId: string,
  cashBalance: number
): Promise<void> {
  await supabase
    .from('profiles')
    .update({ cash_balance: cashBalance, updated_at: new Date().toISOString() })
    .eq('id', userId);
}

export async function updateProfileRow(
  supabase: SupabaseClient,
  userId: string,
  patch: { full_name?: string; avatar_initials?: string; rank_name?: string; rank_level?: number }
): Promise<void> {
  await supabase
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', userId);
}
