import type { DailyClaimState } from '@/types/market';

export const CLAIM_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const DAILY_CLAIM_BONUS = 100_000;
export const DAILY_CLAIM_TOTAL_DAYS = 7;

export interface ClaimInput {
  count: number;
  lastClaimAt: string | null;
  now?: number;
}

/**
 * Menghitung status klaim dari `last_daily_claim_at` — satu sumber kebenaran.
 * Tombol dinonaktifkan selama remainingMs > 0 atau kuota 7 hari habis.
 */
export function computeClaimState(input: ClaimInput): DailyClaimState {
  const now = input.now ?? Date.now();
  const count = Math.max(0, Number(input.count) || 0);
  const last = input.lastClaimAt ? Date.parse(input.lastClaimAt) : NaN;
  const hasLast = Number.isFinite(last);

  const nextClaimAt = hasLast ? last + CLAIM_COOLDOWN_MS : null;
  const remainingMs = nextClaimAt ? Math.max(0, nextClaimAt - now) : 0;
  const quotaLeft = count < DAILY_CLAIM_TOTAL_DAYS;

  return {
    count,
    lastClaimAt: input.lastClaimAt,
    nextClaimAt,
    remainingMs,
    available: quotaLeft && remainingMs === 0,
    totalDays: DAILY_CLAIM_TOTAL_DAYS,
  };
}

/** Format hitung mundur "05:12:47" (jam:menit:detik). */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

export interface ClaimRpcResult {
  ok?: boolean;
  message?: string;
  cash_balance?: number | string;
  daily_claims_count?: number;
  last_daily_claim_at?: string;
  next_claim_at?: string;
  seconds_remaining?: number;
}

/** Menormalkan respons jsonb RPC claim_daily_bonus. */
export function parseClaimResponse(raw: unknown): ClaimRpcResult {
  if (!raw || typeof raw !== 'object') return { ok: false };
  return raw as ClaimRpcResult;
}
