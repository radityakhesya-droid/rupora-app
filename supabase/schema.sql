-- ============================================================================
-- RUPORA — Skema multi-tenant + RLS + RPC
-- Jalankan seluruh file ini di Supabase SQL Editor (satu kali, idempotent).
-- ============================================================================

-- ---------------------------------------------------------------- profiles --
create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  full_name           text,
  avatar_initials     text,
  email               text,
  cash_balance        numeric(20, 2) not null default 5000000,
  role                text not null default 'user',
  rank_name           text not null default 'Pemula',
  rank_level          integer not null default 0,
  daily_claims_count  integer not null default 0,
  last_daily_claim_at timestamptz,
  updated_at          timestamptz not null default now()
);

alter table public.profiles
  add column if not exists role                text not null default 'user',
  add column if not exists rank_name           text not null default 'Pemula',
  add column if not exists rank_level          integer not null default 0,
  add column if not exists daily_claims_count  integer not null default 0,
  add column if not exists last_daily_claim_at timestamptz,
  add column if not exists email               text,
  add column if not exists cash_balance        numeric(20, 2) not null default 5000000,
  add column if not exists updated_at          timestamptz not null default now();

-- Admin = role 'admin' pada baris milik user yang sedang login, ATAU email
-- yang di-whitelist. Tidak ada jalur lain: user baru selalu role 'user'.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'admin'
        or lower(coalesce(p.email, '')) = 'radityakhesya@gmail.com'
      )
  );
$$;

-- ---------------------------------------------------------------- holdings --
create table if not exists public.holdings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  ticker     text not null,
  name       text not null default '',
  category   text not null default 'Saham',
  quantity   numeric(20, 4) not null default 0,
  avg_price  numeric(20, 2) not null default 0,
  updated_at timestamptz not null default now(),
  unique (user_id, ticker)
);

-- ---------------------------------------------------------------- watchlist --
create table if not exists public.watchlist (
  user_id    uuid not null references auth.users (id) on delete cascade,
  ticker     text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, ticker)
);

-- ------------------------------------------------------------ trade_logs ----
create table if not exists public.trade_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  ticker      text not null,
  side        text not null check (side in ('BUY', 'SELL')),
  price       numeric(20, 2) not null,
  quantity    numeric(20, 4) not null,
  realized_pl numeric(20, 2) not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists trade_logs_user_created_idx
  on public.trade_logs (user_id, created_at desc);

-- ----------------------------------------------------------- daily_claims ---
-- Ledger klaim harian; timestamp utama tetap di profiles.last_daily_claim_at.
create table if not exists public.daily_claims (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  amount      numeric(20, 2) not null default 100000,
  claimed_at  timestamptz not null default now()
);

create index if not exists daily_claims_user_claimed_idx
  on public.daily_claims (user_id, claimed_at desc);

-- ------------------------------------------------------------------- RLS ----
alter table public.profiles   enable row level security;
alter table public.holdings   enable row level security;
alter table public.watchlist  enable row level security;
alter table public.trade_logs enable row level security;
alter table public.daily_claims enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert with check (id = auth.uid());

drop policy if exists holdings_owner_all on public.holdings;
create policy holdings_owner_all on public.holdings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists watchlist_owner_all on public.watchlist;
create policy watchlist_owner_all on public.watchlist
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists trade_logs_owner_all on public.trade_logs;
create policy trade_logs_owner_all on public.trade_logs
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists daily_claims_owner_all on public.daily_claims;
create policy daily_claims_owner_all on public.daily_claims
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop trigger if exists guard_profile_privileges_trg on public.profiles;
drop function if exists public.guard_profile_privileges();

-- Mencegah eskalasi hak akses: user tidak boleh menaikkan role/rank/klaim
-- miliknya sendiri lewat UPDATE langsung (RLS hanya membatasi baris, bukan kolom).
create or replace function public.guard_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(current_setting('rupora.internal', true), '') = '1' then
    return new;
  end if;

  if new.role               is distinct from old.role
     or new.rank_name       is distinct from old.rank_name
     or new.rank_level      is distinct from old.rank_level
     or new.daily_claims_count is distinct from old.daily_claims_count
     or new.last_daily_claim_at is distinct from old.last_daily_claim_at then
    if not public.is_admin() then
      raise exception 'Kolom hak akses hanya dapat diubah oleh admin.';
    end if;
  end if;

  return new;
end;
$$;

create trigger guard_profile_privileges_trg
  before update on public.profiles
  for each row execute function public.guard_profile_privileges();

-- ---------------------------------------------- profil otomatis saat daftar --
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_initials, cash_balance, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    upper(left(coalesce(new.raw_user_meta_data ->> 'full_name', new.email), 2)),
    5000000,
    -- Admin hanya untuk email yang di-whitelist; semua pendaftar lain = user.
    case when lower(new.email) = 'radityakhesya@gmail.com' then 'admin' else 'user' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------ klaim harian --
