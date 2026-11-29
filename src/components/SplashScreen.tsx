'use client';

import React, { useEffect, useState } from 'react';

/**
 * Splash layar pembuka: logo RUPORA masuk dari kiri dengan glow sinematik,
 * indikator loading biru fintech, lalu keluar dengan fade + slide-up.
 *
 * Ditampilkan sekali per sesi (sessionStorage) supaya tab yang dibuka ulang
 * dalam sesi yang sama tidak menunggu animasi lagi.
 */

const STORAGE_KEY = 'rupora:splash-shown';

const HOLD_MS = 1500;
const EXIT_MS = 560;
const EXIT_REDUCED_MS = 180;

type SplashPhase = 'enter' | 'exit' | 'done';

export function SplashScreen() {
  const [phase, setPhase] = useState<SplashPhase>('enter');

  useEffect(() => {
    let alreadyShown = false;
    try {
      alreadyShown = window.sessionStorage.getItem(STORAGE_KEY) === '1';
      if (!alreadyShown) window.sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Private mode / storage disabled: just show the splash once per mount.
    }

    if (alreadyShown) {
      // Microtask, not a sync setState in the effect body: it runs before the
      // browser paints, so a repeat visit never flashes the splash.
      queueMicrotask(() => setPhase('done'));
      return;
    }

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const exitAfter = reduceMotion ? 520 : HOLD_MS;
    const exitDuration = reduceMotion ? EXIT_REDUCED_MS : EXIT_MS;

    // Kunci scroll selama splash tampil agar halaman di belakang tidak bergeser.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const exitTimer = window.setTimeout(() => setPhase('exit'), exitAfter);
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      document.body.style.overflow = previousOverflow;
    }, exitAfter + exitDuration);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  if (phase === 'done') return null;

  return (
    <div
      data-splash={phase}
      className={`splash ${phase === 'exit' ? 'splash--exit' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Memuat RUPORA"
    >
      <div className="splash-glow" aria-hidden="true" />

      <div className="flex w-full flex-col items-center px-6">
        <div
          className="splash-logo relative w-[clamp(190px,58vw,330px)]"
          style={{ aspectRatio: '1258 / 360' }}
        >
          {/* Compact lockup, not the full one: at splash width the tagline line
              is ~4px tall and reads as a grey smudge, so it is dropped here and
              the loading label below carries the copy instead. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/rupora-logo-compact.png"
            alt="RUPORA"
            width={1258}
            height={360}
            decoding="async"
            fetchPriority="high"
          />
          <div className="splash-logo__sheen" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/rupora-logo-compact.png" alt="" width={1258} height={360} />
          </div>
        </div>

        <div className="splash-copy mt-10 flex flex-col items-center gap-4">
          <div className="splash-track" aria-hidden="true">
            <span className="splash-track__bar" />
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#B4C8E4]">
            Memuat pasar
          </span>
        </div>
      </div>
    </div>
  );
}