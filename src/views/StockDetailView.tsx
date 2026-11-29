'use client';

import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Bookmark, ChevronLeft, Loader2, Send, Sparkles } from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { formatIDR, formatNumberID, formatPct, pnlPillClass, tickerBadge } from '@/utils/formatters';

const RANGES = ['1D', '1W', '1M', '3M', '6M', '1Y', 'ALL'];
const TABS = ['Overview', 'News', 'Fundamentals', 'Statistics'] as const;

const CARD =
  'rounded-[24px] border border-[#E6EBF2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.03)] dark:border-white/10 dark:bg-[#17232F] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_10px_28px_-18px_rgba(0,0,0,0.9)]';

function StatCell({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-[16px] bg-[#F6F8FC] p-3.5 transition-colors duration-200 hover:bg-[#F1F4FA] dark:bg-white/[0.04] dark:hover:bg-white/[0.06]">
      <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#5F6B7C] dark:text-[#93A1B5]">{label}</p>
      <p className={`mt-1 truncate text-[13px] font-bold tabular-nums ${tone ?? 'text-[#17212B] dark:text-white'}`}>
        {value}
      </p>
    </div>
  );
}

export function StockDetailView() {
  const {
    assets,
    selectedTicker,
    watchlist,
    holdings,
    cashBalance,
    toggleWatchlist,
    simulateOrder,
    setActivePage,
    trades,
  } = useRupora();

  const asset = assets.find((a) => a.ticker === selectedTicker) || assets[0];

  const [range, setRange] = useState('1D');
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>('Overview');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoveredTradeId, setHoveredTradeId] = useState<string | null>(null);
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL' | null>(null);
  const [qty, setQty] = useState(100);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const assetTrades = trades.filter((t) => t.ticker === asset.ticker);
  const lastBuy = assetTrades.find((t) => t.side === 'BUY');
  const lastSell = assetTrades.find((t) => t.side === 'SELL');

  const curHolding = holdings.find((h) => h.ticker === asset.ticker);
  const ownedQty = curHolding?.quantity ?? 0;
  const assetRealizedPL = assetTrades
    .filter((t) => t.side === 'SELL')
    .reduce((sum, t) => sum + (t.realizedPL ?? 0), 0);

  const rawSeries = asset.history[range] || asset.history['1D'];
  const series =
    rawSeries.length >= 2 ? rawSeries : [Math.round(asset.price * 0.99), asset.price];

  const rawMin = Math.min(...series);
  const rawMax = Math.max(...series);
  const pad = Math.max(1, (rawMax - rawMin) * 0.25 || rawMax * 0.02);
  const minVal = Math.max(1, rawMin - pad);
  const maxVal = rawMax + pad;
  const span = maxVal - minVal || 1;

  const activeIdx =
    hoverIdx !== null && series[hoverIdx] !== undefined ? hoverIdx : series.length - 1;
  const activePrice = series[activeIdx];

  const diff = asset.price - asset.prevClose;
  const pct = asset.prevClose > 0 ? (diff / asset.prevClose) * 100 : 0;
  const isPos = diff >= 0;
  const isSaved = watchlist.includes(asset.ticker);

  const W = 720;
  const H = 210;
  const coords = series.map((val, i) => ({
    x: (i / Math.max(1, series.length - 1)) * W,
    y: H - ((val - minVal) / span) * (H - 36) - 18,
  }));

  const markerPoints = assetTrades.slice(0, 8).map((tr, idx) => {
    const ratio = Math.max(0.08, Math.min(0.96, tr.pointRatio - idx * 0.06));
    const clampedPrice = Math.max(minVal, Math.min(maxVal, tr.price));
    const x = ratio * W;
    const y = H - ((clampedPrice - minVal) / span) * (H - 36) - 18;
    return { ...tr, x, y };
  });

  const activeTrade = markerPoints.find((m) => m.id === hoveredTradeId) || null;

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${W} ${H} L 0 ${H} Z`;
  const curPt = coords[activeIdx] || coords[coords.length - 1];

  const focusX = activeTrade ? activeTrade.x : curPt ? curPt.x : W;
  const focusY = activeTrade ? activeTrade.y : curPt ? curPt.y : H / 2;
  const pctX = (focusX / W) * 100;
  const pctY = (focusY / H) * 100;
  const tooltipLeftPct = Math.max(10, Math.min(90, pctX));
  const tooltipTopPct = Math.max(14, Math.min(82, pctY));
  const tooltipTranslateX = pctX > 78 ? '-100%' : pctX < 22 ? '0%' : '-50%';
  const tooltipTranslateY = pctY < 28 ? '12px' : 'calc(-100% - 12px)';

  const openSellForm = () => {
    setOrderSide('SELL');
    if (ownedQty > 0) {
      setQty(ownedQty);
    }
  };

  const handleSellAllDirect = () => {
    if (ownedQty <= 0) return;
    if (simulateOrder(asset.ticker, 'SELL', ownedQty)) {
      setOrderSide(null);
    }
  };

  const handleExec = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderSide) return;
    if (simulateOrder(asset.ticker, orderSide, qty)) {
      setOrderSide(null);
    }
  };

  const handleAskAi = async (customPrompt?: string) => {
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker: asset.ticker,
          assetName: asset.name,
          category: asset.category,
          price: asset.price,
          prevClose: asset.prevClose,
          holdingQty: ownedQty,
          avgPrice: curHolding?.avgPrice ?? 0,
          realizedPL: assetRealizedPL,
          prompt: customPrompt ?? aiPrompt,
        }),
      });
      const data = await res.json();
      setAiReply(data.reply || 'Tidak ada respons.');
    } catch {
      setAiReply('Terjadi gangguan saat menghubungi layanan AI.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="page-enter space-y-4">
      {/* ── Bar aksi atas ──────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          onClick={() => setActivePage('market')}
          className="group inline-flex items-center gap-1 rounded-full border border-[#E6EBF2] bg-white py-2 pl-2.5 pr-4 text-[12px] font-semibold text-[#17212B] shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#C9D6EA] hover:bg-[#FAFBFD] active:scale-95 dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
        >
          <ChevronLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
          Market
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF1FF] px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#356DFF] dark:bg-blue-500/15">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#356DFF] opacity-70" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#356DFF]" />
            </span>
            Live
          </span>
          <button
            onClick={() => toggleWatchlist(asset.ticker)}
            aria-pressed={isSaved}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11.5px] font-semibold transition-[transform,background-color,border-color,color] duration-200 active:scale-95 ${
              isSaved
                ? 'border-[#356DFF] bg-[#EAF1FF] text-[#356DFF] dark:bg-blue-500/15'
                : 'border-[#E6EBF2] bg-white text-[#5C6878] hover:border-[#C9D6EA] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" fill={isSaved ? 'currentColor' : 'none'} />
            {isSaved ? 'Dipantau' : 'Pantau'}
          </button>
        </div>
      </div>

      {/* ── Kartu utama harga + chart ──────────────────────────── */}
      <section className={`${CARD} overflow-hidden p-4 sm:p-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] font-bold text-white ring-1 ring-inset ring-black/10 ${tickerBadge(asset.ticker).className}`}
              style={{ backgroundColor: asset.color }}
            >
              {tickerBadge(asset.ticker).label}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h1 className="truncate font-display text-[17px] font-bold tracking-[-0.02em] text-[#17212B] sm:text-[19px] dark:text-white">
                  {asset.name}
                </h1>
                <span className="rounded-md bg-[#F3F5F9] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-[#5F6B7C] dark:text-[#93A1B5] dark:bg-white/[0.07]">
                  {asset.exchange}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">
                {asset.ticker} · {asset.category} · Dimiliki{' '}
                <strong className="font-semibold text-[#17212B] tabular-nums dark:text-white">
                  {ownedQty.toLocaleString('id-ID')}
                </strong>{' '}
                unit
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5F6B7C] dark:text-[#93A1B5]">
              Harga pasar terkini
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2 tabular-nums">
              <span className="font-display text-[clamp(1.6rem,7vw,2.25rem)] font-bold leading-none tracking-[-0.03em] text-[#17212B] dark:text-white">
                {formatNumberID(asset.price)}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11.5px] font-bold ${
                  pnlPillClass(diff)
                }`}
              >
                {diff === 0 ? null : isPos ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {diff > 0 ? '+' : ''}
                {formatNumberID(diff)} · {formatPct(pct)}
              </span>
            </div>
            <p className="mt-1 text-[10.5px] text-[#5F6B7C] dark:text-[#93A1B5] tabular-nums">
              Rentang hari ini {formatIDR(rawMin)} – {formatIDR(rawMax)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setOrderSide('BUY')}
              className="rounded-[13px] bg-[#356DFF] px-4 py-2.5 text-[12px] font-bold text-white shadow-[0_10px_24px_-14px_rgba(53,109,255,0.95)] transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#2558E8] active:scale-[0.97]"
            >
              Beli
            </button>
            <button
              onClick={openSellForm}
              className="rounded-[13px] border border-[#E6EBF2] bg-white px-4 py-2.5 text-[12px] font-bold text-[#17212B] transition-[transform,background-color,border-color] duration-200 hover:border-[#C9D6EA] hover:bg-[#FAFBFD] active:scale-[0.97] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
            >
              Jual
            </button>
            {ownedQty > 0 && (
              <button
                type="button"
                onClick={handleSellAllDirect}
                className="rounded-[13px] bg-[#F05A72]/10 px-3.5 py-2.5 text-[12px] font-bold tabular-nums text-[#C9304A] dark:text-[#FF8AA0] transition-[transform,background-color] duration-200 hover:bg-[#F05A72]/16 active:scale-[0.97]"
              >
                Jual semua
              </button>
            )}
          </div>
        </div>

        {/* Form order */}
        {orderSide && (
          <form
            onSubmit={handleExec}
            className="rise mt-4 rounded-[18px] border border-[#356DFF]/25 bg-[#F5F9FF] p-3.5 dark:border-blue-500/25 dark:bg-blue-500/[0.07]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 text-[11.5px]">
                <p className="font-bold text-[#17212B] dark:text-white">
                  {orderSide === 'BUY' ? 'Beli' : 'Jual'} {asset.ticker}
                  {orderSide === 'SELL' && (
                    <span className="ml-1.5 font-normal text-[#5F6B7C] dark:text-[#93A1B5] tabular-nums">
                      (tersedia {ownedQty.toLocaleString('id-ID')})
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-[#5F6B7C] dark:text-[#93A1B5] tabular-nums">
                  Estimasi{' '}
                  <strong className="font-semibold text-[#356DFF]">{formatIDR(asset.price * qty)}</strong>
                </p>
                <p
                  className={`mt-1 font-semibold tabular-nums ${
                    orderSide === 'BUY' && cashBalance - asset.price * qty < 0
                      ? 'text-[#C9304A] dark:text-[#FF8AA0]'
                      : 'text-[#0A7F58] dark:text-[#4BE0A8]'
                  }`}
                >
                  {orderSide === 'BUY'
                    ? `Sisa kas ${formatIDR(Math.max(0, cashBalance - asset.price * qty))}${
                        cashBalance - asset.price * qty < 0 ? ' — saldo tidak cukup' : ''
                      }`
                    : `Kas setelah jual ${formatIDR(cashBalance + asset.price * qty)}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {orderSide === 'SELL' && ownedQty > 0 && (
                  <button
                    type="button"
                    onClick={() => setQty(ownedQty)}
                    className="rounded-[11px] border border-[#F05A72]/35 bg-white px-2.5 py-2 text-[11px] font-bold tabular-nums text-[#C9304A] dark:text-[#FF8AA0] transition active:scale-95 dark:bg-white/5"
                  >
                    Semua
                  </button>
                )}
                <div className="flex items-center gap-1 rounded-[11px] border border-[#E6EBF2] bg-white px-2.5 py-1.5 transition focus-within:border-[#356DFF] dark:border-white/10 dark:bg-white/[0.06]">
                  <label htmlFor="order-qty" className="text-[9px] font-semibold uppercase tracking-[0.08em] text-[#5F6B7C] dark:text-[#93A1B5]">
                    Unit
                  </label>
                  <input
                    id="order-qty"
                    type="number"
                    min={1}
                    max={orderSide === 'SELL' && ownedQty > 0 ? ownedQty : undefined}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                    className="w-14 bg-transparent text-right text-[11.5px] font-bold tabular-nums text-[#17212B] outline-none dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-[11px] bg-[#356DFF] px-3.5 py-2 text-[11.5px] font-bold text-white transition active:scale-95"
                >
                  Konfirmasi
                </button>
                <button
                  type="button"
                  onClick={() => setOrderSide(null)}
                  className="rounded-[11px] px-2.5 py-2 text-[11.5px] font-semibold text-[#5F6B7C] dark:text-[#93A1B5] transition hover:text-[#5C6878] active:scale-95"
                >
                  Batal
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Chart */}
        <div
          className="relative mt-4 w-full cursor-crosshair select-none"
          onMouseLeave={() => {
            setHoverIdx(null);
            setHoveredTradeId(null);
          }}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            setHoverIdx(Math.round(relX * (series.length - 1)));
          }}
        >
          {(hoverIdx !== null || activeTrade) && (
            <div
              style={{
                left: `${tooltipLeftPct}%`,
                top: `${tooltipTopPct}%`,
                transform: `translate(${tooltipTranslateX}, ${tooltipTranslateY})`,
              }}
              className="pointer-events-none absolute z-10 whitespace-nowrap rounded-xl border border-white/10 bg-[#172A3A] px-2.5 py-1.5 text-white shadow-[0_12px_28px_-14px_rgba(8,15,28,0.7)] tabular-nums"
            >
              {activeTrade ? (
                <>
                  <p
                    className={`text-[9.5px] font-bold uppercase tracking-[0.1em] ${
                      activeTrade.side === 'BUY' ? 'text-[#4BE0A8]' : 'text-[#FF9AAA]'
                    }`}
                  >
                    {activeTrade.side === 'BUY' ? 'Beli' : 'Jual'} · {activeTrade.time}
                  </p>
                  <p className="text-[11.5px] font-bold">
                    {formatIDR(activeTrade.price)} ({activeTrade.quantity.toLocaleString('id-ID')} unit)
                  </p>
                </>
              ) : (
                <>
                  <p className="text-[9.5px] font-medium text-slate-400">Harga · {range}</p>
                  <p className="text-[11.5px] font-bold">{formatIDR(activePrice)}</p>
                </>
              )}
            </div>
          )}

          <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full overflow-visible sm:h-56">
            <defs>
              <linearGradient id="ruporaAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#356DFF" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#356DFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0.2, 0.4, 0.6, 0.8].map((g) => (
              <line
                key={g}
                x1="0"
                y1={H * g}
                x2={W}
                y2={H * g}
                stroke="currentColor"
                className="text-[#E6EBF2] dark:text-white/8"
                strokeDasharray="3 5"
                strokeWidth="1"
              />
            ))}
            <path d={areaPath} fill="url(#ruporaAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke="#356DFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {curPt && !activeTrade && (
              <>
                <line
                  x1={curPt.x}
                  y1="10"
                  x2={curPt.x}
                  y2={H}
                  stroke="#356DFF"
                  strokeDasharray="3 4"
                  strokeWidth="1"
                  strokeOpacity="0.5"
                />
                <circle cx={curPt.x} cy={curPt.y} r="4" fill="#FFFFFF" stroke="#356DFF" strokeWidth="2.5" />
              </>
            )}

            {markerPoints.map((mp) => {
              const isBuy = mp.side === 'BUY';
              const strokeCol = isBuy ? '#16B981' : '#F05A72';
              return (
                <g
                  key={mp.id}
                  onMouseEnter={(e) => {
                    e.stopPropagation();
                    setHoveredTradeId(mp.id);
                  }}
                  onMouseLeave={() => setHoveredTradeId(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={mp.x}
                    cy={mp.y}
                    r={hoveredTradeId === mp.id ? 8.5 : 6.5}
                    fill={strokeCol}
                    fillOpacity="0.2"
                    className="transition-all duration-200"
                  />
                  <circle cx={mp.x} cy={mp.y} r="4" fill="#FFFFFF" stroke={strokeCol} strokeWidth="2.4" />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Rentang */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-0.5 rounded-[12px] bg-[#F3F5F9] p-0.5 dark:bg-white/[0.05]">
            {RANGES.map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRange(r);
                  setHoverIdx(null);
                }}
                className={`rounded-[10px] px-2.5 py-1.5 text-[11px] font-bold transition-[background-color,color,box-shadow] duration-200 ${
                  range === r
                    ? 'bg-white text-[#17212B] shadow-[0_1px_3px_rgba(16,24,40,0.1)] dark:bg-white/15 dark:text-white'
                    : 'text-[#5F6B7C] dark:text-[#93A1B5] hover:text-[#5C6878]'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-[10.5px] text-[#5F6B7C] dark:text-[#93A1B5] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#16B981]" />
              <span>Beli</span>
              <span className="font-semibold text-[#17212B] dark:text-white">
                {lastBuy ? formatIDR(lastBuy.price) : '—'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F05A72]" />
              <span>Jual</span>
              <span className="font-semibold text-[#17212B] dark:text-white">
                {lastSell ? formatIDR(lastSell.price) : '—'}
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* ── Tabs data ──────────────────────────────────────────── */}
      <section className={`${CARD} p-4 sm:p-5`}>
        <div className="flex gap-1 overflow-x-auto border-b border-[#EDF1F6] pb-2 no-scrollbar dark:border-white/8">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative shrink-0 rounded-[10px] px-3 py-1.5 text-[11.5px] font-bold transition-[background-color,color] duration-200 ${
                activeTab === tab
                  ? 'bg-[#172A3A] text-white dark:bg-[#356DFF] dark:text-white'
                  : 'text-[#5F6B7C] dark:text-[#93A1B5] hover:bg-[#F5F7FA] hover:text-[#5C6878] dark:hover:bg-white/[0.06]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div key={activeTab} className="page-enter">
          {activeTab === 'Overview' && (
            <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <StatCell label="Kap. Pasar" value={asset.marketCap} />
              <StatCell label="P/E" value={asset.peRatio} />
              <StatCell label="P/B" value={asset.pbRatio} />
              <StatCell label="Dividen" value={asset.divYield} tone="text-[#0A7F58] dark:text-[#4BE0A8]" />
              <StatCell label="Volume" value={asset.volume} />
              <StatCell
                label="High / Low"
                value={`${formatIDR(asset.high52w)} / ${formatIDR(asset.low52w)}`}
              />
            </div>
          )}

          {activeTab === 'News' && (
            <div className="mt-3.5">
              <article className="rounded-[16px] bg-[#F6F8FC] p-3.5 dark:bg-white/[0.04]">
                <p className="text-[12.5px] font-bold text-[#17212B] dark:text-white">
                  Pergerakan {asset.ticker} menjaga momentum akumulasi sesi ini
                </p>
                <p className="mt-1 text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">
                  Ringkasan Sentimen Pasar Terkini · Hari ini
                </p>
              </article>
            </div>
          )}

          {activeTab === 'Fundamentals' && (
            <p className="mt-3.5 text-[12px] leading-relaxed text-[#5C6878] dark:text-slate-300">
              {asset.description}
            </p>
          )}

          {activeTab === 'Statistics' && (
            <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
              <StatCell label="Penutupan Sebelumnya" value={formatIDR(asset.prevClose)} />
              <StatCell
                label="Rentang 52 Minggu"
                value={`${formatIDR(asset.low52w)} – ${formatIDR(asset.high52w)}`}
              />
            </div>
          )}
        </div>
      </section>

      {/* ── AI Analyst ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-[24px] bg-[#0B1220] p-4 text-white sm:p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(80% 70% at 8% 0%, rgba(53,109,255,0.3) 0%, transparent 60%), radial-gradient(60% 60% at 95% 100%, rgba(79,195,255,0.12) 0%, transparent 65%)',
          }}
        />
        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="inline-flex items-center gap-1.5 font-display text-[14px] font-bold tracking-[-0.01em]">
                <Sparkles className="h-3.5 w-3.5 text-[#7FA8FF]" />
                RUPORA AI Analyst
              </h2>
              <p className="mt-0.5 max-w-md text-[11px] leading-relaxed text-[#8FA6C9]">
                Evaluasi pergerakan harga, posisi kepemilikan, dan risiko {asset.ticker}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                handleAskAi(
                  'Analisis kondisi aset ini, posisi portofolio saya, dan hal yang perlu diperhatikan.'
                )
              }
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 rounded-[12px] bg-white px-3.5 py-2 text-[11.5px] font-bold text-[#0B1220] transition-[transform,background-color] duration-200 hover:bg-[#E9EFFA] active:scale-95 disabled:opacity-60"
            >
              {aiLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Analisis {asset.ticker}
            </button>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={`Tanya AI soal ${asset.ticker}…`}
              className="min-w-0 flex-1 rounded-[12px] border border-white/12 bg-white/[0.06] px-3 py-2.5 text-[11.5px] text-white outline-none transition placeholder:text-[#7C93B4] focus:border-[#356DFF] focus:bg-white/[0.1]"
            />
            <button
              type="button"
              onClick={() => handleAskAi()}
              disabled={aiLoading}
              aria-label="Kirim pertanyaan"
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px] border border-white/12 bg-white/[0.06] text-white transition hover:bg-white/[0.12] active:scale-90 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>

          {aiReply && (
            <div className="rise mt-3 whitespace-pre-line rounded-[14px] border border-white/8 bg-white/[0.05] p-3.5 text-[11.5px] leading-relaxed text-slate-200">
              {aiReply}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}