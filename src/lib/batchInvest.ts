import type { AssetCategory, AssetItem } from '@/types/market';

/**
 * Perencana investasi borongan ("all-market").
 *
 * Fungsi di file ini murni (tanpa state/IO) supaya pratinjau di modal dan
 * eksekusi di context memakai perhitungan yang identik.
 */

export type BatchAllocationMode = 'equal' | 'market';
export type BatchCategoryFilter = AssetCategory | 'all';

export interface BatchAllocation {
  ticker: string;
  name: string;
  price: number;
  quantity: number;
  cost: number;
}

export interface BatchPlan {
  allocations: BatchAllocation[];
  /** Total dana yang benar-benar terpakai (≤ requested). */
  totalCost: number;
  /** Sisa dana yang tidak terpakai karena pembulatan unit. */
  remaining: number;
  /** Dana yang diminta setelah dipotong saldo kas. */
  requested: number;
  /** Jumlah aset yang tidak bisa dibeli karena harga 1 unit > jatah. */
  skipped: number;
}

/**
 * "Rp 1.275,8 T" → 1.2758e15. Satuan M = miliar (1e9), T = triliun (1e12).
 * Label non-angka ("Global Benchmark", "Komoditas") menghasilkan 0.
 */
export function parseMarketCap(asset: Pick<AssetItem, 'marketCap'>): number {
  const raw = (asset.marketCap || '').trim();
  const match = raw.match(/([\d.,]+)\s*([TMB]?)\s*$/i);
  if (!match) return 0;

  const numeric = match[1].replace(/\./g, '').replace(',', '.');
  const value = Number(numeric);
  if (!Number.isFinite(value) || value <= 0) return 0;

  const unit = match[2].toUpperCase();
  const multiplier = unit === 'T' ? 1e12 : unit === 'M' ? 1e9 : 1;
  return value * multiplier;
}

function median(values: number[]): number {
  if (values.length === 0) return 1;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function filterBatchCandidates(
  assets: AssetItem[],
  category: BatchCategoryFilter
): AssetItem[] {
  const tradable = assets.filter((a) => a.price > 0);
  return category === 'all' ? tradable : tradable.filter((a) => a.category === category);
}

function allocationOf(asset: AssetItem, budget: number): BatchAllocation | null {
  const quantity = Math.floor(budget / asset.price);
  if (quantity <= 0) return null;
  return {
    ticker: asset.ticker,
    name: asset.name,
    price: asset.price,
    quantity,
    cost: quantity * asset.price,
  };
}

/**
 * Bagi rata: nominal dibagi jumlah aset; aset yang harga satu unitnya melebihi
 * jatah dikeluarkan dari pool lalu sisa pool dibagi ulang (berulang sampai stabil).
 */
function planEqual(candidates: AssetItem[], total: number): BatchAllocation[] {
  let pool = candidates.filter((a) => a.price <= total);
  for (;;) {
    if (pool.length === 0) return [];
    const perAsset = total / pool.length;
    const next = pool.filter((a) => a.price <= perAsset);
    if (next.length === pool.length) {
      return pool
        .map((asset) => allocationOf(asset, perAsset))
        .filter((a): a is BatchAllocation => a !== null);
    }
    if (next.length === 0) return [];
    pool = next;
  }
}

/**
 * Bobot pasar: setiap perusahaan yang terjangkau dijamin 1 unit dulu (tanpa ini
 * satu emiten raksasa seperti NVDA menyedot hampir seluruh dana dan borongan
 * hanya membeli 2–3 aset), lalu sisa dana dialokasikan proporsional terhadap
 * kapitalisasi. Aset tanpa angka kapitalisasi (indeks, kurs, komoditas) memakai
 * median kapitalisasi pool agar tidak mendominasi maupun hilang.
 */
function planMarketWeighted(candidates: AssetItem[], total: number): BatchAllocation[] {
  if (candidates.length === 0) return [];

  const caps = candidates.map((asset) => parseMarketCap(asset));
  const fallback = median(caps.filter((cap) => cap > 0));

  // 1) Jaminan 1 unit: urutkan dari yang termurah agar jumlah perusahaan
  //    terbanyak ikut, lalu sisa anggaran dipakai untuk pembobotan.
  const sorted = candidates
    .map((asset, idx) => ({ asset, weight: caps[idx] > 0 ? caps[idx] : fallback }))
    .sort((a, b) => a.asset.price - b.asset.price);

  const guaranteed: { asset: AssetItem; weight: number }[] = [];
  let spent = 0;
  for (const entry of sorted) {
    if (entry.weight <= 0) continue;
    if (spent + entry.asset.price > total) continue;
    guaranteed.push(entry);
    spent += entry.asset.price;
  }

  if (guaranteed.length === 0) return planEqual(candidates, total);

  // 2) Sisa dana dibagi proporsional kapitalisasi; unit ekstra dibatasi agar
  //    alokasi tetap wajar dan bukan seluruh sisa jatuh ke satu emiten.
  const weightSum = guaranteed.reduce((sum, x) => sum + x.weight, 0);
  const leftover = total - spent;
  return guaranteed.map((entry) => {
    const share = weightSum > 0 ? leftover * (entry.weight / weightSum) : 0;
    const budget = entry.asset.price + Math.max(0, share);
    const quantity = Math.max(1, Math.floor(budget / entry.asset.price));
    const capped = Math.min(quantity, Math.floor(total / entry.asset.price));
    return {
      ticker: entry.asset.ticker,
      name: entry.asset.name,
      price: entry.asset.price,
      quantity: capped,
      cost: capped * entry.asset.price,
    };
  });
}

export function planBatchInvestment(input: {
  assets: AssetItem[];
  amount: number;
  mode: BatchAllocationMode;
  category?: BatchCategoryFilter;
  /** Batas dana (saldo kas). Nominal di atasnya dipotong. */
  maxAmount: number;
}): BatchPlan {
  const { assets, amount, mode, category = 'all', maxAmount } = input;
  const requested = Math.max(0, Math.min(Math.floor(amount), Math.floor(maxAmount)));

  if (requested <= 0) {
    return { allocations: [], totalCost: 0, remaining: 0, requested, skipped: 0 };
  }

  const candidates = filterBatchCandidates(assets, category);
  const allocations =
    mode === 'equal' ? planEqual(candidates, requested) : planMarketWeighted(candidates, requested);

  const totalCost = allocations.reduce((sum, a) => sum + a.cost, 0);
  return {
    allocations,
    totalCost,
    remaining: Math.max(0, requested - totalCost),
    requested,
    skipped: Math.max(0, candidates.length - allocations.length),
  };
}
