'use client';

import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Check,
  ChevronRight,
  LogOut,
  Moon,
  RotateCcw,
  Save,
  Sun,
  Wallet,
} from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { Sidebar } from '@/components/Sidebar';
import { MobileNav } from '@/components/MobileNav';
import { MobileHeader } from '@/components/MobileHeader';
import { LoginView, SignUpView } from '@/views/AuthViews';
import { HomeDashboardView } from '@/views/HomeDashboardView';
import { StockDetailView } from '@/views/StockDetailView';
import { LeaderboardView } from '@/views/LeaderboardView';
import { MarketView } from '@/views/MarketView';
import { formatIDR, formatPct, tickerBadge } from '@/utils/formatters';
import { Sparkline } from '@/components/Sparkline';
import { LiveBadge } from '@/components/LiveBadge';

/** Permukaan kartu standar: putih berlapis, border tipis, bayangan lembut. */
const CARD =
  'rounded-[24px] border border-[#E6EBF2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.03)] dark:border-white/10 dark:bg-[#17232F] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_10px_28px_-18px_rgba(0,0,0,0.9)]';

function PageTitle({
  title,
  subtitle,
  badge,
}: {
  title: string;
  subtitle: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#17212B] dark:text-white">
            {title}
          </h1>
          {badge}
        </div>
        <p className="mt-1 text-[12.5px] leading-relaxed text-[#5F6B7C] dark:text-[#93A1B5]">{subtitle}</p>
      </div>
    </div>
  );
}

