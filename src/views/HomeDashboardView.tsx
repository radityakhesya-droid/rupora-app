'use client';

import React from 'react';
import { ArrowDownRight, ArrowUpRight, Bookmark, ChevronRight, RefreshCw, Sparkles } from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { Sparkline } from '@/components/Sparkline';
import { LiveBadge } from '@/components/LiveBadge';
import { formatIDR, formatNumberID, formatPct, pnlPillClass, pnlTextClass, tickerBadge } from '@/utils/formatters';

const CARD =
  'rounded-[24px] border border-[#E6EBF2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.03)] dark:border-white/10 dark:bg-[#17232F] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_10px_28px_-18px_rgba(0,0,0,0.9)]';

export function HomeDashboardView() {
  const {
    user,
    assets,
    holdings,
    cashBalance,
    watchlist,
    toggleWatchlist,
    openStockDetail,
    setActivePage,
    simulateMarketTick,
  } = useRupora();

  const investedValue = holdings.reduce((sum, h) => {
    const asset = assets.find((a) => a.ticker === h.ticker);
    return sum + (asset ? asset.price * h.quantity : h.avgPrice * h.quantity);
  }, 0);

  const totalCost = holdings.reduce((sum, h) => sum + h.avgPrice * h.quantity, 0);
  const netPL = investedValue - totalCost;
  const totalPortfolio = cashBalance + investedValue;

  const dailyChange = holdings.reduce((sum, h) => {
    const asset = assets.find((a) => a.ticker === h.ticker);
    if (!asset) return sum;
    return sum + (asset.price - asset.prevClose) * h.quantity;
  }, 0);

  const prevPortfolio = totalPortfolio - dailyChange;
  const dailyPct = prevPortfolio > 0 ? (dailyChange / prevPortfolio) * 100 : 0;
  const dailyPos = dailyChange >= 0;

  // Sapaan mengikuti jam lokal; dihitung saat render agar tidak memicu hydration mismatch
  // (server merender satu jam, klien bisa di jam lain).
  const hour = new Date().getHours();
  const greeting =
    hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';

  const todayMarketTickers = ['IHSG', 'LQ45', 'GOLD', 'IDX30', 'USDIDR', 'BTC'];
  const todayMarketAssets = todayMarketTickers
    .map((t) => assets.find((a) => a.ticker === t))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  const highlightTickers = ['IHSG', 'SP500', 'NASDAQ', 'GOLD'];
  const highlightAssets = highlightTickers
    .map((t) => assets.find((a) => a.ticker === t))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  const popularStocks = assets.filter((a) => a.category === 'Saham').slice(0, 8);

  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const initials = (user?.name || 'R')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="w-full min-w-0 max-w-full space-y-5 overflow-x-hidden">
      {/* ── Sapaan ─────────────────────────────────────────────── */}
      <div className="flex w-full min-w-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#172A3A] to-[#0E1B28] text-[11px] font-bold text-white ring-1 ring-inset ring-white/10">
            {initials}
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F3F5F9] bg-[#16B981] dark:border-[#0E1621]" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-[15px] font-bold tracking-[-0.015em] text-[#17212B] sm:text-[17px] dark:text-white">
              {greeting}, {user?.name || 'Investor'}
            </h1>
            <p className="truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">{todayLabel}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={simulateMarketTick}
          title="Perbarui Harga Pasar"
          aria-label="Perbarui harga pasar"
          className="group inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E6EBF2] bg-white text-[#356DFF] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#C9D6EA] hover:bg-[#F7FAFF] active:scale-90 dark:border-white/12 dark:bg-white/8 dark:text-[#7DA2FF] dark:hover:border-white/20 dark:hover:bg-white/12"
        >
          <RefreshCw className="h-4 w-4 transition-transform duration-500 group-hover:rotate-180" />
        </button>
      </div>

      {/* ── Hero portofolio ────────────────────────────────────── */}
      <section className="relative w-full min-w-0 max-w-full overflow-hidden rounded-[26px] bg-[#0B1220] p-5 text-white shadow-[0_24px_60px_-32px_rgba(9,17,33,0.9)] sm:p-6">
        {/* aura biru + garis grid halus */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(90% 70% at 12% 0%, rgba(53,109,255,0.42) 0%, transparent 58%), radial-gradient(70% 60% at 92% 96%, rgba(79,195,255,0.16) 0%, transparent 62%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,178,255,0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,178,255,0.55) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage: 'radial-gradient(80% 70% at 20% 10%, #000 5%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(80% 70% at 20% 10%, #000 5%, transparent 72%)',
          }}
        />

        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#9DB4D8]">
              Total Nilai Portofolio
            </p>
            <LiveBadge />
          </div>

          <p className="mt-2.5 max-w-full break-words font-display text-[clamp(1.5rem,6.6vw,2.5rem)] font-bold leading-[1.05] tracking-[-0.03em] tabular-nums">
            {formatIDR(totalPortfolio)}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums backdrop-blur-sm ${
                dailyPct === 0
                  ? 'bg-white/10 text-[#AFC1DA] ring-1 ring-inset ring-white/15'
                  : dailyPos
                    ? 'bg-[#16B981]/15 text-[#4BE0A8] ring-1 ring-inset ring-[#16B981]/25'
                    : 'bg-[#F05A72]/15 text-[#FF9AAA] ring-1 ring-inset ring-[#F05A72]/25'
              }`}
            >
              {dailyPct === 0 ? null : dailyPos ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {formatPct(dailyPct)}
            </span>
            <span className="text-[11px] text-[#8FA6C9] tabular-nums">
              {dailyChange > 0 ? '+' : ''}
              {formatIDR(dailyChange)} hari ini
            </span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/10 pt-4">
            {[
              { label: 'Kas', value: formatIDR(cashBalance), tone: 'text-white' },
              {
                label: 'Investasi',
                value: formatIDR(investedValue),
                tone: 'text-white',
              },
              {
                label: 'Untung/Rugi',
                value: `${netPL > 0 ? '+' : ''}${formatIDR(netPL)}`,
                tone: netPL === 0 ? 'text-white' : netPL > 0 ? 'text-[#4BE0A8]' : 'text-[#FF9AAA]',
              },
            ].map((cell, i) => (
              <div key={cell.label} className="rise min-w-0" style={{ ['--i' as string]: i }}>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#7C93B4]">
                  {cell.label}
                </p>
                <p className={`mt-1 truncate text-[12px] font-bold tabular-nums ${cell.tone}`}>
                  {cell.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Today's Market ─────────────────────────────────────── */}
      <section className="w-full min-w-0 max-w-full space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[13.5px] font-bold tracking-[-0.01em] text-[#17212B] dark:text-white">
            Today&apos;s Market
          </h2>
          <button
            type="button"
            onClick={() => setActivePage('market')}
            className="group inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#356DFF] transition hover:text-[#2558E8]"
          >
            Semua
            <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>

        <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {todayMarketAssets.map((item, idx) => {
            const diff = item.price - item.prevClose;
            const pct = item.prevClose > 0 ? (diff / item.prevClose) * 100 : 0;
            const isPos = diff >= 0;
            const series = item.history['1D'] || [item.prevClose, item.price];

            return (
              <button
                key={item.ticker}
                type="button"
                onClick={() => openStockDetail(item.ticker)}
                className={`rise card-lift group flex w-full min-w-0 flex-col justify-between overflow-hidden ${CARD} p-3.5 text-left hover:border-[#356DFF]/35`}
                style={{ ['--i' as string]: Math.min(idx, 6) }}
              >
                <div className="flex w-full min-w-0 items-center justify-between gap-2">
                  <span className="truncate text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#5F6B7C] dark:text-[#93A1B5]">
                    {item.ticker}
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums ${
                      pnlPillClass(diff)
                    }`}
                  >
                    {formatPct(pct)}
                  </span>
                </div>

                <p className="mt-2 truncate font-display text-[15px] font-bold tabular-nums text-[#17212B] dark:text-white">
                  {item.category === 'Komoditas' || item.category === 'Kripto'
                    ? formatIDR(item.price)
                    : formatNumberID(item.price)}
                </p>

                <div className="mt-2 h-8 w-full max-w-[104px] overflow-hidden">
                  <Sparkline data={series} positive={isPos} width={104} height={32} />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Market Highlights ──────────────────────────────────── */}
      <section className="w-full min-w-0 max-w-full space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[13.5px] font-bold tracking-[-0.01em] text-[#17212B] dark:text-white">
            Market Highlights
          </h2>
          <span className="inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#356DFF]">
            <Sparkles className="h-3 w-3" />
            Market Pulse
          </span>
        </div>

        <div className="grid w-full min-w-0 grid-cols-2 gap-2.5 lg:grid-cols-4">
          {highlightAssets.map((item, idx) => {
            const diff = item.price - item.prevClose;
            const pct = item.prevClose > 0 ? (diff / item.prevClose) * 100 : 0;
            const isPos = diff >= 0;

            return (
              <button
                key={item.ticker}
                type="button"
                onClick={() => openStockDetail(item.ticker)}
                className="rise group relative block w-full min-w-0 overflow-hidden rounded-[20px] bg-[#0F1A29] p-3.5 text-left text-white ring-1 ring-inset ring-white/8 transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#142235] active:scale-[0.99]"
                style={{ ['--i' as string]: idx }}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-full blur-2xl transition-opacity duration-300 ${
                    diff === 0 ? 'bg-white/10' : isPos ? 'bg-[#16B981]/25' : 'bg-[#F05A72]/25'
                  }`}
                />
                <div className="relative flex items-center justify-between gap-1">
                  <span className="truncate text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#8FA6C9]">
                    {item.ticker}
                  </span>
                  <span
                    className={`shrink-0 text-[10.5px] font-bold tabular-nums ${
                      diff === 0 ? 'text-[#93A1B5]' : isPos ? 'text-[#4BE0A8]' : 'text-[#FF9AAA]'
                    }`}
                  >
                    {formatPct(pct)}
                  </span>
                </div>

                <p className="relative mt-2 truncate font-display text-[15px] font-bold tabular-nums">
                  {item.category === 'Komoditas' ? formatIDR(item.price) : formatNumberID(item.price)}
                </p>
                <p className="relative mt-0.5 truncate text-[10px] text-[#7C93B4]">{item.name}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Popular Stocks ─────────────────────────────────────── */}
      <section className={`${CARD} overflow-hidden p-4 sm:p-5`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[13.5px] font-bold tracking-[-0.01em] text-[#17212B] dark:text-white">
            Popular Stocks
          </h2>
          <button
            type="button"
            onClick={() => setActivePage('market')}
            className="group inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#356DFF] transition hover:text-[#2558E8]"
          >
            Lihat semua
            <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>
        </div>

        <div className="mt-2">
          {popularStocks.map((stock, idx) => {
            const diff = stock.price - stock.prevClose;
            const pct = stock.prevClose > 0 ? (diff / stock.prevClose) * 100 : 0;
            const isSaved = watchlist.includes(stock.ticker);

            return (
              <div
                key={stock.ticker}
                onClick={() => openStockDetail(stock.ticker)}
                className="rise group flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-[14px] px-1.5 py-2.5 transition-colors duration-200 hover:bg-[#F5F7FA] dark:hover:bg-white/[0.04]"
                style={{ ['--i' as string]: Math.min(idx, 8) }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-white ${tickerBadge(stock.ticker).className}`}
                    style={{ backgroundColor: stock.color }}
                  >
                    {tickerBadge(stock.ticker).label}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-bold text-[#17212B] dark:text-white">
                      {stock.ticker}
                    </p>
                    <p className="truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">{stock.name}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="text-right tabular-nums">
                    <p className="text-[12.5px] font-bold text-[#17212B] dark:text-white">
                      {formatIDR(stock.price)}
                    </p>
                    <p
                      className={`text-[11px] font-semibold ${
                        pnlTextClass(diff)
                      }`}
                    >
                      {formatPct(pct)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWatchlist(stock.ticker);
                    }}
                    aria-label={isSaved ? `Hapus ${stock.ticker} dari watchlist` : `Simpan ${stock.ticker}`}
                    aria-pressed={isSaved}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-[transform,background-color,border-color,color] duration-200 active:scale-90 ${
                      isSaved
                        ? 'border-[#356DFF] bg-[#EAF1FF] text-[#356DFF] dark:bg-blue-500/15'
                        : 'border-[#E6EBF2] text-[#B4BECD] hover:border-[#C9D6EA] hover:text-[#5C6878] dark:border-white/10'
                    }`}
                  >
                    <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}