-- Kunci 24 jam di server: klien tidak bisa menembusnya walau UI dimanipulasi.
create or replace function public.claim_daily_bonus()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_profile   public.profiles%rowtype;
  v_cooldown  constant interval := interval '24 hours';
  v_bonus     constant numeric := 100000;
  v_next_at   timestamptz;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'message', 'Sesi tidak valid. Silakan login ulang.');
  end if;

  -- lewati guard kolom hak akses untuk perubahan yang sah dari RPC ini
  perform set_config('rupora.internal', '1', true);

  select * into v_profile
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'Profil tidak ditemukan.');
  end if;

  if v_profile.last_daily_claim_at is not null
     and now() - v_profile.last_daily_claim_at < v_cooldown then
    v_next_at := v_profile.last_daily_claim_at + v_cooldown;
    return jsonb_build_object(
      'ok', false,
      'message', 'Klaim harian belum tersedia. Coba lagi setelah cooldown 24 jam.',
      'next_claim_at', v_next_at,
      'seconds_remaining', ceil(extract(epoch from (v_next_at - now())))
    );
  end if;

  update public.profiles
     set cash_balance        = cash_balance + v_bonus,
         daily_claims_count  = daily_claims_count + 1,
         last_daily_claim_at = now(),
         updated_at          = now()
   where id = v_uid
   returning * into v_profile;

  insert into public.daily_claims (user_id, amount) values (v_uid, v_bonus);

  return jsonb_build_object(
    'ok', true,
    'message', 'Bonus harian +Rp 100.000 berhasil diklaim.',
    'cash_balance', v_profile.cash_balance,
    'daily_claims_count', v_profile.daily_claims_count,
    'last_daily_claim_at', v_profile.last_daily_claim_at,
    'next_claim_at', v_profile.last_daily_claim_at + v_cooldown
  );
end;
$$;

-- --------------------------------------------------------------- admin RPC --
create or replace function public.admin_mint_balance(amount numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_new numeric;
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'message', 'Akses ditolak: hanya admin.');
  end if;
  if amount is null or amount <= 0 then
    return jsonb_build_object('ok', false, 'message', 'Nominal harus lebih dari 0.');
  end if;

  perform set_config('rupora.internal', '1', true);

  update public.profiles
     set cash_balance = cash_balance + amount, updated_at = now()
   where id = v_uid
   returning cash_balance into v_new;

  return jsonb_build_object('ok', true, 'message', 'Saldo admin ditambah.', 'cash_balance', v_new);
end;
$$;

create or replace function public.admin_send_balance(target_user_id uuid, amount numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender numeric;
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'message', 'Akses ditolak: hanya admin.');
  end if;
  if target_user_id is null or amount is null or amount <= 0 then
    return jsonb_build_object('ok', false, 'message', 'Target atau nominal tidak valid.');
  end if;

  perform set_config('rupora.internal', '1', true);

  select cash_balance into v_sender from public.profiles where id = auth.uid() for update;
  if coalesce(v_sender, 0) < amount then
    return jsonb_build_object('ok', false, 'message', 'Saldo admin tidak mencukupi.');
  end if;

  update public.profiles set cash_balance = cash_balance - amount, updated_at = now()
   where id = auth.uid();
  update public.profiles set cash_balance = cash_balance + amount, updated_at = now()
   where id = target_user_id;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'User tujuan tidak ditemukan.');
  end if;

  return jsonb_build_object('ok', true, 'message', 'Saldo berhasil dikirim.');
end;
$$;

-- ------------------------------------------------------------ leaderboard ---
create or replace function public.get_profit_leaderboard(period_filter text default 'ALL')
returns table (
  user_id         uuid,
  full_name       text,
  avatar_initials text,
  total_profit    numeric,
  total_trades    bigint,
  win_rate        numeric
)
language sql
stable
security definer
set search_path = public
as $$
  with bounds as (
    select case upper(coalesce(period_filter, 'ALL'))
             when 'WEEKLY'  then now() - interval '7 days'
             when 'MONTHLY' then now() - interval '30 days'
             else timestamptz '1970-01-01'
           end as since
  )
  select p.id,
         coalesce(p.full_name, 'Trader') as full_name,
         coalesce(p.avatar_initials, 'RP') as avatar_initials,
         coalesce(sum(t.realized_pl) filter (where t.side = 'SELL'), 0) as total_profit,
         count(t.id) filter (where t.side = 'SELL') as total_trades,
         coalesce(
           round(
             100.0 * count(t.id) filter (where t.side = 'SELL' and t.realized_pl > 0)
             / nullif(count(t.id) filter (where t.side = 'SELL'), 0)
           , 1),
           0
         ) as win_rate
  from public.profiles p
  left join public.trade_logs t
    on t.user_id = p.id
   and t.created_at >= (select since from bounds)
  group by p.id, p.full_name, p.avatar_initials
  order by total_profit desc;
$$;

grant execute on function public.claim_daily_bonus()                 to authenticated;
grant execute on function public.admin_mint_balance(numeric)         to authenticated;
grant execute on function public.admin_send_balance(uuid, numeric)   to authenticated;
grant execute on function public.get_profit_leaderboard(text)        to authenticated, anon;
