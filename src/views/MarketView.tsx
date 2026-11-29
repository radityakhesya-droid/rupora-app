'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Layers,
  PieChart,
  Scale,
  Search,
  TrendingUp,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { formatIDR, formatPct, pnlPillClass, tickerBadge } from '@/utils/formatters';
import { Sparkline } from '@/components/Sparkline';
import { LiveBadge } from '@/components/LiveBadge';
import { AssetCategory } from '@/types/market';
import { BatchAllocationMode, BatchCategoryFilter, planBatchInvestment } from '@/lib/batchInvest';

const CATEGORIES: AssetCategory[] = ['Saham', 'Indeks', 'ETF', 'Komoditas', 'Kripto'];

const CARD =
  'rounded-[24px] border border-[#E6EBF2] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04),0_1px_3px_rgba(16,24,40,0.03)] dark:border-white/10 dark:bg-[#17232F] dark:shadow-[0_1px_2px_rgba(0,0,0,0.4),0_10px_28px_-18px_rgba(0,0,0,0.9)]';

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
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#17212B] dark:text-white">
              Market
            </h1>
            <LiveBadge />
          </div>
          <p className="mt-1 text-[12.5px] text-[#5F6B7C] dark:text-[#93A1B5]">
            {filtered.length} aset tersedia · harga bergerak tiap detik
          </p>
        </div>

        <button
          type="button"
          onClick={() => setBatchOpen(true)}
          className="group inline-flex items-center gap-1.5 rounded-full bg-[#356DFF] px-4 py-2 text-[12px] font-bold text-white shadow-[0_10px_24px_-12px_rgba(53,109,255,0.95)] transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#2558E8] active:scale-[0.97]"
        >
          <Zap className="h-3.5 w-3.5 transition-transform duration-300 group-hover:scale-110" fill="currentColor" />
          Investasi Market
        </button>
      </div>

      {/* Ringkasan saldo & portofolio */}
      <section className={`${CARD} flex flex-wrap items-center gap-4 p-4 sm:p-5`}>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EAF1FF] to-[#F6FAFF] text-[#356DFF] ring-1 ring-inset ring-[#356DFF]/12 dark:from-blue-500/20 dark:to-blue-500/5">
            <Wallet className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5F6B7C] dark:text-[#93A1B5]">
              Saldo Tersedia
            </p>
            <p className="font-display text-[19px] font-bold tabular-nums text-[#17212B] dark:text-white">
              {formatIDR(cashBalance)}
            </p>
          </div>
        </div>

        <div className="ml-auto text-right">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5F6B7C] dark:text-[#93A1B5]">
            Nilai Portofolio
          </p>
          <p
            className={`font-display text-[16px] font-bold tabular-nums ${
              portfolioValue > 0 ? 'text-[#0A7F58] dark:text-[#4BE0A8]' : 'text-[#17212B] dark:text-white'
            }`}
          >
            {formatIDR(portfolioValue)}
          </p>
        </div>
      </section>

      {/* Pencarian + kategori */}
      <div className="space-y-3">
        <div className="group relative">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B4BECD] transition-colors duration-200 group-focus-within:text-[#356DFF]"
            strokeWidth={2}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari saham, perusahaan, atau kode..."
            className="w-full rounded-[16px] border border-[#E6EBF2] bg-white py-3 pl-11 pr-10 text-[13px] text-[#17212B] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-[#B4BECD] focus:border-[#356DFF] focus:shadow-[0_0_0_3px_rgba(53,109,255,0.1)] dark:border-white/8 dark:bg-[#111B28] dark:text-white"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#B4BECD] transition hover:bg-[#F3F5F9] hover:text-[#5C6878] active:scale-90 dark:hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 no-scrollbar">
          {CATEGORIES.map((c) => {
            const active = cat === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                aria-pressed={active}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11.5px] font-semibold transition-[transform,background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
                  active
                    ? 'bg-[#172A3A] text-white shadow-[0_6px_16px_-10px_rgba(23,42,58,0.9)] dark:bg-[#356DFF] dark:text-white'
                    : 'border border-[#E6EBF2] bg-white text-[#5F6B7C] dark:text-[#93A1B5] hover:border-[#C9D6EA] hover:text-[#5C6878] dark:border-white/8 dark:bg-white/[0.03]'
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>

      {/* Daftar aset */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item, idx) => {
          const diff = item.price - item.prevClose;
          const pct = item.prevClose > 0 ? (diff / item.prevClose) * 100 : 0;
          const owned = holdings.find((h) => h.ticker === item.ticker);
          const isPos = diff >= 0;

          return (
            <button
              key={`${item.ticker}-${idx}`}
              type="button"
              onClick={() => openStockDetail(item.ticker)}
              className={`rise card-lift group w-full overflow-hidden ${CARD} p-4 text-left hover:border-[#356DFF]/35`}
              style={{ ['--i' as string]: Math.min(idx, 9) }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-bold text-white ring-1 ring-inset ring-black/5 ${tickerBadge(item.ticker).className}`}
                    style={{ backgroundColor: item.color }}
                  >
                    {tickerBadge(item.ticker).label}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold text-[#17212B] dark:text-white">
                      {item.ticker}
                    </p>
                    <p className="truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">{item.name}</p>
                  </div>
                </div>
                <span className="shrink-0 opacity-90 transition-opacity duration-200 group-hover:opacity-100">
                  <Sparkline data={item.history['1D']} positive={isPos} width={64} height={26} />
                </span>
              </div>

              <div className="mt-3.5 flex items-end justify-between gap-2 tabular-nums">
                <span className="font-display text-[14.5px] font-bold text-[#17212B] dark:text-white">
                  {formatIDR(item.price)}
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                    pnlPillClass(diff)
                  }`}
                >
                  {formatPct(pct)}
                </span>
              </div>

              {owned && (
                <p className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-[#16B981]/10 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#0A7F58] dark:text-[#4BE0A8]">
                  <TrendingUp className="h-3 w-3" />
                  Dimiliki {owned.quantity.toLocaleString('id-ID')} unit
                </p>
              )}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className={`${CARD} px-6 py-12 text-center`}>
          <Search className="mx-auto h-6 w-6 text-[#C2CBDA]" strokeWidth={1.6} />
          <p className="mt-2 text-[12.5px] text-[#5F6B7C] dark:text-[#93A1B5]">
            Tidak ada aset yang cocok dengan &ldquo;{search}&rdquo;.
          </p>
        </div>
      )}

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

const CATEGORY_OPTIONS: BatchCategoryFilter[] = ['all', 'Saham', 'Indeks', 'ETF', 'Komoditas', 'Kripto'];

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
      className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0A1220]/55 backdrop-blur-[2px] p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Investasi semua aset market"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="page-enter flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-white shadow-[0_-20px_70px_-20px_rgba(8,15,28,0.5)] dark:bg-[#0F1928] sm:rounded-[26px] sm:shadow-[0_30px_80px_-30px_rgba(8,15,28,0.6)]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#EDF1F6] p-4 dark:border-white/8">
          <div>
            <h2 className="font-display text-[15px] font-bold tracking-[-0.01em] text-[#17212B] dark:text-white">
              Investasi Semua Perusahaan
            </h2>
            <p className="mt-0.5 text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">
              Borong seluruh aset market sekaligus dalam satu transaksi
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#5F6B7C] dark:text-[#93A1B5] transition hover:bg-[#F3F5F9] active:scale-90 dark:hover:bg-white/10"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="flex items-center justify-between rounded-[16px] border border-[#356DFF]/12 bg-[#F5F9FF] px-3.5 py-3 dark:border-blue-500/20 dark:bg-blue-500/8">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#356DFF]">
              Saldo Cash
            </span>
            <span className="font-display text-[13.5px] font-bold tabular-nums text-[#17212B] dark:text-white">
              {formatIDR(cashBalance)}
            </span>
          </div>

          <div className="space-y-2">
            <label className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#5F6B7C] dark:text-[#93A1B5]">
              Total Modal Investasi
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-base font-bold text-[#B4BECD]">
                Rp
              </span>
              <input
                inputMode="numeric"
                value={rawAmount ? Number(rawAmount).toLocaleString('id-ID') : ''}
                onChange={(e) => setRawAmount(e.target.value.replace(/\D/g, ''))}
                placeholder="1.000.000"
                className="w-full rounded-[16px] border border-[#E6EBF2] bg-[#FAFBFD] py-3 pl-12 pr-4 font-display text-[16px] font-bold tabular-nums text-[#17212B] outline-none transition-[border-color,background-color,box-shadow] duration-200 focus:border-[#356DFF] focus:bg-white focus:shadow-[0_0_0_3px_rgba(53,109,255,0.12)] dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
              />
            </div>
            <div className="flex gap-2">
              {[
                { label: '25%', ratio: 0.25 },
                { label: '50%', ratio: 0.5 },
                { label: '100%', ratio: 1 },
              ].map((p) => {
                const active = rawAmount === String(Math.floor(cashBalance * p.ratio));
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyPreset(p.ratio)}
                    className={`flex-1 rounded-xl border py-2 text-[11.5px] font-bold transition-[transform,background-color,border-color,color] duration-200 active:scale-95 ${
                      active
                        ? 'border-[#356DFF] bg-[#EAF1FF] text-[#356DFF]'
                        : 'border-[#E6EBF2] text-[#5C6878] hover:border-[#C9D6EA] hover:bg-[#FAFBFD] dark:border-white/10 dark:text-slate-300'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            {overBudget && (
              <p className="text-[11px] font-semibold leading-relaxed text-[#C9304A] dark:text-[#FF8AA0]">
                Nominal melebihi saldo cash — alokasi otomatis dibatasi ke {formatIDR(cashBalance)}.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#5F6B7C] dark:text-[#93A1B5]">
              Mode Alokasi
            </label>
            <div className="grid grid-cols-2 gap-2">
              {MODES.map((m) => {
                const active = mode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMode(m.key)}
                    aria-pressed={active}
                    className={`flex flex-col items-start gap-1 rounded-[16px] border p-3 text-left transition-[transform,background-color,border-color] duration-200 active:scale-[0.98] ${
                      active
                        ? 'border-[#356DFF] bg-[#F5F9FF] dark:bg-blue-500/10'
                        : 'border-[#E6EBF2] hover:border-[#C9D6EA] dark:border-white/10'
                    }`}
                  >
                    <span
                      className={`flex items-center gap-1.5 text-[11.5px] font-bold ${
                        active ? 'text-[#356DFF]' : 'text-[#17212B] dark:text-white'
                      }`}
                    >
                      {m.icon}
                      {m.label}
                    </span>
                    <span className="text-[10px] leading-tight text-[#5F6B7C] dark:text-[#93A1B5]">{m.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#5F6B7C] dark:text-[#93A1B5]">
              Cakupan Aset
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_OPTIONS.map((c) => {
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    aria-pressed={active}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition-[transform,background-color,color] duration-200 active:scale-95 ${
                      active
                        ? 'bg-[#172A3A] text-white dark:bg-[#356DFF] dark:text-white'
                        : 'bg-[#F3F5F9] text-[#5F6B7C] dark:text-[#93A1B5] hover:text-[#5C6878] dark:bg-white/[0.05]'
                    }`}
                  >
                    {c === 'all' ? 'Semua Aset' : c}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-[16px] border border-[#E6EBF2] p-3.5 dark:border-white/8">
            <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#5F6B7C] dark:text-[#93A1B5]">
              <Layers className="h-3.5 w-3.5" />
              Ringkasan Pratinjau
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <PreviewStat label="Aset Dibeli" value={`${plan.allocations.length} aset`} />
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
              <div className="mt-3 max-h-40 space-y-1 overflow-y-auto border-t border-dashed border-[#E6EBF2] pt-2.5 dark:border-white/10">
                {plan.allocations.map((a) => (
                  <div
                    key={a.ticker}
                    className="flex items-center justify-between gap-2 rounded-lg px-1 py-0.5 text-[11px] tabular-nums"
                  >
                    <span className="truncate font-semibold text-[#17212B] dark:text-white">
                      {a.ticker}
                    </span>
                    <span className="shrink-0 text-[#5F6B7C] dark:text-[#93A1B5]">
                      {a.quantity.toLocaleString('id-ID')} unit
                    </span>
                    <span className="shrink-0 font-semibold text-[#17212B] dark:text-white">
                      {formatIDR(a.cost)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {plan.allocations.length === 0 && (
              <p className="mt-3 rounded-xl bg-[#FFF4E5] px-3 py-2.5 text-[11px] leading-relaxed text-[#8A5A00] dark:bg-amber-500/10 dark:text-amber-300">
                Nominal ini belum cukup untuk membeli 1 unit aset apa pun di cakupan yang dipilih.
                Naikkan nominal atau pilih cakupan yang lebih murah (mis. Saham Indonesia).
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-[#EDF1F6] p-4 dark:border-white/8">
          <button
            type="button"
            disabled={!canExecute}
            onClick={() => onSubmit(amount, mode, category)}
            className={`flex w-full items-center justify-center gap-2 rounded-[16px] py-3 text-[13px] font-bold text-white transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              canExecute
                ? 'bg-[#356DFF] shadow-[0_12px_26px_-14px_rgba(53,109,255,0.95)] hover:bg-[#2558E8] active:scale-[0.99]'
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
    <div className="rounded-xl bg-[#F7F9FC] px-2.5 py-2 dark:bg-white/[0.04]">
      <p className="text-[10px] text-[#5F6B7C] dark:text-[#93A1B5]">{label}</p>
      <p
        className={`mt-0.5 text-[11.5px] font-bold tabular-nums ${
          muted ? 'text-[#5F6B7C]' : 'text-[#17212B] dark:text-white'
        }`}
      >
        {value}
      </p>
    </div>
  );
}