import { useState, type FormEvent, type ReactNode } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { BrandLogo } from './BrandLogo';

type ThemeMode = 'system' | 'light' | 'dark';

interface LoginViewProps {
  themeMode: ThemeMode;
  onThemeModeChange: (mode: ThemeMode) => void;
  onLoginGuard?: (active: boolean) => void;
}

const ICON_PROPS = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const SystemIcon = () => (
  <svg {...ICON_PROPS}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
  </svg>
);

const SunIcon = () => (
  <svg {...ICON_PROPS}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>
);

const MoonIcon = () => (
  <svg {...ICON_PROPS}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: ReactNode }[] = [
  { value: 'system', label: 'Ikuti sistem', icon: <SystemIcon /> },
  { value: 'light', label: 'Mode terang', icon: <SunIcon /> },
  { value: 'dark', label: 'Mode gelap', icon: <MoonIcon /> },
];

const FALLBACK_DOMAIN = 'gudang.local';

// Pesan dari validasi aplikasi sendiri (sudah berbahasa Indonesia, tampil apa adanya)
class FormError extends Error {}

const CONFIG_ERROR_MESSAGE = 'Layanan masuk belum siap. Silakan hubungi administrator sistem.';

// Mengubah pesan teknis dari server menjadi kalimat singkat yang mudah dipahami
const friendlyAuthError = (raw?: string): string => {
  const msg = (raw || '').toLowerCase();
  if (msg.includes('invalid login credentials')) return 'Username atau password salah.';
  if (msg.includes('email not confirmed'))
    return 'Akun belum diaktivasi. Buka email Anda lalu klik tautan aktivasinya.';
  if (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('load failed')
  )
    return 'Koneksi bermasalah. Periksa internet Anda lalu coba lagi.';
  if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('security purposes'))
    return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
  if (msg.includes('timeout') || msg.includes('503') || msg.includes('504') || msg.includes('500'))
    return 'Server sedang bermasalah. Silakan coba lagi beberapa saat lagi.';
  if (msg.includes('password should be') || msg.includes('weak password'))
    return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
  return 'Terjadi kendala saat memproses permintaan. Silakan coba lagi.';
};

// Penanda perangkat/browser yang pernah berhasil masuk (untuk sapaan "Selamat datang kembali")
const VISITED_KEY = 'gudang-pernah-masuk';

const hasVisitedBefore = (): boolean => {
  try {
    return window.localStorage.getItem(VISITED_KEY) === '1';
  } catch {
    return false;
  }
};

const markVisited = () => {
  try {
    window.localStorage.setItem(VISITED_KEY, '1');
  } catch {
    // abaikan jika penyimpanan tidak tersedia
  }
};

type LoginGroup = 'staff' | 'employee';
interface PopupState {
  message: string;
  target: LoginGroup;
  buttonLabel: string;
}

const getPopupFor = (target: LoginGroup): PopupState =>
  target === 'employee'
    ? {
        message: 'Anda adalah karyawan, silakan login akun karyawan.',
        target: 'employee',
        buttonLabel: 'Login Akun Karyawan',
      }
    : {
        message: 'Anda adalah Admin/Staf, silakan login di bagian Admin & Staf.',
        target: 'staff',
        buttonLabel: 'Login Admin & Staf',
      };

type Mode = 'login' | 'forgot' | 'register';

// Catat aktivitas (login, daftar) ke tabel activity_logs lewat fungsi log_activity
const recordActivity = async (event: string) => {
  try {
    await supabase?.rpc('log_activity', {
      p_event: event,
      p_user_agent: navigator.userAgent,
    });
  } catch {
    // abaikan jika pencatatan gagal
  }
};

// Domain email yang diizinkan untuk pendaftaran (Google dan Yahoo).
// Tambahkan domain lain di daftar ini kalau diperlukan.
const ALLOWED_EMAIL_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.id',
  'ymail.com',
  'rocketmail.com',
];

const INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-xl text-base sm:text-[15px] border border-line bg-surface text-ink placeholder:text-ink-soft/70 transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand disabled:opacity-60';
const LABEL_CLASS = 'block text-sm font-medium mb-1.5 text-ink';
const PRIMARY_BTN_CLASS =
  'w-full h-11 px-4 rounded-xl text-[15px] font-semibold bg-brand text-brand-ink inline-flex items-center justify-center gap-2 hover:brightness-110 active:brightness-95 disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface';
const TEXT_BTN_CLASS =
  'text-sm font-semibold text-brand hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';
