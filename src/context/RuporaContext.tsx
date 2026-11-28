'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AssetItem,
  DailyClaimState,
  NotificationItem,
  PageRoute,
  PortfolioHolding,
  UserProfile,
} from '@/types/market';
import {
  INITIAL_ASSETS,
  INITIAL_NOTIFICATIONS,
} from '@/data/mockMarket';
import { formatIDR } from '@/utils/formatters';
import { getSupabaseClient } from '@/lib/supabase';
import {
  addWatchlistTicker,
  deleteHolding,
  ensureProfile,
  fetchHoldings,
  fetchProfile,
  fetchWatchlist,
  insertTradeLog,
  insertTradeLogs,
  removeWatchlistTicker,
  updateCashBalance,
  updateProfileRow,
  upsertHolding,
} from '@/lib/portfolioRepo';
import {
  DEFAULT_WATCHLIST,
  STARTING_CASH,
  readUserState,
  writeUserState,
} from '@/lib/userStorage';
import {
  CLAIM_COOLDOWN_MS,
  DAILY_CLAIM_BONUS,
  computeClaimState,
  formatCountdown,
  parseClaimResponse,
} from '@/lib/dailyClaim';
import {
  BatchAllocationMode,
  BatchCategoryFilter,
  planBatchInvestment,
} from '@/lib/batchInvest';
import {
  applyPriceImpact,
  computeBatchPriceImpact,
  nextTickPrice,
  pushHistoryPoint,
} from '@/utils/marketEngine';

export interface TradeMarker {
  id: string;
  ticker: string;
  side: 'BUY' | 'SELL';
  price: number;
  quantity: number;
  time: string;
  pointRatio: number;
  realizedPL?: number;
}

export interface BatchInvestResult {
  ok: boolean;
  /** Jumlah aset yang berhasil dibeli. */
  bought: number;
  totalCost: number;
  remaining: number;
}

interface RuporaContextValue {
  hydrated: boolean;
  isAuthenticated: boolean;
  user: UserProfile;
  activePage: PageRoute;
  selectedTicker: string;
  assets: AssetItem[];
  watchlist: string[];
  holdings: PortfolioHolding[];
  cashBalance: number;
  notifications: NotificationItem[];
  trades: TradeMarker[];
  theme: 'light' | 'dark';
  toastMessage: string | null;
  dailyClaim: DailyClaimState;
  dailyClaimCountdown: string;
  claimingDaily: boolean;
  setActivePage: (page: PageRoute) => void;
  openStockDetail: (ticker: string) => void;
  loginDemo: (email: string, name?: string) => void;
  signupDemo: (name: string, email: string) => void;
  logoutDemo: () => void;
  toggleWatchlist: (ticker: string) => void;
  simulateOrder: (ticker: string, side: 'BUY' | 'SELL', quantity: number) => boolean;
  investInAllMarket: (
    amount: number,
    mode: BatchAllocationMode,
    category?: BatchCategoryFilter
  ) => BatchInvestResult;
  simulateMarketTick: () => void;
  addCashBalance: (amount: number, reason?: string) => void;
  claimDailyReward: () => Promise<boolean>;
  markAllNotificationsRead: () => void;
  updateProfile: (name: string, email: string) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  resetSimulation: () => void;
  showToast: (msg: string) => void;
}

const RuporaContext = createContext<RuporaContextValue | undefined>(undefined);

/** Profil tamu — TIDAK pernah admin, TIDAK pernah mewarisi data akun lain. */
function guestProfile(): UserProfile {
  return {
    id: '',
    name: 'Trader',
    email: '',
    accountType: 'Pemula • Trader',
    avatarInitials: 'RP',
    isAdmin: false,
    rankName: 'Pemula',
    rankLevel: 0,
    cashBalance: STARTING_CASH,
  };
}

function initialsOf(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'RP'
  );
}

