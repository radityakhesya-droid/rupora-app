'use client';

import React, { useState } from 'react';
import { Wallet, TrendingUp } from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { formatIDR, formatPct } from '@/utils/formatters';
import { Sparkline } from '@/components/Sparkline';
import { AssetCategory } from '@/types/market';

const CATEGORIES: AssetCategory[] = ['Saham', 'Indeks', 'ETF', 'Komoditas', 'Kripto'];

export function MarketView() {
  const { assets, cashBalance, holdings, openStockDetail } = useRupora();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<AssetCategory>('Saham');

  const filtered = assets.filter((a) =>
    !search.trim()
      ? a.category === cat
      : a.ticker.toLowerCase().includes(search.toLowerCase()) ||
        a.name.toLowerCase().includes(search.toLowerCase())
  );

  const portfolioValue = holdings.reduce((acc, h) => {
    const px = assets.find((a) => a.ticker === h.ticker)?.price ?? h.avgPrice;
    return acc + px * h.quantity;
  }, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl font-bold">Market</h1>
        <span className="rounded-full bg-[#EAF1FF] px-3 py-1 text-xs font-semibold text-[#356DFF]">
          Investasi Market
        </span>
      </div>

      {/* Daya beli user yang sedang login */}
      <section className="flex flex-wrap items-center gap-3 rounded-[22px] border border-[#E8EDF3] bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#356DFF]">
          <Wallet className="h-5 w-5" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8B95A5]">
            Saldo Tersedia
          </p>
          <p className="font-display text-xl font-bold tabular-nums text-[#17212B] dark:text-white">
            {formatIDR(cashBalance)}
          </p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8B95A5]">
            Nilai Portofolio
          </p>
          <p className="font-display text-base font-bold tabular-nums text-[#16B981]">
            {formatIDR(portfolioValue)}
          </p>
        </div>
      </section>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari saham, perusahaan, atau kode..."
        className="w-full rounded-2xl border border-[#E8EDF3] bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900"
      />

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`${
              cat === c ? 'bg-[#356DFF] text-white' : 'bg-white text-[#8B95A5]'
            } rounded-2xl px-4 py-2 text-xs font-semibold`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item, idx) => {
          const pct = ((item.price - item.prevClose) / item.prevClose) * 100;
          const owned = holdings.find((h) => h.ticker === item.ticker);
          return (
            <div
              key={`${item.ticker}-${idx}`}
              onClick={() => openStockDetail(item.ticker)}
              className="cursor-pointer rounded-[22px] border border-[#E8EDF3] bg-white p-4 transition hover:border-[#356DFF]/40 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex justify-between">
                <div>
                  <p className="text-sm font-bold">{item.ticker}</p>
                  <p className="text-xs text-[#8B95A5]">{item.name}</p>
                </div>
                <Sparkline data={item.history['1D']} positive={pct >= 0} />
              </div>
              <div className="mt-3 flex justify-between text-xs tabular-nums">
                <span className="font-bold">{formatIDR(item.price)}</span>
                <span className={pct >= 0 ? 'text-[#16B981]' : 'text-[#F05A72]'}>
                  {formatPct(pct)}
                </span>
              </div>
              {owned && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#16B981]/10 px-2 py-0.5 text-[10px] font-semibold text-[#16B981] tabular-nums">
                  <TrendingUp className="h-3 w-3" />
                  Dimiliki {owned.quantity.toLocaleString('id-ID')} unit
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}