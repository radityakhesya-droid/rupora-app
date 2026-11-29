'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Crown, Flame, Gift, Medal, Send, ShieldCheck, TrendingDown, TrendingUp, Trophy } from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { formatIDR, pnlTextClass } from '@/utils/formatters';
import { getSupabaseClient } from '@/lib/supabase';
import { evaluateRankProgress, OVERLORD_RANK, RANK_TIERS } from '@/lib/ranks';

type PeriodTab = 'WEEKLY' | 'MONTHLY' | 'ALL';

interface TraderRank {
  id: string;
  name: string;
  initials: string;
  badge: string;
  profit: number;
  tradesCount: number;
  winRate: number;
  isCurrentUser?: boolean;
}

interface RpcLeaderboardRow {
  user_id: string;
  full_name: string;
  avatar_initials: string;
  total_profit: number | string;
  total_trades: number | string;
  win_rate: number | string;
}

const SEED_TRADERS: Record<PeriodTab, Omit<TraderRank, 'isCurrentUser'>[]> = {
  WEEKLY: [
    { id: 'u1', name: 'Naufal Ramadhan', initials: 'NR', badge: 'Gold • Scalper IDX', profit: 5400000, tradesCount: 14, winRate: 78.6 },
    { id: 'u2', name: 'Alya Putri', initials: 'AP', badge: 'Silver • Blue-Chip', profit: 3420000, tradesCount: 9, winRate: 77.8 },
    { id: 'u3', name: 'Dimas Prakoso', initials: 'DP', badge: 'Silver • Tech Swing', profit: 2190000, tradesCount: 7, winRate: 71.4 },
    { id: 'u4', name: 'Salsabila Zahra', initials: 'SZ', badge: 'Bronze • Dividend', profit: 1540000, tradesCount: 5, winRate: 80.0 },
    { id: 'u5', name: 'Rizky Mahendra', initials: 'RM', badge: 'Pemula • Momentum', profit: 980000, tradesCount: 6, winRate: 66.7 },
  ],
  MONTHLY: [
    { id: 'u2', name: 'Alya Putri', initials: 'AP', badge: 'Platinum • Blue-Chip', profit: 18750000, tradesCount: 34, winRate: 79.4 },
    { id: 'u1', name: 'Naufal Ramadhan', initials: 'NR', badge: 'Platinum • Scalper IDX', profit: 15420000, tradesCount: 52, winRate: 73.1 },
    { id: 'u6', name: 'Farhan Hidayat', initials: 'FH', badge: 'Platinum • Global Tech', profit: 11890000, tradesCount: 21, winRate: 76.2 },
    { id: 'u3', name: 'Dimas Prakoso', initials: 'DP', badge: 'Gold • Tech Swing', profit: 8640000, tradesCount: 27, winRate: 70.4 },
    { id: 'u4', name: 'Salsabila Zahra', initials: 'SZ', badge: 'Gold • Dividend', profit: 6320000, tradesCount: 18, winRate: 83.3 },
  ],
  ALL: [
    { id: 'u2', name: 'Alya Putri', initials: 'AP', badge: 'Raja Saham • Grandmaster', profit: 164200000, tradesCount: 128, winRate: 78.9 },
    { id: 'u6', name: 'Farhan Hidayat', initials: 'FH', badge: 'Diamond • Global Tech', profit: 51850000, tradesCount: 94, winRate: 75.5 },
    { id: 'u1', name: 'Naufal Ramadhan', initials: 'NR', badge: 'Diamond • Scalper IDX', profit: 43900000, tradesCount: 186, winRate: 71.5 },
    { id: 'u4', name: 'Salsabila Zahra', initials: 'SZ', badge: 'Platinum • Dividend', profit: 29450000, tradesCount: 74, winRate: 82.4 },
    { id: 'u3', name: 'Dimas Prakoso', initials: 'DP', badge: 'Platinum • Tech Swing', profit: 21700000, tradesCount: 89, winRate: 69.7 },
  ],
};

const CARD =
  'rounded-[24px] border border-[#E6EBF2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.03)] dark:border-white/10 dark:bg-[#17232F] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_10px_28px_-18px_rgba(0,0,0,0.9)]';

const MEDAL_TONE = [
  'from-[#F5C042] to-[#C98A16]',
  'from-[#D3DAE6] to-[#9AA7BA]',
  'from-[#DFA06A] to-[#B2723B]',
];