export default function RuporaPage() {
  const {
    isAuthenticated,
    activePage,
    assets,
    watchlist,
    holdings,
    cashBalance,
    notifications,
    trades,
    openStockDetail,
    markAllNotificationsRead,
    updateProfile,
    setTheme,
    theme,
    resetSimulation,
    logoutDemo,
    user,
    toastMessage,
  } = useRupora();

  // Draft diform, bukan salinan user: tanpa draft yang belum diedit, nilai
  // selalu mengikuti profil terbaru (login/signup terjadi setelah komponen ini
  // pertama kali mount, jadi useState(user.name) akan basi).
  const [draft, setDraft] = useState<{ name: string; email: string } | null>(null);
  const pname = draft?.name ?? user.name;
  const pemail = draft?.email ?? user.email;
  const setPname = (name: string) => setDraft({ name, email: pemail });
  const setPemail = (email: string) => setDraft({ name: pname, email });

  if (!isAuthenticated) {
    return <>{activePage === 'signup' ? <SignUpView /> : <LoginView />}</>;
  }

  const sellTrades = trades.filter((t) => t.side === 'SELL');
  const totalRealizedPL = sellTrades.reduce((acc, tr) => {
    if (typeof tr.realizedPL === 'number') return acc + tr.realizedPL;
    const h = holdings.find((item) => item.ticker === tr.ticker);
    const refAvg = h?.avgPrice ?? tr.price;
    return acc + (tr.price - refAvg) * tr.quantity;
  }, 0);

  const totalUnrealizedPL = holdings.reduce((acc, h) => {
    const px = assets.find((a) => a.ticker === h.ticker)?.price ?? h.avgPrice;
    return acc + (px - h.avgPrice) * h.quantity;
  }, 0);

  return (
    <div className="flex min-h-dvh w-full min-w-0 max-w-full overflow-x-hidden bg-[#F3F5F9] dark:bg-[#0E1621]">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />

        <main className="w-full min-w-0 max-w-full flex-1 overflow-x-hidden pb-28 lg:pb-12">
          {/* key memaksa remount per tab → animasi masuk selalu jalan */}
          <div key={activePage} className="page-enter mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 lg:px-9 lg:pt-8">
            {activePage === 'home' && <HomeDashboardView />}

            {activePage === 'market' && <MarketView />}

            {activePage === 'stock-detail' && <StockDetailView />}

            {activePage === 'leaderboard' && <LeaderboardView />}

            {activePage === 'portfolio' && (
              <div className="space-y-5">
                <section className={`${CARD} overflow-hidden`}>
                  <div className="flex flex-wrap items-start justify-between gap-3 p-5 sm:p-6">
                    <PageTitle
                      title="My Portfolio"
                      subtitle={`Kas investasi tersedia ${formatIDR(cashBalance)}`}
                      badge={<LiveBadge />}
                    />
                    <div className="flex items-center gap-2 rounded-2xl border border-[#E6EBF2] bg-[#FAFBFD] px-3.5 py-2 dark:border-white/8 dark:bg-white/[0.03]">
                      <Wallet className="h-4 w-4 text-[#356DFF]" strokeWidth={2} />
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5F6B7C] dark:text-[#93A1B5]">
                          Saldo
                        </p>
                        <p className="text-sm font-bold tabular-nums text-[#17212B] dark:text-white">
                          {formatIDR(cashBalance)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 sm:px-6 sm:pb-6">
                    {[
                      { label: 'Untung / Rugi Terealisasi', value: totalRealizedPL, note: 'Dari penjualan' },
                      { label: 'Untung / Rugi Berjalan', value: totalUnrealizedPL, note: 'Aset dimiliki' },
                    ].map((box, i) => {
                      const pos = box.value >= 0;
                      return (
                        <div
                          key={box.label}
                          className="rise rounded-[18px] border border-[#EDF1F6] bg-[#FAFBFD] p-4 dark:border-white/6 dark:bg-white/[0.03]"
                          style={{ ['--i' as string]: i }}
                        >
                          <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#5F6B7C] dark:text-[#93A1B5]">
                            {box.label}
                          </p>
                          <p
                            className={`mt-1.5 flex items-center gap-1 font-display text-[19px] font-bold tabular-nums ${
                              pos ? 'text-[#0A7F58] dark:text-[#4BE0A8]' : 'text-[#C9304A] dark:text-[#FF8AA0]'
                            }`}
                          >
                            {pos ? (
                              <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} />
                            ) : (
                              <ArrowDownRight className="h-4 w-4" strokeWidth={2.4} />
                            )}
                            {pos ? '+' : ''}
                            {formatIDR(box.value)}
                          </p>
                          <p className="mt-1 text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">{box.note}</p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="border-t border-[#EDF1F6] px-3 pb-3 pt-2 dark:border-white/6 sm:px-4">
                    <p className="px-2 py-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#5F6B7C] dark:text-[#93A1B5]">
                      Kepemilikan ({holdings.length})
                    </p>

                    {holdings.length === 0 ? (
                      <div className="mx-2 mb-2 rounded-[18px] border border-dashed border-[#DCE3EC] px-5 py-8 text-center dark:border-white/10">
                        <Briefcase className="mx-auto h-6 w-6 text-[#C2CBDA]" strokeWidth={1.6} />
                        <p className="mt-2 text-[12.5px] text-[#5F6B7C] dark:text-[#93A1B5]">
                          Belum ada aset. Buka <strong className="text-[#17212B] dark:text-white">Market</strong>{' '}
                          untuk mulai berinvestasi.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {holdings.map((h, idx) => {
                          const px = assets.find((a) => a.ticker === h.ticker)?.price ?? h.avgPrice;
                          const posPL = (px - h.avgPrice) * h.quantity;
                          const posPct = h.avgPrice > 0 ? ((px - h.avgPrice) / h.avgPrice) * 100 : 0;
                          const isPos = posPL >= 0;
                          const asset = assets.find((a) => a.ticker === h.ticker);

                          return (
                            <button
                              key={`${h.ticker}-${idx}`}
                              type="button"
                              onClick={() => openStockDetail(h.ticker)}
                              className="rise group flex w-full items-center gap-3 rounded-[16px] px-2 py-2.5 text-left transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#F5F7FA] active:scale-[0.995] dark:hover:bg-white/[0.04]"
                              style={{ ['--i' as string]: idx + 2 }}
                            >
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-white ${tickerBadge(h.ticker).className}`}
                                style={{ backgroundColor: asset?.color ?? '#356DFF' }}
                              >
                                {tickerBadge(h.ticker).label}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-bold text-[#17212B] dark:text-white">
                                  {h.ticker}
                                </span>
                                <span className="block truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5] tabular-nums">
                                  {h.quantity.toLocaleString('id-ID')} unit · avg {formatIDR(h.avgPrice)}
                                </span>
                              </span>
                              <span className="shrink-0 text-right">
                                <span className="block text-[13px] font-bold tabular-nums text-[#17212B] dark:text-white">
                                  {formatIDR(px * h.quantity)}
                                </span>
                                <span
                                  className={`block text-[11px] font-semibold tabular-nums ${
                                    isPos ? 'text-[#0A7F58] dark:text-[#4BE0A8]' : 'text-[#C9304A] dark:text-[#FF8AA0]'
                                  }`}
                                >
                                  {formatPct(posPct)}
                                </span>
                              </span>
                              <ChevronRight className="h-4 w-4 shrink-0 text-[#C2CBDA] transition-transform duration-200 group-hover:translate-x-0.5" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>

                <section className={`${CARD} p-5 sm:p-6`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <PageTitle
                      title="Untung / Rugi Penjualan"
                      subtitle="Perhitungan hasil setiap kali kamu menjual aset"
                    />
                    <span className="rounded-full bg-[#EAF1FF] px-3 py-1 text-[11px] font-bold text-[#356DFF] dark:bg-blue-500/15 dark:text-blue-300">
                      {sellTrades.length} penjualan
                    </span>
                  </div>

                  {sellTrades.length === 0 ? (
                    <div className="mt-4 rounded-[18px] border border-dashed border-[#DCE3EC] px-5 py-7 text-center text-[12.5px] leading-relaxed text-[#5F6B7C] dark:text-[#93A1B5] dark:border-white/10">
                      Belum ada saham yang dijual. Setelah kamu membeli lalu menjual aset, rincian untung
                      atau ruginya muncul di sini.
                    </div>
                  ) : (
                    <div className="mt-4 space-y-1">
                      {sellTrades.map((tr, idx) => {
                        const h = holdings.find((item) => item.ticker === tr.ticker);
                        const refAvg = h?.avgPrice ?? tr.price;
                        const pl =
                          typeof tr.realizedPL === 'number'
                            ? tr.realizedPL
                            : (tr.price - refAvg) * tr.quantity;
                        const isProfit = pl >= 0;

                        return (
                          <button
                            key={`${tr.id}-${idx}`}
                            type="button"
                            onClick={() => openStockDetail(tr.ticker)}
                            className="rise flex w-full flex-wrap items-center justify-between gap-3 rounded-[16px] px-2 py-3 text-left transition-colors duration-200 hover:bg-[#F5F7FA] dark:hover:bg-white/[0.04]"
                            style={{ ['--i' as string]: idx }}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-[13px] font-bold text-[#17212B] dark:text-white">
                                  {tr.ticker}
                                </span>
                                <span className="rounded-md bg-[#F05A72]/12 px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide text-[#C9304A] dark:text-[#FF8AA0]">
                                  JUAL
                                </span>
                                <span className="text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">{tr.time}</span>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5] tabular-nums">
                                {tr.quantity.toLocaleString('id-ID')} unit @ {formatIDR(tr.price)} · acuan{' '}
                                {formatIDR(refAvg)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[11px] text-[#5F6B7C] dark:text-[#93A1B5] tabular-nums">
                                {formatIDR(tr.price * tr.quantity)}
                              </p>
                              <p
                                className={`text-[13px] font-bold tabular-nums ${
                                  isProfit ? 'text-[#0A7F58] dark:text-[#4BE0A8]' : 'text-[#C9304A] dark:text-[#FF8AA0]'
                                }`}
                              >
                                {isProfit ? '+' : ''}
                                {formatIDR(pl)}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activePage === 'watchlist' && (
              <div className={`${CARD} p-5 sm:p-6`}>
                <PageTitle
                  title={`Watchlist`}
                  subtitle="Aset yang kamu pantau — ketuk untuk membuka detail"
                  badge={
                    <span className="rounded-full bg-[#EAF1FF] px-2.5 py-0.5 text-[11px] font-bold text-[#356DFF] dark:bg-blue-500/15 dark:text-blue-300">
                      {watchlist.length}
                    </span>
                  }
                />

                {watchlist.length === 0 ? (
                  <div className="mt-4 rounded-[18px] border border-dashed border-[#DCE3EC] px-5 py-9 text-center dark:border-white/10">
                    <Bookmark className="mx-auto h-6 w-6 text-[#C2CBDA]" strokeWidth={1.6} />
                    <p className="mt-2 text-[12.5px] text-[#5F6B7C] dark:text-[#93A1B5]">
                      Watchlist masih kosong. Tandai aset dari halaman Market.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-1">
                    {watchlist.map((sym, idx) => {
                      const st = assets.find((a) => a.ticker === sym);
                      if (!st) return null;
                      const diff = st.price - st.prevClose;
                      const pct = st.prevClose > 0 ? (diff / st.prevClose) * 100 : 0;
                      const isPos = diff >= 0;

                      return (
                        <button
                          key={`${sym}-${idx}`}
                          type="button"
                          onClick={() => openStockDetail(sym)}
                          className="rise group flex w-full items-center gap-3 rounded-[16px] px-2 py-2.5 text-left transition-colors duration-200 hover:bg-[#F5F7FA] dark:hover:bg-white/[0.04]"
                          style={{ ['--i' as string]: idx }}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-white ${tickerBadge(sym).className}`}
                            style={{ backgroundColor: st.color }}
                          >
                            {tickerBadge(sym).label}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-bold text-[#17212B] dark:text-white">
                              {sym}
                            </span>
                            <span className="block truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">{st.name}</span>
                          </span>
                          <span className="hidden h-8 w-20 shrink-0 sm:block">
                            <Sparkline data={st.history['1D']} positive={isPos} width={80} height={32} />
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block text-[13px] font-bold tabular-nums text-[#17212B] dark:text-white">
                              {formatIDR(st.price)}
                            </span>
                            <span
                              className={`block text-[11px] font-semibold tabular-nums ${
                                isPos ? 'text-[#0A7F58] dark:text-[#4BE0A8]' : 'text-[#C9304A] dark:text-[#FF8AA0]'
                              }`}
                            >
                              {formatPct(pct)}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activePage === 'notifications' && (
              <div className="space-y-5">
                <section className={`${CARD} p-5 sm:p-6`}>
                  <PageTitle
                    title="Riwayat Transaksi"
                    subtitle="Catatan eksekusi beli & jual beserta pergerakan terkini"
                    badge={
                      <span className="rounded-full bg-[#EAF1FF] px-2.5 py-0.5 text-[11px] font-bold text-[#356DFF] dark:bg-blue-500/15 dark:text-blue-300">
                        {trades.length}
                      </span>
                    }
                  />

                  {trades.length === 0 ? (
                    <div className="mt-4 rounded-[18px] border border-dashed border-[#DCE3EC] px-5 py-8 text-center text-[12.5px] leading-relaxed text-[#5F6B7C] dark:text-[#93A1B5] dark:border-white/10">
                      Belum ada transaksi. Buka <strong className="text-[#17212B] dark:text-white">Market</strong>{' '}
                      lalu lakukan pembelian untuk mencatat riwayat.
                    </div>
                  ) : (
                    <div className="mt-4 space-y-1">
                      {trades.map((tr, idx) => {
                        const asset = assets.find((a) => a.ticker === tr.ticker);
                        const currentPrice = asset?.price ?? tr.price;
                        const diffPct = tr.price > 0 ? ((currentPrice - tr.price) / tr.price) * 100 : 0;
                        const isBuy = tr.side === 'BUY';
                        const isGain = isBuy ? currentPrice >= tr.price : currentPrice <= tr.price;

                        return (
                          <button
                            key={`${tr.id}-${idx}`}
                            type="button"
                            onClick={() => openStockDetail(tr.ticker)}
                            className="rise flex w-full flex-wrap items-center justify-between gap-3 rounded-[16px] px-2 py-3 text-left transition-colors duration-200 hover:bg-[#F5F7FA] dark:hover:bg-white/[0.04]"
                            style={{ ['--i' as string]: Math.min(idx, 10) }}
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-white ${tickerBadge(tr.ticker).className}`}
                                style={{ backgroundColor: asset?.color ?? '#356DFF' }}
                              >
                                {tickerBadge(tr.ticker).label}
                              </span>
                              <span className="min-w-0">
                                <span className="flex items-center gap-1.5">
                                  <span className="text-[13px] font-bold text-[#17212B] dark:text-white">
                                    {tr.ticker}
                                  </span>
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold tracking-wide ${
                                      isBuy
                                        ? 'bg-[#16B981]/12 text-[#0A7F58] dark:text-[#4BE0A8]'
                                        : 'bg-[#F05A72]/12 text-[#C9304A] dark:text-[#FF8AA0]'
                                    }`}
                                  >
                                    {isBuy ? 'BELI' : 'JUAL'}
                                  </span>
                                </span>
                                <span className="mt-0.5 block truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">
                                  {asset?.name ?? tr.ticker} · {tr.time}
                                </span>
                              </span>
                            </div>

                            <div className="flex items-center gap-3 tabular-nums">
                              {asset && (
                                <span className="hidden h-8 w-[76px] shrink-0 sm:block">
                                  <Sparkline
                                    data={asset.history['1D']}
                                    positive={isGain}
                                    width={76}
                                    height={32}
                                  />
                                </span>
                              )}
                              <span className="text-right">
                                <span className="block text-[12.5px] font-bold text-[#17212B] dark:text-white">
                                  {formatIDR(tr.price * tr.quantity)}
                                </span>
                                <span
                                  className={`block text-[11px] font-semibold ${
                                    isGain ? 'text-[#0A7F58] dark:text-[#4BE0A8]' : 'text-[#C9304A] dark:text-[#FF8AA0]'
                                  }`}
                                >
                                  {tr.quantity.toLocaleString('id-ID')} unit · {formatPct(diffPct)}
                                </span>
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className={`${CARD} p-5 sm:p-6`}>
                  <div className="flex items-start justify-between gap-3">
                    <PageTitle title="Notifikasi" subtitle="Pembaruan pasar dan aktivitas akun" />
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="shrink-0 rounded-full border border-[#E6EBF2] px-3 py-1.5 text-[11px] font-semibold text-[#5C6878] transition active:scale-95 dark:border-white/10 dark:text-slate-300"
                    >
                      Tandai dibaca
                    </button>
                  </div>

                  <div className="mt-4 space-y-1">
                    {notifications.map((n, idx) => (
                      <div
                        key={`${n.id}-${idx}`}
                        className="rise flex gap-3 rounded-[16px] px-2 py-3 transition-colors hover:bg-[#F5F7FA] dark:hover:bg-white/[0.04]"
                        style={{ ['--i' as string]: Math.min(idx, 10) }}
                      >
                        <span
                          className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                            n.unread ? 'bg-[#356DFF]' : 'bg-[#DCE3EC] dark:bg-white/20'
                          }`}
                        />
                        <div className="min-w-0">
                          <p
                            className={`text-[12.5px] ${
                              n.unread
                                ? 'font-bold text-[#17212B] dark:text-white'
                                : 'font-semibold text-[#5C6878] dark:text-slate-300'
                            }`}
                          >
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#5F6B7C] dark:text-[#93A1B5]">{n.message}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {activePage === 'settings' && (
              <div className="space-y-5">
                <section className={`${CARD} p-5 sm:p-6`}>
                  <PageTitle title="Profile & Settings" subtitle="Kelola identitas dan preferensi tampilan" />

                  <div className="mt-5 flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#172A3A] to-[#0E1B28] text-sm font-bold text-white ring-1 ring-inset ring-white/10">
                      {user.avatarInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#17212B] dark:text-white">{user.name}</p>
                      <p className="truncate text-[11.5px] text-[#5F6B7C] dark:text-[#93A1B5]">
                        {user.email || 'Belum ada email'} · {user.accountType}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5F6B7C] dark:text-[#93A1B5]">
                        Nama
                      </span>
                      <input
                        value={pname}
                        onChange={(e) => setPname(e.target.value)}
                        placeholder="Nama tampilan"
                        autoComplete="name"
                        className="w-full rounded-[14px] border border-[#E6EBF2] bg-[#FAFBFD] px-3.5 py-2.5 text-[13px] text-[#17212B] outline-none transition-[border-color,background-color] duration-200 focus:border-[#356DFF] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:bg-white/[0.07]"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1.5 block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#5F6B7C] dark:text-[#93A1B5]">
                        Email
                      </span>
                      <input
                        value={pemail}
                        onChange={(e) => setPemail(e.target.value)}
                        placeholder="nama@email.com"
                        autoComplete="email"
                        inputMode="email"
                        className="w-full rounded-[14px] border border-[#E6EBF2] bg-[#FAFBFD] px-3.5 py-2.5 text-[13px] text-[#17212B] outline-none transition-[border-color,background-color] duration-200 focus:border-[#356DFF] focus:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:bg-white/[0.07]"
                      />
                    </label>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        updateProfile(pname.trim() || user.name, pemail.trim());
                        setDraft(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-[14px] bg-[#356DFF] px-4 py-2.5 text-[12.5px] font-bold text-white shadow-[0_8px_20px_-10px_rgba(53,109,255,0.9)] transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#2558E8] active:scale-[0.98]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Simpan Profil
                    </button>

                    <button
                      type="button"
                      onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                      className="inline-flex items-center gap-1.5 rounded-[14px] border border-[#E6EBF2] bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#5C6878] transition-[transform,border-color] duration-200 hover:border-[#C9D6EA] active:scale-[0.98] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
                    >
                      {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                      Tema {theme === 'light' ? 'Gelap' : 'Terang'}
                    </button>

                    <button
                      type="button"
                      onClick={resetSimulation}
                      className="inline-flex items-center gap-1.5 rounded-[14px] border border-[#E6EBF2] bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#5C6878] transition-[transform,border-color] duration-200 hover:border-[#C9D6EA] active:scale-[0.98] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Investasi
                    </button>

                    <button
                      type="button"
                      onClick={logoutDemo}
                      className="inline-flex items-center gap-1.5 rounded-[14px] bg-[#F05A72]/10 px-4 py-2.5 text-[12.5px] font-semibold text-[#C9304A] dark:text-[#FF8AA0] transition-[transform,background-color] duration-200 hover:bg-[#F05A72]/15 active:scale-[0.98]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Keluar
                    </button>
                  </div>
                </section>

                <section className={`${CARD} p-5 sm:p-6`}>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#5F6B7C] dark:text-[#93A1B5]">
                    Tentang Aplikasi
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="rounded-[11px] bg-gradient-to-br from-[#16233A] via-[#0D1626] to-[#080E18] px-2 py-[7px] ring-1 ring-inset ring-white/10">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/images/rupora-logo-compact.png"
                        alt="RUPORA"
                        width={1258}
                        height={360}
                        className="h-[18px] w-auto"
                      />
                    </div>
                    <div>
                      <p className="text-[12.5px] font-bold text-[#17212B] dark:text-white">RUPORA</p>
                      <p className="text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">See the market. Understand your moves.</p>
                    </div>
                  </div>
                  <p className="mt-4 flex items-center gap-1.5 text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">
                    <Check className="h-3 w-3 text-[#0A7F58] dark:text-[#4BE0A8]" />
                    Simulator pasar — bukan nasihat investasi.
                  </p>
                </section>
              </div>
            )}
          </div>
        </main>
      </div>

      <MobileNav />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-4 top-[68px] z-[60] mx-auto max-w-sm rounded-[16px] border border-white/10 bg-[#172A3A]/95 px-4 py-3 text-center text-[12px] font-medium text-white shadow-[0_18px_40px_-18px_rgba(8,15,28,0.85)] backdrop-blur-md lg:inset-x-auto lg:bottom-7 lg:right-7 lg:top-auto lg:w-auto lg:max-w-md lg:text-left dark:border-white/12 dark:bg-[#0B1521]/95"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
