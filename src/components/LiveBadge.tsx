'use client';

import React from 'react';

/**
 * Penanda bahwa harga pasar & nilai portofolio berjalan real-time per 1 detik.
 * Titik hijau berdenyut (animate-ping) memberi kesan live tanpa perlu gambar.
 */
export function LiveBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#16B981]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#0A7F58] dark:text-[#4BE0A8] ${className}`}
      title="Harga dan nilai portofolio diperbarui setiap 1 detik"
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#16B981] opacity-75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#16B981]" />
      </span>
      LIVE • 1s
    </span>
  );
}