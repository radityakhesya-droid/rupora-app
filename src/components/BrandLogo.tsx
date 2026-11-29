'use client';

import React from 'react';

/**
 * Logo resmi RUPORA.
 *
 * Dua varian, keduanya diturunkan dari artwork sumber:
 * - `compact` (/images/rupora-logo-compact.png): mark + wordmark saja, dipakai di
 *   chrome aplikasi (sidebar, header mobile, chip kecil). Tagline dibuang karena
 *   di tinggi 20–26px baris itu hanya jadi noda abu-abu yang tidak terbaca.
 * - `full` (/images/rupora-logo.png): mark + wordmark + tagline, dipakai di
 *   permukaan besar (splash, panel brand layar auth) tempat tagline masih terbaca.
 *
 * Wordmark-nya putih, jadi di atas permukaan terang logo ditaruh di brand chip
 * gelap (bukan diberi filter) supaya warnanya tetap persis seperti artwork asli.
 * Di permukaan gelap logo tampil polos tanpa kotak.
 */

const ARTWORK = {
  compact: { src: '/images/rupora-logo-compact.png', width: 1258, height: 360 },
  full: { src: '/images/rupora-logo.png', width: 1258, height: 360 },
} as const;

export function BrandLogo({
  surface = 'light',
  variant = 'compact',
  height = 22,
  className = '',
}: {
  surface?: 'light' | 'dark';
  variant?: keyof typeof ARTWORK;
  /** Tinggi artwork dalam px; lebar mengikuti rasio supaya tidak pernah terdistorsi. */
  height?: number;
  className?: string;
}) {
  const art = ARTWORK[variant];

  return (
    <div className={`flex select-none items-center ${className}`}>
      <div
        className={
          surface === 'light'
            ? 'rounded-[11px] bg-gradient-to-br from-[#16233A] via-[#0D1626] to-[#080E18] px-2 py-[7px] ring-1 ring-inset ring-white/10'
            : ''
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={art.src}
          alt="RUPORA"
          width={art.width}
          height={art.height}
          style={{ height, width: 'auto' }}
          className="block"
          draggable={false}
        />
      </div>
    </div>
  );
}