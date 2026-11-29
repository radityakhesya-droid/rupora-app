'use client';

import React from 'react';
import { LayoutGrid, Compass, Briefcase, Trophy, User } from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { PageRoute } from '@/types/market';

const NAV_ITEMS: {
  id: PageRoute;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: 'home', label: 'Home', icon: LayoutGrid },
  { id: 'market', label: 'Market', icon: Compass },
  { id: 'portfolio', label: 'Portfolio', icon: Briefcase },
  { id: 'leaderboard', label: 'Rank', icon: Trophy },
  { id: 'settings', label: 'Profile', icon: User },
];

export function MobileNav() {
  const { activePage, setActivePage } = useRupora();
  const activeIdx = NAV_ITEMS.findIndex(
    (item) => item.id === activePage || (item.id === 'market' && activePage === 'stock-detail')
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 md:hidden" aria-label="Navigasi utama">
      <div className="safe-b mx-auto w-full max-w-md px-3">
        <div className="relative overflow-hidden rounded-[26px] border border-white/70 bg-white/80 p-1.5 shadow-[0_20px_45px_-24px_rgba(15,23,42,0.55),0_2px_8px_-4px_rgba(15,23,42,0.12)] backdrop-blur-xl backdrop-saturate-150 dark:border-white/10 dark:bg-[#0B1521]/78 dark:shadow-[0_20px_45px_-22px_rgba(0,0,0,0.85)]">
          {/* hairline highlight di tepi atas, khas permukaan kaca */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#356DFF]/45 to-transparent"
          />

          <div className="relative grid grid-cols-5">
            {/* pill bergeser halus mengikuti tab aktif */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/5 rounded-[20px] bg-gradient-to-b from-[#3F76FF] to-[#2A5CE8] shadow-[0_6px_16px_-8px_rgba(53,109,255,0.95),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translateX(${Math.max(0, activeIdx) * 100}%)`,
                opacity: activeIdx < 0 ? 0 : 1,
              }}
            />

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.id === activePage || (item.id === 'market' && activePage === 'stock-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative z-10 flex flex-col items-center justify-center gap-[3px] rounded-[20px] py-2 text-[10px] font-semibold tracking-[-0.01em] transition-[color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-90 ${
                    active ? 'text-white' : 'text-[#5F6B7C] dark:text-[#93A1B5]'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] transition-transform duration-[420ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                      active ? '-translate-y-px scale-110' : 'scale-100'
                    }`}
                    strokeWidth={active ? 2.3 : 1.9}
                  />
                  <span className="leading-none">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}