const BACK_BTN_CLASS =
  'w-full min-h-[40px] text-sm font-medium text-ink-soft hover:text-ink cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

const Spinner = () => (
  <svg
    className="animate-spin"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const NOTICE_TONES = {
  warn: 'bg-warn-soft text-warn border-warn/30',
  error: 'bg-out-soft text-out border-out/30',
  ok: 'bg-ok-soft text-ok border-ok/30',
} as const;

function Notice({
  tone,
  id,
  role,
  children,
}: {
  tone: keyof typeof NOTICE_TONES;
  id?: string;
  role: 'alert' | 'status';
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      role={role}
      className={`mb-4 px-3.5 py-2.5 rounded-xl text-sm font-medium leading-snug border ${NOTICE_TONES[tone]}`}
    >
      {children}
    </div>
  );
}

const EyeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17.94 17.94A10.5 10.5 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 4.06-5.06" />
    <path d="M9.9 4.24A9.8 9.8 0 0 1 12 5c6.5 0 10 7 10 7a18.6 18.6 0 0 1-2.16 3.19" />
    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
    <path d="M2 2l20 20" />
  </svg>
);

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  minLength?: number;
}

// Input password dengan tombol mata untuk menampilkan/menyembunyikan isinya
function PasswordInput({ id, value, onChange, placeholder, autoComplete, minLength }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const label = visible ? 'Sembunyikan password' : 'Tampilkan password';
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        enterKeyHint={autoComplete === 'current-password' ? 'go' : 'next'}
        className={`${INPUT_CLASS} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={label}
        aria-pressed={visible}
        title={label}
        className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-ink-soft hover:text-ink cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}

const BENEFITS = [
  'Cari dan lihat stok material kapan saja',
  'Catat barang masuk dan keluar dengan cepat',
  'Pantau material yang menipis atau habis',
];

export function LoginView({ themeMode, onThemeModeChange, onLoginGuard }: LoginViewProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [isReturning] = useState(hasVisitedBefore);

  // Bagian login: 'staff' = Admin & Staf, 'employee' = Karyawan
  const [group, setGroup] = useState<'staff' | 'employee'>('staff');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [resetEmail, setResetEmail] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);

  // State form daftar
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  // Popup salah tempat login (akun karyawan di tab Admin/Staf, atau sebaliknya)
  const [popup, setPopup] = useState<PopupState | null>(null);
  const [infoMsg, setInfoMsg] = useState(() => {
    try {
      if (window.sessionStorage.getItem('gudang-idle-logout')) {
        window.sessionStorage.removeItem('gudang-idle-logout');
        return 'Anda keluar otomatis karena lama tidak aktif. Silakan masuk kembali.';
      }
    } catch {
      // abaikan jika penyimpanan tidak tersedia
    }
    return '';
  });

  const goToMode = (next: Mode) => {
    setErrorMsg('');
    setInfoMsg('');
    setMode(next);
  };

  const switchGroup = (next: 'staff' | 'employee') => {
    setGroup(next);
    setErrorMsg('');
    setInfoMsg('');
  };

  const resolveEmailByUsername = async (rawUsername: string): Promise<string> => {
    const clean = rawUsername.trim().toLowerCase();
    if (!clean) {
      throw new FormError('Username wajib diisi.');
    }

    if (clean.includes('@')) {
      return clean;
    }

    if (supabase) {
      const { data, error } = await supabase.rpc('get_login_email', {
        p_username: clean,
      });

      if (!error && data) {
        return String(data).trim().toLowerCase();
      }
    }

    return `${clean}@${FALLBACK_DOMAIN}`;
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg('');
    setInfoMsg('');

    if (!supabase || !isSupabaseConfigured) {
      console.error(
        'Konfigurasi Supabase belum terbaca. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY sudah diatur lalu di-redeploy.'
      );
      setErrorMsg(CONFIG_ERROR_MESSAGE);
      return;
    }

    setIsSubmitting(true);
    // Tahan halaman login selama level akun dicek, supaya dashboard tidak sempat tampil
    onLoginGuard?.(true);

    try {
      const resolvedEmail = await resolveEmailByUsername(username);
      const { data: signInData, error } = await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password,
      });
      if (error) {
        setErrorMsg(
          friendlyAuthError(error.message)
        );
      } else {
        // Cek apakah level akun sesuai dengan tab yang dipilih
        const userId = signInData.user?.id;
        if (userId) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', userId)
            .maybeSingle();

          const role = String(prof?.role ?? '').toLowerCase();
          const isStaffGroup = role === 'admin' || role === 'staff';

          if (role && group === 'staff' && !isStaffGroup) {
            await supabase.auth.signOut();
            setPopup(getPopupFor('employee'));
          } else if (role && group === 'employee' && isStaffGroup) {
            await supabase.auth.signOut();
            setPopup(getPopupFor('staff'));
          } else {
            markVisited();
            await recordActivity('LOGIN');
          }
        }
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(
        err instanceof FormError ? err.message : friendlyAuthError(err?.message)
      );
    } finally {
      setIsSubmitting(false);
      onLoginGuard?.(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (isRegistering) return;
    setErrorMsg('');
    setInfoMsg('');

    if (!supabase || !isSupabaseConfigured) {
      console.error(
        'Konfigurasi Supabase belum terbaca. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY sudah diatur lalu di-redeploy.'
      );
      setErrorMsg(CONFIG_ERROR_MESSAGE);
      return;
    }

    const cleanName = regFullName.trim();
    const cleanUsername = regUsername.trim().toLowerCase();
    const cleanEmail = regEmail.trim().toLowerCase();

    if (!/^[a-z0-9._-]{3,30}$/.test(cleanUsername)) {
      setErrorMsg(
        'Username 3-30 karakter, hanya huruf kecil, angka, titik, garis bawah, atau strip (tanpa spasi dan tanpa @).'
      );
      return;
    }

    const emailDomain = cleanEmail.split('@')[1] || '';
    if (!ALLOWED_EMAIL_DOMAINS.includes(emailDomain)) {
      setErrorMsg(
        'Gunakan email aktif dari Google (Gmail) atau Yahoo. Email di luar itu tidak dapat didaftarkan.'
      );
      return;
    }

    if (regPassword.length < 6) {
      setErrorMsg('Password minimal 6 karakter.');
      return;
    }

    if (regPassword !== regConfirm) {
      setErrorMsg('Konfirmasi password tidak sama dengan password.');
      return;
    }

    setIsRegistering(true);
    try {
      // Cek username belum dipakai
      const { data: existing } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', cleanUsername)
        .maybeSingle();

      if (existing) {
        setErrorMsg('Username sudah dipakai. Silakan pilih username lain.');
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: regPassword,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            username: cleanUsername,
            full_name: cleanName || cleanUsername,
          },
        },
      });

      if (error) {
        setErrorMsg(
          error.message.toLowerCase().includes('already registered')
            ? 'Email ini sudah terdaftar. Silakan masuk atau gunakan Lupa password.'
            : friendlyAuthError(error.message)
        );
        return;
      }

      setRegPassword('');
      setRegConfirm('');

      if (data.session) {
        // Konfirmasi email nonaktif: user otomatis masuk, App.tsx akan menampilkan dashboard.
        markVisited();
        await recordActivity('REGISTER');
        return;
      }

      // Konfirmasi email aktif: user harus klik tautan aktivasi di emailnya dulu.
      setMode('login');
      setGroup('employee');
      setUsername(cleanUsername);
      setInfoMsg(
        `Pendaftaran berhasil. Kami mengirim tautan aktivasi ke ${cleanEmail}. Buka email tersebut (cek juga folder Spam), klik tautan aktivasinya, lalu masuk di sini.`
      );
    } catch (err: any) {
      console.error(err);
      setErrorMsg(friendlyAuthError(err?.message));
    } finally {
      setIsRegistering(false);
    }
  };

  const handleForgotPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (isSendingReset) return;
    setErrorMsg('');
    setInfoMsg('');

    if (!supabase || !isSupabaseConfigured) {
      console.error(
        'Konfigurasi Supabase belum terbaca. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY sudah diatur lalu di-redeploy.'
      );
      setErrorMsg(CONFIG_ERROR_MESSAGE);
      return;
    }

    const emailClean = resetEmail.trim();
    if (!emailClean) {
      setErrorMsg('Masukkan alamat email terdaftar untuk menerima tautan reset password.');
      return;
    }

    setIsSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(emailClean, {
        redirectTo: `${window.location.origin}/`,
      });

      if (error) {
        setErrorMsg(friendlyAuthError(error.message));
      } else {
        setInfoMsg(
          `Tautan reset password telah dikirim ke ${emailClean}. Silakan periksa kotak masuk atau folder Spam.`
        );
      }
    } catch {
      setErrorMsg('Terjadi kesalahan saat mengirim permintaan reset password.');
    } finally {
      setIsSendingReset(false);
    }
  };

  const heading =
    mode === 'login'
      ? isReturning
        ? 'Selamat datang kembali'
        : 'Selamat datang'
      : mode === 'register' ? 'Buat akun baru' : 'Lupa password?';

  const subtitle =
    mode === 'login'
      ? isReturning
        ? 'Masuk untuk melanjutkan pekerjaan Anda.'
        : 'Silakan masuk untuk mulai menggunakan sistem.'
      : mode === 'register'
        ? 'Lengkapi data di bawah ini.'
        : 'Reset password melalui email terdaftar';

  const tabClass = (active: boolean) =>
    `min-h-[38px] rounded-lg text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
      active
        ? 'bg-surface text-ink shadow-sm border border-line'
        : 'text-ink-soft hover:text-ink border border-transparent'
    }`;

  const describedBy = errorMsg ? 'auth-error' : undefined;

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row bg-surface-2 text-ink"
      style={{ minHeight: '100dvh' }}
    >
      {/* Panel identitas: hanya laptop dan desktop, dibuat tenang dan ringkas */}
      <aside className="hidden lg:flex lg:w-[42%] xl:w-1/2 lg:max-w-[680px] flex-col justify-between bg-[#1B3A8F] dark:bg-[#0F1F4D] text-white p-10 xl:p-14">
        <div className="flex items-center gap-3">
          <BrandLogo className="w-11 h-11 shrink-0" />
          <span className="font-display text-lg font-bold leading-tight">
            Inventory Material
            <br />
            SD Plant
          </span>
        </div>

        <div>
          <h1 className="font-display text-3xl xl:text-4xl font-bold leading-tight tracking-tight max-w-md">
            Stok gudang terbaca dalam satu layar.
          </h1>
          <ul className="mt-6 space-y-3 text-sm xl:text-base text-blue-50">
            {BENEFITS.map((text) => (
              <li key={text} className="flex items-start gap-3">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="shrink-0 mt-0.5"
                >
                  <path d="M5 12l5 5L20 7" />
                </svg>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-sm text-blue-100">Khusus karyawan SD Plant</p>
      </aside>

      <main className="flex-1 flex flex-col px-4 py-4 sm:px-8 sm:py-6">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandLogo className="w-8 h-8 shrink-0" />
            <span className="font-display text-sm font-bold leading-tight">
              Inventory Material SD Plant
            </span>
          </div>

          <div
            role="group"
            aria-label="Pilihan tema"
            className="inline-flex p-0.5 rounded-xl bg-surface border border-line shrink-0"
          >
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onThemeModeChange(opt.value)}
                aria-pressed={themeMode === opt.value}
                aria-label={opt.label}
                title={opt.label}
                className={`flex items-center justify-center w-9 h-8 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  themeMode === opt.value
                    ? 'bg-surface-2 text-ink'
                    : 'text-ink-soft hover:text-ink'
                }`}
              >
                {opt.icon}
              </button>
            ))}
          </div>
        </div>

        {/* Di HP form berada di atas agar tidak tertutup keyboard; di layar lebih besar dipusatkan */}
        <div className="flex-1 flex flex-col justify-start sm:justify-center py-5 sm:py-8">
          <div className="w-full max-w-[400px] mx-auto">
            <div className="rounded-2xl bg-surface border border-line p-5 sm:p-7 shadow-sm">
              <div className="mb-5">
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">{heading}</h2>
                <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>
              </div>

              {(!supabase || !isSupabaseConfigured) && (
                <Notice tone="warn" role="alert">
                  {CONFIG_ERROR_MESSAGE}
                </Notice>
              )}
              {errorMsg && (
                <Notice tone="error" role="alert" id="auth-error">
                  {errorMsg}
                </Notice>
              )}
              {infoMsg && (
                <Notice tone="ok" role="status">
                  {infoMsg}
                </Notice>
              )}

              {mode === 'login' && (
                <div
                  role="tablist"
                  aria-label="Jenis akun"
                  className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-xl bg-surface-2 border border-line"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={group === 'staff'}
                    onClick={() => switchGroup('staff')}
                    className={tabClass(group === 'staff')}
                  >
                    Admin & Staf
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={group === 'employee'}
                    onClick={() => switchGroup('employee')}
                    className={tabClass(group === 'employee')}
                  >
                    Karyawan
                  </button>
                </div>
              )}

              {mode === 'login' && (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div>
                    <label htmlFor="login-username" className={LABEL_CLASS}>
                      Username / E-mail
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      required
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      readOnly={isSubmitting}
                      aria-describedby={describedBy}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username atau e-mail"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="login-password" className="block text-sm font-medium text-ink">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => goToMode('forgot')}
                        className={TEXT_BTN_CLASS}
                      >
                        Lupa password?
                      </button>
                    </div>
                    <PasswordInput
                      id="login-password"
                      autoComplete="current-password"
                      value={password}
                      onChange={setPassword}
                      placeholder="Masukkan password"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || !supabase || !isSupabaseConfigured}
                    aria-busy={isSubmitting}
                    className={`${PRIMARY_BTN_CLASS} !mt-5`}
                  >
                    {isSubmitting && <Spinner />}
                    {isSubmitting ? 'Memproses...' : 'Masuk'}
                  </button>

                  <p className="text-center text-sm text-ink-soft">
                    Belum punya akun?{' '}
                    <button type="button" onClick={() => goToMode('register')} className={TEXT_BTN_CLASS}>
                      Daftar
                    </button>
                  </p>
                </form>
              )}

              {mode === 'register' && (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div>
                    <label htmlFor="reg-fullname" className={LABEL_CLASS}>
                      Nama Lengkap
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      required
                      autoComplete="name"
                      enterKeyHint="next"
                      readOnly={isRegistering}
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Nama lengkap Anda"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-username" className={LABEL_CLASS}>
                      Username
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      minLength={3}
                      maxLength={30}
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      readOnly={isRegistering}
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="contoh: budi.santoso"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-email" className={LABEL_CLASS}>
                      Email
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      inputMode="email"
                      enterKeyHint="next"
                      readOnly={isRegistering}
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nama@gmail.com"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-password" className={LABEL_CLASS}>
                      Password <span className="font-normal text-ink-soft">(minimal 6 karakter)</span>
                    </label>
                    <PasswordInput
                      id="reg-password"
                      minLength={6}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={setRegPassword}
                      placeholder="Masukkan password"
                    />
                  </div>

                  <div>
                    <label htmlFor="reg-confirm" className={LABEL_CLASS}>
                      Konfirmasi Password
                    </label>
                    <PasswordInput
                      id="reg-confirm"
                      minLength={6}
                      autoComplete="new-password"
                      value={regConfirm}
                      onChange={setRegConfirm}
                      placeholder="Masukkan ulang password"
                    />
                  </div>

                  <p className="text-xs text-ink-soft">
                    Akun baru berlevel Member (hanya lihat). Admin dapat menaikkan level akun Anda.
                  </p>

                  <button
                    type="submit"
                    disabled={isRegistering || !supabase || !isSupabaseConfigured}
                    aria-busy={isRegistering}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {isRegistering && <Spinner />}
                    {isRegistering ? 'Mendaftarkan...' : 'Daftar'}
                  </button>

                  <button type="button" onClick={() => goToMode('login')} className={BACK_BTN_CLASS}>
                    ← Sudah punya akun? Masuk
                  </button>
                </form>
              )}

              {mode === 'forgot' && (
                <form onSubmit={handleForgotPassword} className="space-y-3.5">
                  <div>
                    <label htmlFor="reset-email" className={LABEL_CLASS}>
                      Email Terdaftar
                    </label>
                    <input
                      id="reset-email"
                      type="email"
                      required
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      inputMode="email"
                      enterKeyHint="send"
                      readOnly={isSendingReset}
                      aria-describedby={describedBy}
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className={INPUT_CLASS}
                    />
                    <p className="mt-1.5 text-xs text-ink-soft">
                      Kami akan mengirim tautan untuk membuat password baru ke email ini.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isSendingReset || !supabase || !isSupabaseConfigured}
                    aria-busy={isSendingReset}
                    className={PRIMARY_BTN_CLASS}
                  >
                    {isSendingReset && <Spinner />}
                    {isSendingReset ? 'Mengirim...' : 'Kirim Tautan Reset'}
                  </button>

                  <button type="button" onClick={() => goToMode('login')} className={BACK_BTN_CLASS}>
                    ← Kembali ke halaman masuk
                  </button>
                </form>
              )}
            </div>

            <p className="lg:hidden mt-4 text-center text-xs text-ink-soft">Khusus karyawan SD Plant</p>
          </div>
        </div>
      </main>

      {popup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-popup-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 text-center shadow-lg">
            <h2 id="login-popup-title" className="font-display text-base font-bold mb-1.5">
              Perhatian
            </h2>
            <p className="text-sm text-ink-soft mb-5">{popup.message}</p>
            <button
              type="button"
              autoFocus
              onClick={() => {
                const target = popup.target;
                setPopup(null);
                setMode('login');
                switchGroup(target);
              }}
              className={PRIMARY_BTN_CLASS}
            >
              {popup.buttonLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