export function LeaderboardView() {
  const {
    user,
    trades,
    holdings,
    cashBalance,
    addCashBalance,
    showToast,
    dailyClaim,
    dailyClaimCountdown,
    claimingDaily,
    claimDailyReward,
  } = useRupora();
  const [period, setPeriod] = useState<PeriodTab>('ALL');
  const [dbRows, setDbRows] = useState<TraderRank[] | null>(null);

  // Hak admin HANYA dari profil user yang login (role='admin' atau email owner).
  const isAdmin = user.isAdmin;
  const [claimedRankLevels, setClaimedRankLevels] = useState<number[]>([]);

  const [mintAmount, setMintAmount] = useState(50000000);
  const [recipientName, setRecipientName] = useState('Alya Putri');
  const [sendAmount, setSendAmount] = useState(5000000);

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase
      .rpc('get_profit_leaderboard', { period_filter: period })
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data || data.length === 0) {
          setDbRows(null);
          return;
        }
        const mapped: TraderRank[] = (data as RpcLeaderboardRow[]).map((row) => ({
          id: row.user_id,
          name: row.full_name,
          initials: row.avatar_initials || 'RP',
          badge: 'Supabase Trader',
          profit: Number(row.total_profit) || 0,
          tradesCount: Number(row.total_trades) || 0,
          winRate: Number(row.win_rate) || 0,
          isCurrentUser: row.full_name === user.name,
        }));
        setDbRows(mapped);
      });

    return () => {
      active = false;
    };
  }, [period, user.name, trades.length, cashBalance]);

  const userStats = useMemo(() => {
    const sellTrades = trades.filter((t) => t.side === 'SELL');
    const totalProfit = sellTrades.reduce((sum, tr) => {
      if (typeof tr.realizedPL === 'number') return sum + tr.realizedPL;
      const h = holdings.find((item) => item.ticker === tr.ticker);
      return sum + (tr.price - (h?.avgPrice ?? tr.price)) * tr.quantity;
    }, 0);
    const wins = sellTrades.filter((tr) => (tr.realizedPL ?? 0) > 0).length;
    const winRate = sellTrades.length > 0 ? Math.round((wins / sellTrades.length) * 1000) / 10 : 0;
    return { totalProfit, tradesCount: sellTrades.length, winRate };
  }, [trades, holdings]);

  const maxClaimedLevel = claimedRankLevels.length > 0 ? Math.max(...claimedRankLevels) : 0;
  const rankInfo = useMemo(
    () => evaluateRankProgress(userStats.totalProfit, isAdmin, maxClaimedLevel),
    [userStats.totalProfit, isAdmin, maxClaimedLevel]
  );

  useEffect(() => {
    if (isAdmin) return;
    const unlocked = RANK_TIERS.filter(
      (t) => userStats.totalProfit >= t.minProfit && !claimedRankLevels.includes(t.level)
    );
    if (unlocked.length > 0) {
      const bonusSum = unlocked.reduce((acc, t) => acc + t.bonusCash, 0);
      const topUnlockedName = unlocked[unlocked.length - 1].name;
      setClaimedRankLevels((prev) => [...prev, ...unlocked.map((t) => t.level)]);
      addCashBalance(bonusSum, 'Bonus naik rank ' + topUnlockedName);
      showToast('Naik rank ke ' + topUnlockedName + '! Bonus +' + formatIDR(bonusSum));
    }
  }, [userStats.totalProfit, isAdmin, claimedRankLevels, addCashBalance, showToast]);

  const handleClaimDaily = async () => {
    // Cooldown 24 jam dijaga di context (guard ganda: UI + handler).
    if (!dailyClaim.available || claimingDaily) return;
    await claimDailyReward();
  };

  const handleAdminMint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || mintAmount <= 0) return;
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase.rpc('admin_mint_balance', { amount: mintAmount });
      if (data && data.ok === false) {
        showToast(data.message || 'Gagal menambah saldo di Supabase');
        return;
      }
    }
    addCashBalance(mintAmount, 'Tambah saldo admin');
  };

  const handleAdminSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || sendAmount <= 0 || !recipientName.trim()) return;
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data: target } = await supabase
        .from('profiles')
        .select('id, full_name')
        .ilike('full_name', `%${recipientName.trim()}%`)
        .limit(1)
        .single();
      if (target?.id) {
        const { data } = await supabase.rpc('admin_send_balance', {
          target_user_id: target.id,
          amount: sendAmount,
        });
        if (data && data.ok === false) {
          showToast(data.message || 'Gagal mengirim saldo');
          return;
        }
        showToast('Saldo ' + formatIDR(sendAmount) + ' berhasil dikirim ke ' + target.full_name);
        return;
      }
    }
    showToast('Pengiriman saldo ' + formatIDR(sendAmount) + ' ke ' + recipientName.trim() + ' dicatat');
  };

  const rankings = useMemo(() => {
    if (dbRows && dbRows.length > 0) {
      return [...dbRows].sort((a, b) => b.profit - a.profit);
    }
    const combined: TraderRank[] = [
      ...SEED_TRADERS[period],
      {
        id: 'current-user',
        name: user.name,
        initials: user.avatarInitials,
        badge: `${rankInfo.rankName} • ${isAdmin ? 'Founder/Admin' : 'Trader'}`,
        profit: userStats.totalProfit,
        tradesCount: userStats.tradesCount,
        winRate: userStats.winRate,
        isCurrentUser: true,
      },
    ];
    return combined.sort((a, b) => b.profit - a.profit);
  }, [dbRows, period, user, userStats, rankInfo.rankName, isAdmin]);

  const myRankIndex = Math.max(0, rankings.findIndex((r) => r.isCurrentUser));
  const topThree = rankings.slice(0, 3);

  const nextTarget = !isAdmin && rankInfo.nextTier ? rankInfo.nextTier : null;
  const progressPct = nextTarget
    ? Math.max(
        4,
        Math.min(100, (userStats.totalProfit / Math.max(1, nextTarget.minProfit)) * 100)
      )
    : 100;

  return (
    <div className="space-y-4">
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF1FF] px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#356DFF] dark:bg-blue-500/15">
            <Trophy className="h-3 w-3" />
            Rank &amp; Top Profit
          </span>
          <h1 className="mt-2 font-display text-[20px] font-bold tracking-[-0.02em] text-[#17212B] dark:text-white">
            Peringkat Trader
          </h1>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#5F6B7C] dark:text-[#93A1B5]">
            Modal awal Rp 5.000.000 · bonus harian Rp 100.000 · naik rank otomatis
          </p>
        </div>

        <div className="flex rounded-[14px] border border-[#E6EBF2] bg-white p-0.5 dark:border-white/8 dark:bg-white/[0.04]">
          {(
            [
              { id: 'WEEKLY', label: 'Mingguan' },
              { id: 'MONTHLY', label: 'Bulanan' },
              { id: 'ALL', label: 'All Time' },
            ] as { id: PeriodTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setPeriod(tab.id)}
              aria-pressed={period === tab.id}
              className={`rounded-[11px] px-3 py-1.5 text-[11px] font-bold transition-[background-color,color,box-shadow] duration-200 ${
                period === tab.id
                  ? 'bg-[#172A3A] text-white shadow-[0_1px_3px_rgba(16,24,40,0.16)] dark:bg-[#356DFF] dark:text-white'
                  : 'text-[#5F6B7C] dark:text-[#93A1B5] hover:text-[#5C6878]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* ── Kartu rank saya ────────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-[26px] bg-[#0B1220] p-4 text-white shadow-[0_24px_60px_-32px_rgba(9,17,33,0.9)] sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(85% 70% at 10% 0%, rgba(53,109,255,0.4) 0%, transparent 58%), radial-gradient(60% 60% at 96% 100%, rgba(79,195,255,0.14) 0%, transparent 64%)',
          }}
        />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-gradient-to-br from-[#356DFF] to-[#1B3FA8] font-display text-[15px] font-bold shadow-[0_10px_24px_-12px_rgba(53,109,255,0.9)]">
              #{myRankIndex + 1}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate font-display text-[15px] font-bold">{user.name}</p>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] ${
                    isAdmin ? OVERLORD_RANK.badgeStyle : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {rankInfo.rankName}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-[#8FA6C9] tabular-nums">
                Saldo aktif{' '}
                <strong className="font-semibold text-white">{formatIDR(cashBalance)}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              onClick={handleClaimDaily}
              disabled={!dailyClaim.available || claimingDaily}
              className="inline-flex items-center gap-1.5 rounded-[13px] bg-[#16B981] px-3.5 py-2.5 text-[11.5px] font-bold text-white shadow-[0_10px_22px_-14px_rgba(22,185,129,0.95)] transition-[transform,background-color] duration-200 hover:bg-[#12A472] active:scale-95 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-400 disabled:shadow-none"
            >
              <Gift className="h-3.5 w-3.5" />
              {claimingDaily
                ? 'Memproses…'
                : dailyClaim.available
                  ? `Klaim ${formatIDR(100_000)}`
                  : dailyClaimCountdown}
            </button>
            <p className="text-[9.5px] text-[#7C93B4] tabular-nums">
              {dailyClaim.count >= dailyClaim.totalDays
                ? 'Bonus 7 hari selesai'
                : dailyClaim.available
                  ? `Hari ${dailyClaim.count}/${dailyClaim.totalDays} · tersedia sekarang`
                  : `Berikutnya ${new Date(dailyClaim.nextClaimAt ?? Date.now()).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}`}
            </p>
          </div>
        </div>

        {nextTarget && (
          <div className="relative mt-4">
            <div className="flex items-center justify-between text-[10px] font-semibold tabular-nums">
              <span className="text-[#8FA6C9]">
                Menuju <span className="text-white">{nextTarget.name}</span>
              </span>
              <span className="text-[#7FA8FF]">
                {formatIDR(userStats.totalProfit)} / {formatIDR(nextTarget.minProfit)}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#356DFF] to-[#7FA8FF] shadow-[0_0_12px_rgba(53,109,255,0.8)] transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-1 text-[9.5px] text-[#7C93B4] tabular-nums">
              Bonus naik rank +{formatIDR(nextTarget.bonusCash)}
            </p>
          </div>
        )}
      </section>

      {/* ── Panel admin ────────────────────────────────────────── */}
      {isAdmin && (
        <section className="rounded-[24px] border border-amber-400/40 bg-[#FFFCF3] p-4 dark:border-amber-500/30 dark:bg-amber-500/[0.06]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-amber-500" />
            <h2 className="font-display text-[13px] font-bold text-[#17212B] dark:text-white">
              Panel Admin · Overlord
            </h2>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#8B7A55] dark:text-amber-200/70">
            User dengan role admin otomatis menjadi Overlord. Tambah saldo tanpa batas atau kirim ke user
            lain — akun biasa tidak melihat panel ini.
          </p>

          <div className="mt-3 grid gap-2.5 md:grid-cols-2">
            <form onSubmit={handleAdminMint} className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                value={mintAmount}
                onChange={(e) => setMintAmount(Math.max(1, Number(e.target.value)))}
                className="min-w-0 flex-1 rounded-[12px] border border-[#E6EBF2] bg-white px-3 py-2 text-[11.5px] font-semibold tabular-nums outline-none transition focus:border-[#356DFF] dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
              />
              <button
                type="submit"
                className="rounded-[12px] bg-[#356DFF] px-3.5 py-2 text-[11.5px] font-bold text-white transition active:scale-95"
              >
                Tambah Saldo
              </button>
            </form>

            <form onSubmit={handleAdminSend} className="flex flex-wrap items-center gap-2">
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Nama tujuan"
                className="min-w-0 flex-1 rounded-[12px] border border-[#E6EBF2] bg-white px-3 py-2 text-[11.5px] outline-none transition focus:border-[#356DFF] dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
              />
              <input
                type="number"
                min={1}
                value={sendAmount}
                onChange={(e) => setSendAmount(Math.max(1, Number(e.target.value)))}
                className="w-24 rounded-[12px] border border-[#E6EBF2] bg-white px-3 py-2 text-[11.5px] font-semibold tabular-nums outline-none transition focus:border-[#356DFF] dark:border-white/10 dark:bg-white/[0.06] dark:text-white"
              />
              <button
                type="submit"
                aria-label="Kirim saldo"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-[12px] bg-[#172A3A] text-white transition active:scale-90 dark:bg-[#356DFF]"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </section>
      )}

      {/* ── Podium ─────────────────────────────────────────────── */}
      <section className="grid gap-2.5 sm:grid-cols-3">
        {topThree.map((trader, idx) => (
          <div
            key={trader.id}
            className={`rise relative overflow-hidden ${CARD} p-4 ${
              idx === 0 ? 'sm:-mt-1 sm:border-[#F5C042]/40' : ''
            }`}
            style={{ ['--i' as string]: idx }}
          >
            {idx === 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full bg-amber-400/15 blur-2xl"
              />
            )}
            <div className="relative flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-br px-2 py-1 text-[9.5px] font-bold uppercase tracking-[0.1em] text-white ${MEDAL_TONE[idx]}`}
              >
                {idx === 0 ? <Crown className="h-2.5 w-2.5" /> : <Medal className="h-2.5 w-2.5" />}
                #{idx + 1}
              </span>
              <span className="text-[10px] font-medium text-[#5F6B7C] dark:text-[#93A1B5] tabular-nums">
                {trader.tradesCount} jual
              </span>
            </div>

            <div className="relative mt-3 flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#172A3A] text-[10.5px] font-bold text-white dark:bg-white/10">
                {trader.initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-bold text-[#17212B] dark:text-white">
                  {trader.name}
                </p>
                <p className="truncate text-[10.5px] text-[#5F6B7C] dark:text-[#93A1B5]">{trader.badge}</p>
              </div>
            </div>

            <div className="relative mt-3 border-t border-[#EDF1F6] pt-2.5 dark:border-white/8">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#5F6B7C] dark:text-[#93A1B5]">
                Keuntungan bersih
              </p>
              <p
                className={`font-display text-[15px] font-bold tabular-nums ${
                  pnlTextClass(trader.profit)
                }`}
              >
                {trader.profit >= 0 ? '+' : ''}
                {formatIDR(trader.profit)}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* ── Klasemen lengkap ───────────────────────────────────── */}
      <section className={`${CARD} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1F6] px-4 py-3 dark:border-white/8">
          <h2 className="font-display text-[13px] font-bold text-[#17212B] dark:text-white">
            Klasemen Lengkap
          </h2>
          <span className="inline-flex items-center gap-1 text-[10px] text-[#5F6B7C] dark:text-[#93A1B5]">
            <Flame className="h-3 w-3 text-amber-500" />
            Realized P/L
          </span>
        </div>

        <div className="divide-y divide-[#F1F4F8] dark:divide-white/[0.06]">
          {rankings.map((trader, idx) => {
            const isMe = trader.isCurrentUser;
            return (
              <div
                key={trader.id}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors duration-200 ${
                  isMe
                    ? 'bg-[#F5F9FF] dark:bg-blue-500/[0.08]'
                    : 'hover:bg-[#FAFBFD] dark:hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`w-5 shrink-0 text-center font-display text-[11.5px] font-bold tabular-nums ${
                      idx < 3 ? 'text-[#C98A16]' : 'text-[#B4BECD]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-[#172A3A] text-[10px] font-bold text-white dark:bg-white/10">
                    {trader.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1 truncate text-[12px] font-bold text-[#17212B] dark:text-white">
                      <span className="truncate">{trader.name}</span>
                      {isMe && (
                        <span className="shrink-0 rounded bg-[#356DFF] px-1 py-px text-[8.5px] font-bold uppercase tracking-wide text-white">
                          Kamu
                        </span>
                      )}
                    </p>
                    <p className="truncate text-[10px] text-[#5F6B7C] dark:text-[#93A1B5]">
                      {trader.badge} · WR {trader.winRate}%
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 tabular-nums">
                  {trader.profit >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5 text-[#0A7F58] dark:text-[#4BE0A8]" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 text-[#C9304A] dark:text-[#FF8AA0]" />
                  )}
                  <span
                    className={`font-display text-[12px] font-bold ${
                      pnlTextClass(trader.profit)
                    }`}
                  >
                    {trader.profit >= 0 ? '+' : ''}
                    {formatIDR(trader.profit)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Tier rank ──────────────────────────────────────────── */}
      <section className={`${CARD} p-4`}>
        <h2 className="font-display text-[13px] font-bold text-[#17212B] dark:text-white">
          Tingkatan Rank &amp; Bonus
        </h2>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {RANK_TIERS.map((tier, i) => (
            <div
              key={tier.level}
              className="rise rounded-[16px] border border-[#EDF1F6] bg-[#FAFBFD] p-3 tabular-nums dark:border-white/8 dark:bg-white/[0.03]"
              style={{ ['--i' as string]: Math.min(i, 6) }}
            >
              <span className={`inline-block rounded-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide ${tier.badgeStyle}`}>
                {tier.name}
              </span>
              <p className="mt-2 text-[10px] text-[#5F6B7C] dark:text-[#93A1B5]">Profit {formatIDR(tier.minProfit)}</p>
              <p className="mt-0.5 text-[11.5px] font-bold text-[#0A7F58] dark:text-[#4BE0A8]">
                +{formatIDR(tier.bonusCash)}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}