function mapTrades(
  rows: {
    id: string;
    ticker: string;
    side: string;
    price: number | string;
    quantity: number | string;
    realized_pl: number | string | null;
    created_at: string;
  }[]
): TradeMarker[] {
  return rows.map((t) => ({
    id: t.id,
    ticker: t.ticker,
    side: t.side === 'SELL' ? 'SELL' : 'BUY',
    price: Number(t.price),
    quantity: Number(t.quantity),
    time: new Date(t.created_at).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    pointRatio: 0.92,
    ...(t.side === 'SELL' ? { realizedPL: Number(t.realized_pl) || 0 } : {}),
  }));
}

export function RuporaProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activePage, setActivePage] = useState<PageRoute>('login');
  const [selectedTicker, setSelectedTicker] = useState('BBCA');

  const [user, setUser] = useState<UserProfile>(guestProfile);
  const [assets, setAssets] = useState<AssetItem[]>(INITIAL_ASSETS);
  const [watchlist, setWatchlist] = useState<string[]>(DEFAULT_WATCHLIST);
  const [holdings, setHoldings] = useState<PortfolioHolding[]>([]);
  const [cashBalance, setCashBalance] = useState<number>(STARTING_CASH);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [trades, setTrades] = useState<TradeMarker[]>([]);
  const [theme, setThemeState] = useState<'light' | 'dark'>('light');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [dailyClaimsCount, setDailyClaimsCount] = useState(0);
  const [lastDailyClaimAt, setLastDailyClaimAt] = useState<string | null>(null);
  const [claimingDaily, setClaimingDaily] = useState(false);
  const [nowTick, setNowTick] = useState(0);

  /** Id user aktif — semua tulis/baca diskoped ke id ini. */
  const activeUserIdRef = useRef<string>('');
  /** Cegah tick pasar menimpa harga setelah price impact transaksi. */
  const tickIndexRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  /* ---------------------------------------------------------------- state -- */

  const persist = useCallback(
    (patch: Partial<Parameters<typeof writeUserState>[1]>) => {
      const uid = activeUserIdRef.current;
      if (!uid) return;
      const current =
        readUserState(uid) ?? {
          holdings: [],
          cashBalance: STARTING_CASH,
          watchlist: DEFAULT_WATCHLIST,
          trades: [],
          notifications: [],
          dailyClaimsCount: 0,
          lastDailyClaimAt: null,
        };
      writeUserState(uid, { ...current, ...patch });
    },
    []
  );

  /**
   * Reset TOTAL state portofolio lalu isi dari sumber milik user tsb.
   * Dipanggil setiap kali identitas sesi berubah — inilah yang mencegah akun
   * baru mewarisi saldo/portofolio/status admin akun sebelumnya.
   */
  const loadUserScopedState = useCallback(
    async (profile: UserProfile) => {
      activeUserIdRef.current = profile.id;

      const cached = readUserState(profile.id);
      setHoldings(cached?.holdings ?? []);
      setWatchlist(cached?.watchlist ?? DEFAULT_WATCHLIST);
      setTrades((cached?.trades ?? []) as TradeMarker[]);
      setNotifications(cached?.notifications ?? INITIAL_NOTIFICATIONS);
      setCashBalance(
        typeof profile.cashBalance === 'number' && Number.isFinite(profile.cashBalance)
          ? profile.cashBalance
          : (cached?.cashBalance ?? STARTING_CASH)
      );
      setDailyClaimsCount(cached?.dailyClaimsCount ?? 0);
      setLastDailyClaimAt(cached?.lastDailyClaimAt ?? null);

      const supabase = getSupabaseClient();
      // Mode lokal (tanpa sesi Supabase) tidak punya uuid → jangan query DB sama sekali.
      if (!supabase || profile.id.startsWith('local:')) return;

      const [dbHoldings, dbWatchlist] = await Promise.all([
        fetchHoldings(supabase, profile.id),
        fetchWatchlist(supabase, profile.id),
      ]);

      // DB adalah sumber kebenaran bila query berhasil; null berarti tabel belum ada
      // atau RLS menolak, jadi cache lokal per-user tetap dipakai.
      if (dbHoldings) setHoldings(dbHoldings);
      if (dbWatchlist) setWatchlist(dbWatchlist.length > 0 ? dbWatchlist : DEFAULT_WATCHLIST);

      const { data: tradeRows } = await supabase
        .from('trade_logs')
        .select('id, ticker, side, price, quantity, realized_pl, created_at')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (tradeRows && tradeRows.length > 0) setTrades(mapTrades(tradeRows));

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('cash_balance, daily_claims_count, last_daily_claim_at')
        .eq('id', profile.id)
        .maybeSingle();

      if (profileRow) {
        const dbCash = Number(profileRow.cash_balance);
        if (Number.isFinite(dbCash) && dbCash >= 0) setCashBalance(dbCash);
        setDailyClaimsCount(Number(profileRow.daily_claims_count) || 0);
        setLastDailyClaimAt(profileRow.last_daily_claim_at ?? null);
        // Cache lokal ikut disegarkan agar reload berikutnya konsisten dengan DB.
        writeUserState(profile.id, {
          holdings: dbHoldings ?? cached?.holdings ?? [],
          cashBalance: Number.isFinite(dbCash) ? dbCash : (cached?.cashBalance ?? STARTING_CASH),
          watchlist: dbWatchlist && dbWatchlist.length > 0 ? dbWatchlist : (cached?.watchlist ?? DEFAULT_WATCHLIST),
          trades: cached?.trades ?? [],
          notifications: cached?.notifications ?? INITIAL_NOTIFICATIONS,
          dailyClaimsCount: Number(profileRow.daily_claims_count) || 0,
          lastDailyClaimAt: profileRow.last_daily_claim_at ?? null,
        });
      }
    },
    []
  );

  /** Muat identitas dari sesi Supabase; ini satu-satunya jalur masuk akun. */
  const applySession = useCallback(
    async (session: Session | null) => {
      const supabase = getSupabaseClient();
      if (!supabase || !session?.user) {
        activeUserIdRef.current = '';
        setUser(guestProfile());
        setHoldings([]);
        setWatchlist(DEFAULT_WATCHLIST);
        setTrades([]);
        setCashBalance(STARTING_CASH);
        setDailyClaimsCount(0);
        setLastDailyClaimAt(null);
        setIsAuthenticated(false);
        setActivePage('login');
        return;
      }

      const authUser = session.user;
      const fallbackName =
        (authUser.user_metadata?.full_name as string | undefined) ||
        authUser.email?.split('@')[0] ||
        'Trader';

      const profile =
        (await fetchProfile(supabase, authUser.id, authUser.email ?? null)) ??
        (await ensureProfile(supabase, authUser.id, authUser.email ?? null, fallbackName));

      setUser(profile);
      setIsAuthenticated(true);
      setActivePage((prev) => (prev === 'login' || prev === 'signup' ? 'home' : prev));
      await loadUserScopedState(profile);
    },
    [loadUserScopedState]
  );

  /* ------------------------------------------------------------- bootstrap */

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const supabase = getSupabaseClient();
      if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          if (!cancelled && data.session) {
            await applySession(data.session);
          }
        } catch {
          // offline / storage diblokir
        }
      }
      if (!cancelled) {
        setNowTick(Date.now());
        setHydrated(true);
      }
    };

    boot();

    const savedTheme = typeof window !== 'undefined' ? localStorage.getItem('rupora_theme') : null;
    if (savedTheme === 'dark' || savedTheme === 'light') setThemeState(savedTheme);

    return () => {
      cancelled = true;
    };
  }, [applySession]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session);
    });
    return () => data.subscription.unsubscribe();
  }, [applySession]);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('rupora_theme', theme);
  }, [theme, hydrated]);

  /* ----------------------------------------------------------- market tick */

  const tickMarket = useCallback(() => {
    tickIndexRef.current += 1;
    const tick = tickIndexRef.current;
    const regime = Math.sin(tick / 24) >= 0 ? 'bull' : 'bear';

    setAssets((prev) => {
      // Korelasi ringan: indeks bergerak dulu, lalu saham mengikutinya sebagian.
      const indexMoves = new Map<string, number>();
      prev
        .filter((a) => a.category === 'Indeks')
        .forEach((a) => {
          const next = nextTickPrice(a, tick, regime);
          indexMoves.set(a.ticker, (next - a.price) / a.price);
        });
      const marketDrift =
        indexMoves.size > 0
          ? [...indexMoves.values()].reduce((s, v) => s + v, 0) / indexMoves.size
          : 0;

      return prev.map((item) => {
        const base = nextTickPrice(item, tick, regime);
        const correlated = base * (1 + marketDrift * 0.28);
        const nextPrice = Math.max(10, correlated);
        return {
          ...item,
          price: nextPrice,
          history: pushHistoryPoint(item, nextPrice),
        };
      });
    });
  }, []);

  useEffect(() => {
    // 1 detik: cukup ringan karena hanya state lokal (assets) yang diperbarui —
    // tidak ada request Supabase di dalam tick. Sinkronisasi DB hanya terjadi
    // saat transaksi / klaim, bukan di dalam interval ini.
    const interval = setInterval(tickMarket, 1000);
    return () => clearInterval(interval);
  }, [tickMarket]);

  const simulateMarketTick = () => {
    tickMarket();
    showToast('Harga pasar diperbarui');
  };

  /* --------------------------------------------------------------- klaim -- */

  const dailyClaim = useMemo(
    () =>
      computeClaimState({
        count: dailyClaimsCount,
        lastClaimAt: lastDailyClaimAt,
        now: nowTick,
      }),
    [dailyClaimsCount, lastDailyClaimAt, nowTick]
  );

  const dailyClaimCountdown = useMemo(
    () => (nowTick === 0 ? '—:—:—' : formatCountdown(dailyClaim.remainingMs)),
    [dailyClaim.remainingMs, nowTick]
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    setNowTick(Date.now());
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isAuthenticated]);

  const claimDailyReward = useCallback(async (): Promise<boolean> => {
    if (!isAuthenticated || claimingDaily) return false;

    // Guard klien: cermin dari aturan 24 jam server.
    const state = computeClaimState({ count: dailyClaimsCount, lastClaimAt: lastDailyClaimAt });
    if (!state.available) {
      showToast(
        state.count >= state.totalDays
          ? 'Bonus harian 7 hari sudah selesai diklaim.'
          : `Klaim berikutnya dalam ${formatCountdown(state.remainingMs)}`
      );
      return false;
    }

    const uid = activeUserIdRef.current;
    if (!uid) {
      showToast('Sesi tidak valid. Silakan login ulang.');
      return false;
    }

    setClaimingDaily(true);
    try {
      const supabase = getSupabaseClient();
      if (supabase && !uid.startsWith('local:')) {
        const { data, error } = await supabase.rpc('claim_daily_bonus');
        const res = parseClaimResponse(data);
        if (error || !res.ok) {
          showToast(res.message || error?.message || 'Klaim harian gagal.');
          return false;
        }

        const nextCount = Number(res.daily_claims_count) || dailyClaimsCount + 1;
        const nextLast = res.last_daily_claim_at || new Date().toISOString();
        setDailyClaimsCount(nextCount);
        setLastDailyClaimAt(nextLast);
        setNowTick(Date.now());

        if (res.cash_balance !== undefined) {
          const nextCash = Number(res.cash_balance);
          setCashBalance(nextCash);
          persist({ cashBalance: nextCash });
        } else {
          addCashBalanceLocal(DAILY_CLAIM_BONUS);
        }

        persist({ dailyClaimsCount: nextCount, lastDailyClaimAt: nextLast });
        showToast(res.message || `Bonus harian +${formatIDR(DAILY_CLAIM_BONUS)} diklaim.`);
        return true;
      }

      // Tanpa Supabase: tetap hormati cooldown 24 jam secara lokal.
      const nextLast = new Date().toISOString();
      const nextCount = dailyClaimsCount + 1;
      setDailyClaimsCount(nextCount);
      setLastDailyClaimAt(nextLast);
      setNowTick(Date.now());
      addCashBalanceLocal(DAILY_CLAIM_BONUS);
      persist({ dailyClaimsCount: nextCount, lastDailyClaimAt: nextLast });
      showToast(`Bonus harian +${formatIDR(DAILY_CLAIM_BONUS)} diklaim.`);
      return true;
    } finally {
      setClaimingDaily(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, claimingDaily, dailyClaimsCount, lastDailyClaimAt, persist, showToast]);

  /* ---------------------------------------------------------------- kas ---- */

  function addCashBalanceLocal(amount: number) {
    setCashBalance((prev) => {
      const next = prev + amount;
      persist({ cashBalance: next });
      return next;
    });
  }

  const addCashBalance = (amount: number, reason = 'Penambahan saldo') => {
    if (amount <= 0) return;
    const nextCash = cashBalance + amount;
    setCashBalance(nextCash);
    persist({ cashBalance: nextCash });

    const uid = activeUserIdRef.current;
    const supabase = getSupabaseClient();
    if (supabase && uid && !uid.startsWith('local:')) void updateCashBalance(supabase, uid, nextCash);

    showToast(`${reason}: +${formatIDR(amount)}`);
  };

  /* --------------------------------------------------------------- auth ---- */

  const logoutDemo = () => {
    const supabase = getSupabaseClient();
    supabase?.auth.signOut().catch(() => {});
    activeUserIdRef.current = '';
    setIsAuthenticated(false);
    setActivePage('login');
    setUser(guestProfile());
    setHoldings([]);
    setWatchlist(DEFAULT_WATCHLIST);
    setTrades([]);
    setCashBalance(STARTING_CASH);
    setDailyClaimsCount(0);
    setLastDailyClaimAt(null);
    showToast('Sesi diakhiri');
  };

  /**
   * Login demo (tanpa Supabase). Tetap memakai id sintetis per-email agar
   * dua akun berbeda tidak pernah berbagi state.
   */
  const loginDemo = (email: string, name?: string) => {
    const cleanName = name || email.split('@')[0] || 'Trader';
    const syntheticId = `local:${email.toLowerCase()}`;
    const profile: UserProfile = {
      id: syntheticId,
      name: cleanName,
      email,
      accountType: 'Pemula • Trader',
      avatarInitials: initialsOf(cleanName),
      isAdmin: false,
      rankName: 'Pemula',
      rankLevel: 0,
      cashBalance: STARTING_CASH,
    };
    setUser(profile);
    setIsAuthenticated(true);
    setActivePage('home');
    void loadUserScopedState(profile);
    showToast(`Selamat datang kembali, ${cleanName}`);
  };

  const signupDemo = (name: string, email: string) => {
    loginDemo(email, name);
    showToast('Akun RUPORA berhasil terdaftar');
  };

  const openStockDetail = (ticker: string) => {
    setSelectedTicker(ticker);
    setActivePage('stock-detail');
  };

  /* ------------------------------------------------------------ watchlist -- */

  const toggleWatchlist = (ticker: string) => {
    const exists = watchlist.includes(ticker);
    const next = exists ? watchlist.filter((t) => t !== ticker) : [...watchlist, ticker];
    setWatchlist(next);
    persist({ watchlist: next });

    const uid = activeUserIdRef.current;
    const supabase = getSupabaseClient();
    if (supabase && uid) {
      if (exists) void removeWatchlistTicker(supabase, uid, ticker);
      else void addWatchlistTicker(supabase, uid, ticker);
    }
    showToast(exists ? `${ticker} dihapus dari Watchlist` : `${ticker} ditambahkan ke Watchlist`);
  };

  /* --------------------------------------------------------------- order --- */

  const simulateOrder = (ticker: string, side: 'BUY' | 'SELL', quantity: number): boolean => {
    const asset = assets.find((a) => a.ticker === ticker);
    if (!asset || quantity <= 0) return false;

    const uid = activeUserIdRef.current;
    const supabase = getSupabaseClient();
    const execPrice = asset.price;
    const totalValue = execPrice * quantity;
    const nowTime = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (side === 'BUY') {
      if (totalValue > cashBalance) {
        showToast('Saldo kas tidak mencukupi');
        return false;
      }
      const nextCash = cashBalance - totalValue;
      setCashBalance(nextCash);
      persist({ cashBalance: nextCash });

      const existing = holdings.find((h) => h.ticker === ticker);
      let updated: PortfolioHolding;
      let nextHoldings: PortfolioHolding[];

      if (existing) {
        const totalQty = existing.quantity + quantity;
        const weightedAvg = (existing.avgPrice * existing.quantity + totalValue) / totalQty;
        updated = { ...existing, quantity: totalQty, avgPrice: weightedAvg };
        nextHoldings = holdings.map((h) => (h.ticker === ticker ? updated : h));
      } else {
        const mappedCat: PortfolioHolding['category'] =
          asset.category === 'Saham' ? 'Saham' : asset.category === 'ETF' ? 'ETF' : 'Other assets';
        updated = {
          ticker,
          name: asset.name,
          category: mappedCat,
          quantity,
          avgPrice: execPrice,
        };
        nextHoldings = [...holdings, updated];
      }

      setHoldings(nextHoldings);
      persist({ holdings: nextHoldings });

      const marker: TradeMarker = {
        id: `tr-${Date.now()}`,
        ticker,
        side: 'BUY',
        price: execPrice,
        quantity,
        time: nowTime,
        pointRatio: 0.92,
      };
      const nextTrades = [marker, ...trades];
      setTrades(nextTrades);
      persist({ trades: nextTrades });

      if (supabase && uid && !uid.startsWith('local:')) {
        void insertTradeLog(supabase, uid, {
          ticker,
          side: 'BUY',
          price: execPrice,
          quantity,
          realizedPL: 0,
        });
        void upsertHolding(supabase, uid, updated);
        void updateCashBalance(supabase, uid, nextCash);
      }

      applyImpact(ticker, 'BUY', quantity);

      setNotifications((prev) => [
        {
          id: `ord-${Date.now()}`,
          type: 'portfolio',
          title: `Beli Aset ${ticker} Berhasil`,
          message: `Menambahkan ${quantity.toLocaleString('id-ID')} unit ${ticker} senilai ${formatIDR(totalValue)}.`,
          time: 'Baru saja',
          unread: true,
        },
        ...prev,
      ]);
      showToast(`Pembelian ${ticker} (${formatIDR(totalValue)}) berhasil`);
      return true;
    }

    const existing = holdings.find((h) => h.ticker === ticker);
    if (!existing || existing.quantity < quantity) {
      showToast(`Kepemilikan ${ticker} tidak mencukupi`);
      return false;
    }

    const realizedPL = (execPrice - existing.avgPrice) * quantity;
    const nextCash = cashBalance + totalValue;
    setCashBalance(nextCash);
    persist({ cashBalance: nextCash });

    const remainingQty = existing.quantity - quantity;
    const nextHoldings =
      remainingQty > 0
        ? holdings.map((h) => (h.ticker === ticker ? { ...h, quantity: remainingQty } : h))
        : holdings.filter((h) => h.ticker !== ticker);
    setHoldings(nextHoldings);
    persist({ holdings: nextHoldings });

    const marker: TradeMarker = {
      id: `tr-${Date.now()}`,
      ticker,
      side: 'SELL',
      price: execPrice,
      quantity,
      time: nowTime,
      pointRatio: 0.92,
      realizedPL,
    };
    const nextTrades = [marker, ...trades];
    setTrades(nextTrades);
    persist({ trades: nextTrades });

    if (supabase && uid && !uid.startsWith('local:')) {
      void insertTradeLog(supabase, uid, {
        ticker,
        side: 'SELL',
        price: execPrice,
        quantity,
        realizedPL,
      });
      if (remainingQty > 0) {
        void upsertHolding(supabase, uid, { ...existing, quantity: remainingQty });
      } else {
        void deleteHolding(supabase, uid, ticker);
      }
      void updateCashBalance(supabase, uid, nextCash);
    }

    applyImpact(ticker, 'SELL', quantity);

    setNotifications((prev) => [
      {
        id: `ord-${Date.now()}`,
        type: 'portfolio',
        title: `Jual Aset ${ticker} Berhasil`,
        message: `Melepas ${quantity.toLocaleString('id-ID')} unit ${ticker} senilai ${formatIDR(totalValue)}.`,
        time: 'Baru saja',
        unread: true,
      },
      ...prev,
    ]);
    showToast(`Penjualan ${ticker} (${formatIDR(totalValue)}) berhasil`);
    return true;
  };

  /**
   * Investasi borongan ke seluruh aset market (atau satu kategori) sekaligus.
   * Alokasi dihitung oleh `planBatchInvestment` — fungsi yang sama dipakai
   * modal pratinjau, jadi angka di layar = angka yang dieksekusi.
   */
  const investInAllMarket = (
    amount: number,
    mode: BatchAllocationMode,
    category: BatchCategoryFilter = 'all'
  ): BatchInvestResult => {
    const plan = planBatchInvestment({
      assets,
      amount,
      mode,
      category,
      maxAmount: cashBalance,
    });

    if (plan.allocations.length === 0) {
      showToast('Dana tidak cukup untuk membeli aset di market');
      return { ok: false, bought: 0, totalCost: 0, remaining: plan.remaining };
    }

    const uid = activeUserIdRef.current;
    const supabase = getSupabaseClient();
    const nowTime = new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const stamp = Date.now();

    const nextCash = Math.max(0, cashBalance - plan.totalCost);
    setCashBalance(nextCash);
    persist({ cashBalance: nextCash });

    // Rata-rata harga beli dihitung ulang untuk aset yang sudah dimiliki.
    const merged = holdings.map((h) => ({ ...h }));
    const touched: PortfolioHolding[] = [];
    for (const alloc of plan.allocations) {
      const asset = assets.find((a) => a.ticker === alloc.ticker);
      if (!asset) continue;

      const existing = merged.find((h) => h.ticker === alloc.ticker);
      if (existing) {
        const totalQty = existing.quantity + alloc.quantity;
        existing.avgPrice =
          (existing.avgPrice * existing.quantity + alloc.cost) / (totalQty || 1);
        existing.quantity = totalQty;
        touched.push({ ...existing });
      } else {
        const created: PortfolioHolding = {
          ticker: alloc.ticker,
          name: alloc.name,
          category:
            asset.category === 'Saham'
              ? 'Saham'
              : asset.category === 'ETF'
                ? 'ETF'
                : 'Other assets',
          quantity: alloc.quantity,
          avgPrice: alloc.price,
        };
        merged.push(created);
        touched.push(created);
      }
    }

    setHoldings(merged);
    persist({ holdings: merged });

    const markers: TradeMarker[] = plan.allocations.map((alloc) => ({
      id: `tr-${stamp}-${alloc.ticker}`,
      ticker: alloc.ticker,
      side: 'BUY',
      price: alloc.price,
      quantity: alloc.quantity,
      time: nowTime,
      pointRatio: 0.92,
    }));
    if (markers.length > 0) {
      const nextTrades = [...markers, ...trades];
      setTrades(nextTrades);
      persist({ trades: nextTrades });
    }

    if (supabase && uid && !uid.startsWith('local:')) {
      void insertTradeLogs(
        supabase,
        uid,
        plan.allocations.map((alloc) => ({
          ticker: alloc.ticker,
          side: 'BUY' as const,
          price: alloc.price,
          quantity: alloc.quantity,
          realizedPL: 0,
        }))
      );
      touched.forEach((holding) => {
        void upsertHolding(supabase, uid, holding);
      });
      void updateCashBalance(supabase, uid, nextCash);
    }

    // Positive price impact ringan: market langsung bereaksi naik setelah borong.
    const impactByTicker = new Map<string, number>();
    plan.allocations.forEach((alloc) => {
      impactByTicker.set(alloc.ticker, alloc.cost);
    });
    setAssets((prev) =>
      prev.map((item) => {
        const notional = impactByTicker.get(item.ticker);
        if (!notional) return item;
        const pct = computeBatchPriceImpact(item, notional);
        if (pct <= 0) return item;
        const nextPrice = item.price * (1 + pct);
        return {
          ...item,
          price: nextPrice,
          history: pushHistoryPoint(item, nextPrice),
        };
      })
    );

    const bought = plan.allocations.length;
    setNotifications((prev) => [
      {
        id: `ord-${stamp}`,
        type: 'portfolio',
        title: 'Investasi Semua Perusahaan Berhasil',
        message: `${bought} aset dibeli senilai ${formatIDR(plan.totalCost)} dari modal ${formatIDR(
          plan.requested
        )}, saldo kas sekarang ${formatIDR(nextCash)}.`,
        time: 'Baru saja',
        unread: true,
      },
      ...prev,
    ]);
    showToast(
      `Borong ${bought} aset (${formatIDR(plan.totalCost)}) berhasil • saldo kas ${formatIDR(nextCash)}`
    );

    return { ok: true, bought, totalCost: plan.totalCost, remaining: plan.remaining };
  };

  /**
   * Price impact: order beli mendorong harga naik, order jual menekannya turun.
   * Titik history ikut diperbarui supaya perubahan langsung terlihat di grafik.
   */
  const applyImpact = (ticker: string, side: 'BUY' | 'SELL', quantity: number) => {
    setAssets((prev) =>
      prev.map((item) => {
        if (item.ticker !== ticker) return item;
        const { nextPrice } = applyPriceImpact(item, side, quantity, tickIndexRef.current);
        return {
          ...item,
          price: nextPrice,
          history: pushHistoryPoint(item, nextPrice),
        };
      })
    );
  };

  /* ------------------------------------------------------- profil & reset --- */

  const markAllNotificationsRead = () => {
    const next = notifications.map((n) => ({ ...n, unread: false }));
    setNotifications(next);
    persist({ notifications: next });
    showToast('Semua notifikasi ditandai sudah dibaca');
  };

  const updateProfile = (name: string, email: string) => {
    const updated: UserProfile = {
      ...user,
      name,
      email,
      avatarInitials: initialsOf(name),
    };
    setUser(updated);

    const uid = activeUserIdRef.current;
    const supabase = getSupabaseClient();
    if (supabase && uid && !uid.startsWith('local:')) {
      void updateProfileRow(supabase, uid, {
        full_name: name,
        avatar_initials: updated.avatarInitials,
      });
    }
    showToast('Profil berhasil diperbarui');
  };

  const resetSimulation = () => {
    const uid = activeUserIdRef.current;
    setHoldings([]);
    setCashBalance(STARTING_CASH);
    setWatchlist(DEFAULT_WATCHLIST);
    setTrades([]);
    setDailyClaimsCount(0);
    setLastDailyClaimAt(null);
    persist({
      holdings: [],
      cashBalance: STARTING_CASH,
      watchlist: DEFAULT_WATCHLIST,
      trades: [],
      dailyClaimsCount: 0,
      lastDailyClaimAt: null,
    });

    const supabase = getSupabaseClient();
    if (supabase && uid && !uid.startsWith('local:')) {
      void supabase.from('holdings').delete().eq('user_id', uid);
      void supabase.from('trade_logs').delete().eq('user_id', uid);
      void updateCashBalance(supabase, uid, STARTING_CASH);
    }
    showToast('Data portofolio dikembalikan ke awal');
  };

  const value = useMemo<RuporaContextValue>(
    () => ({
      hydrated,
      isAuthenticated,
      user,
      activePage,
      selectedTicker,
      assets,
      watchlist,
      holdings,
      cashBalance,
      notifications,
      trades,
      theme,
      toastMessage,
      dailyClaim,
      dailyClaimCountdown,
      claimingDaily,
      setActivePage,
      openStockDetail,
      loginDemo,
      signupDemo,
      logoutDemo,
      toggleWatchlist,
      simulateOrder,
      investInAllMarket,
      simulateMarketTick,
      addCashBalance,
      claimDailyReward,
      markAllNotificationsRead,
      updateProfile,
      setTheme: setThemeState,
      resetSimulation,
      showToast,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      hydrated,
      isAuthenticated,
      user,
      activePage,
      selectedTicker,
      assets,
      watchlist,
      holdings,
      cashBalance,
      notifications,
      trades,
      theme,
      toastMessage,
      dailyClaim,
      dailyClaimCountdown,
      claimingDaily,
    ]
  );

  return <RuporaContext.Provider value={value}>{children}</RuporaContext.Provider>;
}

export function useRupora() {
  const ctx = useContext(RuporaContext);
  if (!ctx) throw new Error('useRupora must be used inside RuporaProvider');
  return ctx;
}