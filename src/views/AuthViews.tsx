'use client';

import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useRupora } from '@/context/RuporaContext';
import { getSupabaseClient } from '@/lib/supabase';

/** Kerangka bersama: panel brand gelap di kiri, form di kanan. */
function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh w-full bg-[#F3F5F9] dark:bg-[#0E1621]">
      {/* Panel brand — logo resmi tampil polos di atas hitam, sesuai artwork */}
      <aside className="relative hidden w-[46%] max-w-[620px] shrink-0 overflow-hidden bg-[#070C14] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-90"
          style={{
            background:
              'radial-gradient(85% 60% at 22% 30%, rgba(53,109,255,0.28) 0%, transparent 62%), radial-gradient(60% 50% at 85% 88%, rgba(79,195,255,0.16) 0%, transparent 68%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,178,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,178,255,0.5) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(70% 60% at 30% 40%, #000 10%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(70% 60% at 30% 40%, #000 10%, transparent 75%)',
          }}
        />

        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/rupora-logo.png"
            alt="RUPORA — See the market. Understand your moves."
            width={1258}
            height={360}
            className="w-[300px] max-w-full select-none"
            draggable={false}
          />
        </div>

        <div className="relative max-w-[27rem]">
          <h2 className="font-display text-[30px] font-bold leading-[1.15] tracking-[-0.025em] text-white">
            Pasar bergerak setiap&nbsp;detik.
            <br />
            <span className="text-[#7FA8FF]">Keputusanmu harus siap.</span>
          </h2>
          <p className="mt-4 text-[13px] leading-relaxed text-slate-400">
            Simulator portofolio saham, indeks, dan kripto Indonesia — latih strategi tanpa risiko dana
            sungguhan.
          </p>

          <div className="mt-8 flex flex-wrap gap-2">
            {['IHSG', 'LQ45', 'GOLD', 'BTC'].map((t) => (
              <span
                key={t}
                className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold tracking-wide text-slate-300 backdrop-blur-sm"
              >
                {t}
              </span>
            ))}
          </div>
        </div>

        <p className="relative flex items-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-[#16B981]" />
          Data akun terisolasi per pengguna
        </p>
      </aside>

      <main className="flex min-w-0 flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}

function Field({
  icon: Icon,
  label,
  ...props
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5F6B7C] dark:text-[#93A1B5]">
        {label}
      </span>
      <span className="group relative flex items-center">
        <Icon
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#B4BECD] transition-colors duration-200 group-focus-within:text-[#356DFF]"
          strokeWidth={1.9}
        />
        <input
          {...props}
          className="w-full rounded-[14px] border border-[#E6EBF2] bg-[#FAFBFD] py-3 pl-10 pr-3.5 text-[13.5px] text-[#17212B] outline-none transition-[border-color,background-color,box-shadow] duration-200 placeholder:text-[#B4BECD] focus:border-[#356DFF] focus:bg-white focus:shadow-[0_0_0_3px_rgba(53,109,255,0.12)] dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:bg-white/[0.07]"
        />
      </span>
    </label>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  minLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5F6B7C] dark:text-[#93A1B5]">
        {label}
      </span>
      <span className="group relative flex items-center">
        <Lock
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#B4BECD] transition-colors duration-200 group-focus-within:text-[#356DFF]"
          strokeWidth={1.9}
        />
        <input
          type={visible ? 'text' : 'password'}
          required
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-[14px] border border-[#E6EBF2] bg-[#FAFBFD] py-3 pl-10 pr-11 text-[13.5px] text-[#17212B] outline-none transition-[border-color,background-color,box-shadow] duration-200 focus:border-[#356DFF] focus:bg-white focus:shadow-[0_0_0_3px_rgba(53,109,255,0.12)] dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:bg-white/[0.07]"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
          className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-lg text-[#B4BECD] transition hover:bg-[#EEF2F7] hover:text-[#5C6878] active:scale-90 dark:hover:bg-white/10"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}

function ErrorNote({ message }: { message: string }) {
  return (
    <div className="rise flex gap-2.5 rounded-[14px] border border-[#F05A72]/25 bg-[#F05A72]/8 px-3.5 py-2.5">
      <AlertCircle className="mt-px h-4 w-4 shrink-0 text-[#F05A72]" strokeWidth={2.2} />
      <p className="text-[11.5px] font-medium leading-relaxed text-[#C2334A] dark:text-[#FF8FA1]">
        {message}
      </p>
    </div>
  );
}

function SubmitButton({ loading, idle, busy }: { loading: boolean; idle: string; busy: string }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-[#356DFF] py-3 text-[13.5px] font-bold text-white shadow-[0_12px_26px_-14px_rgba(53,109,255,0.95)] transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#2558E8] hover:shadow-[0_16px_30px_-14px_rgba(53,109,255,1)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-65"
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {busy}
        </>
      ) : (
        <>
          {idle}
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </>
      )}
    </button>
  );
}

export function LoginView() {
  const { loginDemo, setActivePage } = useRupora();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg(
        'Konfigurasi Supabase di .env.local belum terbaca. Pastikan file sudah di-save dan server di-restart.'
      );
      return;
    }

    setLoading(true);
    try {
      // Sesi yang berhasil masuk diproses oleh onAuthStateChange di context,
      // yang memuat profil & data milik user.id tersebut saja.
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setErrorMsg(`Supabase Auth: ${error.message}`);
        return;
      }
    } catch (err) {
      setErrorMsg(`Koneksi gagal: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="rise">
        <div className="mb-7 lg:hidden">
          <div className="inline-block rounded-[13px] bg-gradient-to-br from-[#16233A] via-[#0D1626] to-[#080E18] px-2.5 py-2 ring-1 ring-inset ring-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/rupora-logo-compact.png"
              alt="RUPORA"
              width={1258}
              height={360}
              className="h-[21px] w-auto"
            />
          </div>
        </div>

        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#356DFF]">Masuk</p>
        <h1 className="mt-2 font-display text-[27px] font-bold tracking-[-0.025em] text-[#17212B] dark:text-white">
          Selamat datang kembali
        </h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5F6B7C] dark:text-[#93A1B5]">
          Lanjutkan memantau pasar dan portofolio kamu.
        </p>

        {errorMsg && (
          <div className="mt-5">
            <ErrorNote message={errorMsg} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <Field
            icon={Mail}
            label="Email"
            type="email"
            required
            autoComplete="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />
          <div className="pt-1">
            <SubmitButton loading={loading} idle="Masuk" busy="Memproses..." />
          </div>
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-[#E6EBF2] dark:bg-white/10" />
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#B4BECD]">
            atau
          </span>
          <span className="h-px flex-1 bg-[#E6EBF2] dark:bg-white/10" />
        </div>

        <button
          type="button"
          onClick={() => loginDemo(email || 'demo@rupora.local', 'Demo Trader')}
          className="w-full rounded-[14px] border border-[#E6EBF2] bg-white py-2.5 text-[12.5px] font-semibold text-[#5C6878] transition-[transform,border-color,background-color] duration-200 hover:border-[#C9D6EA] hover:bg-[#FAFBFD] active:scale-[0.985] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
        >
          Masuk cepat · Mode lokal
        </button>

        <p className="mt-6 text-center text-[12px] text-[#5F6B7C] dark:text-[#93A1B5]">
          Belum punya akun?{' '}
          <button
            type="button"
            onClick={() => setActivePage('signup')}
            className="font-bold text-[#356DFF] transition hover:text-[#2558E8] hover:underline"
          >
            Daftar sekarang
          </button>
        </p>
      </div>
    </AuthShell>
  );
}

export function SignUpView() {
  const { setActivePage, showToast } = useRupora();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = name.trim() || email.split('@')[0] || 'Trader';
    const supabase = getSupabaseClient();

    if (!supabase) {
      setErrorMsg('Konfigurasi Supabase di .env.local belum terbaca. Restart server terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: cleanName } },
      });
      if (error) {
        setErrorMsg(`Supabase Auth: ${error.message}`);
        return;
      }
      if (!data.user) {
        setErrorMsg(
          'Pendaftaran tidak mengembalikan user. Cek pengaturan Authentication -> Email di Supabase.'
        );
        return;
      }

      // Bila konfirmasi email aktif, sesi belum terbentuk — jangan paksa login.
      if (!data.session) {
        showToast('Akun dibuat. Cek email untuk konfirmasi sebelum masuk.');
        setActivePage('login');
        return;
      }

      // Sesi aktif → onAuthStateChange memuat profil user baru ini saja.
      showToast('Akun RUPORA berhasil terdaftar');
    } catch (err) {
      setErrorMsg(`Koneksi gagal: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="rise">
        <div className="mb-7 lg:hidden">
          <div className="inline-block rounded-[13px] bg-gradient-to-br from-[#16233A] via-[#0D1626] to-[#080E18] px-2.5 py-2 ring-1 ring-inset ring-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/rupora-logo-compact.png"
              alt="RUPORA"
              width={1258}
              height={360}
              className="h-[21px] w-auto"
            />
          </div>
        </div>

        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#356DFF]">Daftar</p>
        <h1 className="mt-2 font-display text-[27px] font-bold tracking-[-0.025em] text-[#17212B] dark:text-white">
          Mulai portofolio kamu
        </h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5F6B7C] dark:text-[#93A1B5]">
          Akun baru mendapat saldo awal <strong className="text-[#17212B] dark:text-white">Rp 5.000.000</strong>{' '}
          dan portofolio kosong milikmu sendiri.
        </p>

        {errorMsg && (
          <div className="mt-5">
            <ErrorNote message={errorMsg} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <Field
            icon={User}
            label="Nama Lengkap"
            type="text"
            required
            autoComplete="name"
            placeholder="Nama kamu"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Field
            icon={Mail}
            label="Email"
            type="email"
            required
            autoComplete="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <PasswordField
            label="Password · min. 6 karakter"
            autoComplete="new-password"
            minLength={6}
            value={password}
            onChange={setPassword}
          />
          <div className="pt-1">
            <SubmitButton loading={loading} idle="Buat akun" busy="Mendaftarkan..." />
          </div>
        </form>

        <p className="mt-6 text-center text-[12px] text-[#5F6B7C] dark:text-[#93A1B5]">
          Sudah punya akun?{' '}
          <button
            type="button"
            onClick={() => setActivePage('login')}
            className="font-bold text-[#356DFF] transition hover:text-[#2558E8] hover:underline"
          >
            Masuk di sini
          </button>
        </p>
      </div>
    </AuthShell>
  );
}