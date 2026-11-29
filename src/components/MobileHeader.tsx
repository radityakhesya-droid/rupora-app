'use client';

import React from 'react';
import { Bell } from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { BrandLogo } from './BrandLogo';

/** App bar mobile: logo resmi + akses cepat aktivitas. */
export function MobileHeader() {
  const { notifications, setActivePage, activePage } = useRupora();
  const unread = notifications.filter((n) => n.unread).length;

  return (
    <header className="sticky top-0 z-30 border-b border-[#E6EBF2]/80 bg-[#F3F5F9]/85 backdrop-blur-xl backdrop-saturate-150 lg:hidden dark:border-white/8 dark:bg-[#0E1621]/85">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4">
        <BrandLogo height={20} />

        <button
          type="button"
          onClick={() => setActivePage('notifications')}
          aria-label={unread > 0 ? `Aktivitas, ${unread} belum dibaca` : 'Aktivitas'}
          className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-[transform,background-color,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90 ${
            activePage === 'notifications'
              ? 'border-[#356DFF]/40 bg-[#EAF1FF] text-[#356DFF]'
              : 'border-[#E6EBF2] bg-white text-[#5C6878] dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
          }`}
        >
          <Bell className="h-4 w-4" strokeWidth={2} />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex min-w-[16px] items-center justify-center rounded-full bg-[#F05A72] px-1 text-[9px] font-bold leading-4 text-white ring-2 ring-[#F3F5F9] dark:ring-[#0E1621]">
              {unread}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}