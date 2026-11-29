const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 2,
});

export function formatIDR(value: number): string {
  return idrFormatter.format(Math.round(value));
}

export function formatNumberID(value: number): string {
  return numberFormatter.format(value);
}

export function formatPct(pct: number): string {
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(2).replace('.', ',')}%`;
}

export function getIndonesianGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function formatIndonesianDate(date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

// Zero movement is neither a gain nor a loss, so it must not borrow the green
// or red tone (an all-cash portfolio showing a green "↗ 0,00%" reads as a bug).
export function pnlTone(diff: number): 'up' | 'down' | 'flat' {
  if (diff > 0) return 'up';
  if (diff < 0) return 'down';
  return 'flat';
}

export function pnlTextClass(diff: number): string {
  const tone = pnlTone(diff);
  if (tone === 'flat') return 'text-[#5F6B7C] dark:text-[#93A1B5]';
  return tone === 'up' ? 'text-[#0A7F58] dark:text-[#4BE0A8]' : 'text-[#C9304A] dark:text-[#FF8AA0]';
}

export function pnlPillClass(diff: number): string {
  const tone = pnlTone(diff);
  if (tone === 'flat') return 'bg-[#EEF1F6] text-[#5F6B7C] dark:bg-white/8 dark:text-[#93A1B5]';
  return tone === 'up'
    ? 'bg-[#16B981]/12 text-[#0A7F58] dark:bg-[#16B981]/16 dark:text-[#4BE0A8]'
    : 'bg-[#F05A72]/12 text-[#C9304A] dark:bg-[#F05A72]/16 dark:text-[#FF9AAC]';
}

// Ticker badges are 36–44px squares. Four characters fit at 10px; six-char
// symbols (SPACEX, 005930, NASDAQ) need a smaller size instead of a blind
// slice(0, 4), which turned 005930 into a wrong-looking "0059".
export function tickerBadge(ticker: string): { label: string; className: string } {
  return {
    label: ticker.length > 4 ? ticker : ticker.slice(0, 4),
    className: ticker.length > 4 ? 'text-[8.5px] tracking-[-0.02em]' : 'text-[10px]',
  };
}
