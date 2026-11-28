import type { AssetItem } from '@/types/market';

/**
 * Market simulation engine.
 *
 * Harga disimpan sebagai float penuh (AssetItem.price / history hanya dibulatkan
 * saat dirender) sehingga saham berharga kecil seperti GOTO tetap bergerak tanpa
 * "terkunci" di satu nilai integer.
 */

export type MarketRegime = 'bull' | 'bear';

export interface PriceImpactResult {
  nextPrice: number;
  impactPct: number;
}

const MIN_PRICE = 10;
const MEAN_REVERSION = 0.045;
const TREND_DRIFT = 0.0022;
const FAT_TAIL_CHANCE = 0.045;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function gaussian(): number {
  // Box-Muller: deret normal standar yang lebih halus daripada uniform dijumlah.
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Saham murah butuh step relatif lebih besar supaya tidak membulat menjadi garis lurus. */
export function tickVolatility(asset: Pick<AssetItem, 'price' | 'category'>): number {
  const base =
    asset.category === 'Kripto' ? 0.011 : asset.category === 'Komoditas' ? 0.004 : 0.0078;
  if (asset.price < 150) return base * 5;
  if (asset.price < 800) return base * 2;
  if (asset.price < 3000) return base * 1.15;
  return base;
}

function volatilityMultiplier(asset: AssetItem, tickIndex = 0): number {
  const cycle = 1 + Math.sin(tickIndex * 0.27 + asset.ticker.length) * 0.35;
  const momentum = asset.prevClose > 0 ? clamp(asset.price / asset.prevClose, 0.8, 1.2) : 1;
  // Saham hasil pembulatan yang tidak bergerak tidak boleh mati — paksa amplitudo naik.
  const stale = Math.abs(asset.price - asset.prevClose) < 1e-9 ? 1.4 : 1;
  return cycle * (0.6 + momentum * 0.4) * stale;
}

/**
 * Satu langkah harga: micro-trend (bull/bear), mean-reversion ke anchor,
 * volatilitas acak berbobot dan spike fat-tail sesekali.
 */
export function nextTickPrice(
  asset: AssetItem,
  tickIndex = 0,
  regime: MarketRegime = 'bull'
): number {
  const base = tickVolatility(asset);
  const sigma = base * volatilityMultiplier(asset, tickIndex);

  const noise = gaussian();
  const spike = Math.random() < FAT_TAIL_CHANCE ? gaussian() * 3.2 : 0;
  const deviation = asset.prevClose > 0 ? (asset.prevClose - asset.price) / asset.prevClose : 0;
  // Makin jauh dari anchor, makin kuat tarikannya — mencegah random walk kabur.
  const reversal = deviation * MEAN_REVERSION * (1 + Math.abs(deviation) * 6);
  const trend = regime === 'bull' ? TREND_DRIFT : -TREND_DRIFT;

  const pct = trend + reversal + (noise + spike) * sigma;
  const bounded = clamp(pct, -0.14, 0.14);
  const raw = asset.price * (1 + bounded);
  // Batasi penyimpangan total terhadap harga acuan harian agar tetap masuk akal.
  const anchor = asset.prevClose > 0 ? asset.prevClose : asset.price;
  return Math.max(MIN_PRICE, clamp(raw, anchor * 0.62, anchor * 1.55));
}

/** Rata-rata volume transaksi harian per aset, dipakai untuk menakar likuiditas price impact. */
export function dailyTurnover(asset: Pick<AssetItem, 'price'>): number {
  // Dasar: ~120 ribu unit setara harga → Rp 8,9 juta untuk GOTO, Rp 1,2 miliar untuk BBCA.
  return Math.max(20_000_000, asset.price * 120_000);
}

/**
 * Price impact dari transaksi user. Beli → harga naik, jual → harga turun.
 * Sisi jual diberi faktor 1,35 karena tekanan jual (terutama cut loss) lebih
 * cepat menekan harga di pasar nyata, lalu dihitung non-linear terhadap likuiditas.
 */
export function computePriceImpact(asset: AssetItem, side: 'BUY' | 'SELL', quantity: number): number {
  const notional = asset.price * Math.max(0, quantity);
  if (notional <= 0) return 0;

  const ratio = notional / dailyTurnover(asset);
  // Akar kuadrat: order 2% likuiditas memberi impact ~1,4%, order 20% ~4,5%.
  const exponent = side === 'SELL' ? 0.5 : 0.5;
  const sideFactor = side === 'SELL' ? 1.35 : 1;
  const raw = sideFactor * Math.pow(ratio, exponent) * (side === 'SELL' ? 1.15 : 1);

  return clamp(raw, 0, side === 'SELL' ? 0.12 : 0.1);
}

/**
 * Price impact ringan untuk aksi borong banyak aset sekaligus.
 * Setiap aset hanya menerima sebagian kecil notional order sehingga harga
 * bergerak naik halus (maks 3%) dan tidak melompat seperti order tunggal raksasa.
 */
export function computeBatchPriceImpact(asset: AssetItem, notional: number): number {
  if (notional <= 0) return 0;
  const ratio = notional / dailyTurnover(asset);
  return clamp(Math.pow(ratio, 0.5) * 0.35, 0, 0.03);
}

export function applyPriceImpact(
  asset: AssetItem,
  side: 'BUY' | 'SELL',
  quantity: number,
  tickIndex = 0
): PriceImpactResult {
  const impactPct = computePriceImpact(asset, side, quantity);
  const direction = side === 'BUY' ? 1 : -1;
  const nextPrice = Math.max(MIN_PRICE, asset.price * (1 + direction * impactPct));
  return { nextPrice, impactPct: direction * impactPct };
}

/* ------------------------------------------------------------------ */
/* History generator untuk timeframe 1D / 1W / 1M / 1Y dan lainnya     */
/* ------------------------------------------------------------------ */

const HISTORY_PROFILE: Record<string, { points: number; amp: number; trendAmp: number }> = {
  '1D': { points: 42, amp: 0.9, trendAmp: 0.35 },
  '1W': { points: 48, amp: 1.6, trendAmp: 0.7 },
  '1M': { points: 60, amp: 2.6, trendAmp: 1.4 },
  '3M': { points: 66, amp: 3.8, trendAmp: 2.2 },
  '6M': { points: 72, amp: 5.2, trendAmp: 3.4 },
  '1Y': { points: 78, amp: 7.5, trendAmp: 5.6 },
  ALL: { points: 84, amp: 10, trendAmp: 8 },
};

/** Membangun series historis dengan siklus trend + mean reversion + spike, berakhir di base. */
export function generateHistorySeries(
  base: number,
  timeframe: string,
  category: AssetItem['category']
): number[] {
  const profile = HISTORY_PROFILE[timeframe] ?? HISTORY_PROFILE['1D'];
  // Amplitudo dalam PERSEN dari base, bukan rupiah absolut — supaya GOTO (Rp 74)
  // dan BBCA (Rp 10.350) sama-sama bergerak wajar di skala masing-masing.
  const baseSigma =
    category === 'Kripto' ? 0.030 : category === 'Komoditas' ? 0.014 : 0.020;
  const sigmaMul = base < 150 ? 1.9 : base < 800 ? 1.35 : base < 3000 ? 1.1 : 1;
  const sigma = baseSigma * sigmaMul * (0.40 + profile.amp * 0.09);

  const driftPct = profile.trendAmp * 0.0012;
  let phase = Math.random() * Math.PI * 2;
  let drift = (Math.random() < 0.5 ? -1 : 1) * driftPct * (0.4 + Math.random() * 0.6);
  let price = base;
  const values: number[] = [];

  for (let i = 0; i < profile.points; i++) {
    phase += 0.16 + Math.random() * 0.12;
    if (i % 11 === 0) {
      drift = (Math.random() < 0.5 ? -1 : 1) * driftPct * (0.35 + Math.random() * 0.65);
    }
    const wave = Math.sin(phase) * sigma * 0.55;
    const spike = Math.random() < 0.05 ? gaussian() * sigma * 1.7 : 0;
    const noise = gaussian() * sigma;
    // Tarikan kuat ke anchor: series tidak boleh "kabur" jauh dari harga sekarang.
    const meanPull = (1 - price / base) * 0.22;

    const pct = drift + wave + spike + noise + meanPull;
    price = price * (1 + clamp(pct, -0.09, 0.09));
    values.push(Math.max(MIN_PRICE, price));
  }

  // Pastikan titik terakhir menyambung mulus ke harga live.
  values[values.length - 1] = base;
  return values;
}

/**
 * Menyisipkan satu titik harga baru ke semua timeframe.
 * Nilai disimpan sebagai FLOAT (bukan dibulatkan) supaya saham murah seperti GOTO
 * tidak kehilangan pergerakan sub-rupiah; pembulatan hanya dilakukan saat render.
 */
export function pushHistoryPoint(asset: AssetItem, price: number): AssetItem['history'] {
  const next: AssetItem['history'] = {};
  for (const [key, series] of Object.entries(asset.history)) {
    const arr = series.slice(key === '1D' ? 1 : 0);
    if (key === '1D') arr.push(price);
    next[key] = key === '1D' ? arr : [...series.slice(0, -1), price];
  }
  return next;
}