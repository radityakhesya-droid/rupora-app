'use client';

import React from 'react';
import {
  LayoutGrid,
  Compass,
  Briefcase,
  Trophy,
  Bookmark,
  Bell,
  Settings,
  ChevronRight,
} from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { PageRoute } from '@/types/market';
import { BrandLogo } from './BrandLogo';

const NAV_ITEMS: { id: PageRoute; label: string; icon: React.ElementType }[] = [
  { id: 'home', label: 'Overview', icon: LayoutGrid },
  { id: 'market', label: 'Market', icon: Compass },
  { id: 'portfolio', label: 'My Portfolio', icon: Briefcase },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'watchlist', label: 'Watchlist', icon: Bookmark },
  { id: 'notifications', label: 'Activity', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const { activePage, setActivePage, user, notifications } = useRupora();
  const unread = notifications.filter((n) => n.unread).length;

  return (
    <aside className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#E6EBF2] lg:bg-white/80 lg:px-4 lg:py-6 lg:backdrop-blur-xl dark:border-white/8 dark:bg-[#0D1621]/85">
      <div>
        <div className="px-1.5">
          <BrandLogo height={24} />
        </div>

        <nav className="mt-7 space-y-1" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id || (item.id === 'market' && activePage === 'stock-detail');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActivePage(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`${
                  active
                    ? 'bg-gradient-to-r from-[#EAF1FF] to-[#F4F8FF] text-[#2A5CE8] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset] dark:from-blue-500/18 dark:to-blue-500/5 dark:text-blue-300'
                    : 'text-[#5F6B7C] dark:text-[#93A1B5] hover:bg-[#F5F7FA] hover:text-[#17212B] dark:hover:bg-white/5 dark:hover:text-white'
                } group relative flex w-full items-center justify-between rounded-[14px] px-3 py-2.5 text-[13px] font-semibold tracking-[-0.01em] transition-[background-color,color,transform,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.985]`}
              >
                {/* indikator aktif: bar yang tumbuh dari tengah */}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-[#356DFF] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    active ? 'scale-y-100 opacity-100' : 'scale-y-0 opacity-0'
                  }`}
                />
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[17px] w-[17px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 ${
                      active ? 'scale-105' : ''
                    }`}
                    strokeWidth={active ? 2.3 : 1.9}
                  />
                  <span className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5">
                    {item.label}
                  </span>
                </span>
                {item.id === 'notifications' && unread > 0 ? (
                  <span className="min-w-[18px] rounded-full bg-[#356DFF] px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white shadow-[0_2px_8px_-2px_rgba(53,109,255,0.8)]">
                    {unread}
                  </span>
                ) : (
                  <ChevronRight
                    className={`h-3.5 w-3.5 opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-40 ${
                      active ? 'opacity-30' : ''
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <button
        type="button"
        onClick={() => setActivePage('settings')}
        className="group flex items-center gap-3 rounded-[16px] border border-[#E6EBF2] bg-[#FAFBFD] p-2.5 text-left transition-[transform,border-color,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-[#C9D6EA] hover:bg-white hover:shadow-[0_10px_24px_-16px_rgba(16,24,40,0.5)] active:scale-[0.99] dark:border-white/8 dark:bg-white/[0.03] dark:hover:border-white/15 dark:hover:bg-white/[0.06]"
      >
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#172A3A] to-[#0E1B28] text-[11px] font-bold text-white ring-1 ring-inset ring-white/10">
          {user.avatarInitials}
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#16B981] dark:border-[#0D1621]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-[#17212B] dark:text-white">{user.name}</p>
          <p className="truncate text-[11px] text-[#5F6B7C] dark:text-[#93A1B5]">{user.accountType}</p>
        </div>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#B4BECD] transition-transform duration-300 group-hover:translate-x-0.5" />
      </button>
    </aside>
  );
}