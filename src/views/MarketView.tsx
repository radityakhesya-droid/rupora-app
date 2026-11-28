'use client';

import React, { useMemo, useState } from 'react';
import { Wallet, TrendingUp, Zap, X, Scale, PieChart, Check, Layers } from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { formatIDR, formatPct } from '@/utils/formatters';
import { Sparkline } from '@/components/Sparkline';
import { LiveBadge } from '@/components/LiveBadge';
import { AssetCategory } from '@/types/market';
import {
  BatchAllocationMode,
  BatchCategoryFilter,
  planBatchInvestment,
} from '@/lib/batchInvest';

const CATEGORIES: AssetCategory[] = ['Saham', 'Indeks', 'ETF', 'Komoditas', 'Kripto'];

export function MarketView() {
  const { assets, cashBalance, holdings, openStockDetail, investInAllMarket } = useRupora();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<AssetCategory>('Saham');
  const [batchOpen, setBatchOpen] = useState(false);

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
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-bold">Market</h1>
          <LiveBadge />
        </div>
        <button
          type="button"
          onClick={() => setBatchOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#356DFF] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#2558E8]"
        >
          <Zap className="h-3.5 w-3.5" />
          Investasi Market
        </button>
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

      {batchOpen && (
        <BatchInvestModal
          onClose={() => setBatchOpen(false)}
          defaultCategory={cat}
          onSubmit={(amount, mode, category) => {
            const result = investInAllMarket(amount, mode, category);
            if (result.ok) setBatchOpen(false);
            return result.ok;
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------- modal --- */

const MODES: { key: BatchAllocationMode; label: string; hint: string; icon: React.ReactNode }[] = [
  {
    key: 'equal',
    label: 'Bagi Rata',
    hint: 'Nominal dibagi merata ke semua aset',
    icon: <Scale className="h-4 w-4" />,
  },
  {
    key: 'market',
    label: 'Bobot Pasar',
    hint: 'Proporsional kapitalisasi / kategori',
    icon: <PieChart className="h-4 w-4" />,
  },
];

const CATEGORY_OPTIONS: BatchCategoryFilter[] = [
  'all',
  'Saham',
  'Indeks',
  'ETF',
  'Komoditas',
  'Kripto',
];

function BatchInvestModal({
  onClose,
  onSubmit,
  defaultCategory,
}: {
  onClose: () => void;
  onSubmit: (amount: number, mode: BatchAllocationMode, category: BatchCategoryFilter) => boolean;
  defaultCategory: BatchCategoryFilter;
}) {
  const { assets, cashBalance } = useRupora();
  const [rawAmount, setRawAmount] = useState('');
  const [mode, setMode] = useState<BatchAllocationMode>('equal');
  const [category, setCategory] = useState<BatchCategoryFilter>(defaultCategory);

  const amount = Math.max(0, Math.floor(Number(rawAmount.replace(/[^\d]/g, '')) || 0));

  const plan = useMemo(
    () =>
      planBatchInvestment({
        assets,
        amount,
        mode,
        category,
        maxAmount: cashBalance,
      }),
    [assets, amount, mode, category, cashBalance]
  );

  const overBudget = amount > cashBalance;

  const canExecute = plan.allocations.length > 0 && plan.totalCost <= cashBalance;

  const applyPreset = (ratio: number) => {
    setRawAmount(String(Math.floor(cashBalance * ratio)));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[26px] bg-white shadow-2xl dark:bg-slate-900 sm:rounded-[26px]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E8EDF3] p-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-bold">Investasi Semua Perusahaan</h2>
            <p className="text-[11px] text-[#8B95A5]">
              Borong seluruh aset market sekaligus dalam satu transaksi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#8B95A5] hover:bg-[#F3F5F9] dark:hover:bg-slate-800"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Saldo kas */}
          <div className="flex items-center justify-between rounded-2xl bg-[#EAF1FF]/70 px-3.5 py-3 dark:bg-slate-800/70">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#356DFF]">
              Saldo Cash
            </span>
            <span className="font-display text-sm font-bold tabular-nums text-[#17212B] dark:text-white">
              {formatIDR(cashBalance)}
            </span>
          </div>

          {/* Nominal */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-[#8B95A5]">
              Total Modal Investasi
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-lg font-bold text-[#8B95A5]">
                Rp
              </span>
              <input
                inputMode="numeric"
                value={rawAmount ? Number(rawAmount).toLocaleString('id-ID') : ''}
                onChange={(e) => setRawAmount(e.target.value.replace(/\D/g, ''))}
                placeholder="1.000.000"
                className="w-full rounded-2xl border border-[#E8EDF3] py-3 pl-12 pr-4 font-display text-lg font-bold tabular-nums dark:border-slate-800 dark:bg-slate-800"
              />
            </div>
            <div className="flex gap-2">
              {[
                { label: '25%', ratio: 0.25 },
                { label: '50%', ratio: 0.5 },
                { label: '100%', ratio: 1 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p.ratio)}
                  className={`flex-1 rounded-xl border py-2 text-xs font-semibold transition ${
                    rawAmount === String(Math.floor(cashBalance * p.ratio))
                      ? 'border-[#356DFF] bg-[#EAF1FF] text-[#356DFF]'
                      : 'border-[#E8EDF3] text-[#356DFF] hover:bg-[#EAF1FF] dark:border-slate-800'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {overBudget && (
              <p className="text-[11px] font-semibold text-[#F05A72]">
                Nominal melebihi saldo cash — alokasi otomatis dibatasi ke {formatIDR(cashBalance)}.
              </p>
            )}
          </div>

          {/* Mode alokasi */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-[#8B95A5]">
              Mode Alokasi
            </label>
            <div className="grid grid-cols-2 gap-2">
              {MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMode(m.key)}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
                    mode === m.key
                      ? 'border-[#356DFF] bg-[#EAF1FF]/60'
                      : 'border-[#E8EDF3] hover:border-[#356DFF]/40 dark:border-slate-800'
                  }`}
                >
                  <span
                    className={`flex items-center gap-1.5 text-xs font-bold ${
                      mode === m.key ? 'text-[#356DFF]' : 'text-[#17212B] dark:text-white'
                    }`}
                  >
                    {m.icon}
                    {m.label}
                  </span>
                  <span className="text-[10px] leading-tight text-[#8B95A5]">{m.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Filter kategori */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-[#8B95A5]">
              Cakupan Aset
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                    category === c
                      ? 'bg-[#172A3A] text-white'
                      : 'bg-[#F3F5F9] text-[#8B95A5] dark:bg-slate-800'
                  }`}
                >
                  {c === 'all' ? 'Semua Aset' : c}
                </button>
              ))}
            </div>
          </div>

          {/* Pratinjau */}
          <div className="rounded-2xl border border-[#E8EDF3] p-3.5 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#8B95A5]">
              <Layers className="h-3.5 w-3.5" />
              Ringkasan Pratinjau
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 text-xs tabular-nums">
              <PreviewStat label="Perusahaan Dibeli" value={`${plan.allocations.length} aset`} />
              <PreviewStat label="Total Biaya" value={formatIDR(plan.totalCost)} />
              <PreviewStat
                label="Saldo Kas Sisa"
                value={formatIDR(Math.max(0, cashBalance - plan.totalCost))}
              />
              <PreviewStat
                label="Tidak Terbeli"
                value={`${plan.skipped} aset`}
                muted={plan.skipped === 0}
              />
            </div>

            {plan.allocations.length > 0 && (
              <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto border-t border-dashed border-[#E8EDF3] pt-2.5 dark:border-slate-800">
                {plan.allocations.map((a) => (
                  <div
                    key={a.ticker}
                    className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                  >
                    <span className="truncate font-semibold text-[#17212B] dark:text-white">
                      {a.ticker}
                    </span>
                    <span className="shrink-0 text-[#8B95A5]">
                      {a.quantity.toLocaleString('id-ID')} unit
                    </span>
                    <span className="shrink-0 font-semibold">{formatIDR(a.cost)}</span>
                  </div>
                ))}
              </div>
            )}

            {plan.allocations.length === 0 && (
              <p className="mt-3 rounded-xl bg-[#FFF4E5] px-3 py-2.5 text-[11px] leading-relaxed text-[#8A5A00] dark:bg-amber-500/10 dark:text-amber-300">
                Nominal ini belum cukup untuk membeli 1 unit aset apa pun di cakupan yang
                dipilih. Naikkan nominal atau pilih cakupan yang lebih murah (mis. Saham
                Indonesia).
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-[#E8EDF3] p-4 dark:border-slate-800">
          <button
            type="button"
            disabled={!canExecute}
            onClick={() => onSubmit(amount, mode, category)}
            className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold text-white transition ${
              canExecute
                ? 'bg-[#356DFF] hover:bg-[#2558E8]'
                : 'cursor-not-allowed bg-[#C7D2E3] dark:bg-slate-700'
            }`}
          >
            <Check className="h-4 w-4" />
            Konfirmasi Beli {plan.allocations.length > 0 ? `${plan.allocations.length} Aset` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}

function PreviewStat({
  label,
  value,
  muted = false,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="rounded-xl bg-[#F3F5F9]/80 px-2.5 py-2 dark:bg-slate-800/70">
      <p className="text-[10px] text-[#8B95A5]">{label}</p>
      <p
        className={`mt-0.5 text-xs font-bold ${
          muted ? 'text-[#8B95A5]' : 'text-[#17212B] dark:text-white'
        }`}
      >
        {value}
      </p>
    </div>
  );
}
