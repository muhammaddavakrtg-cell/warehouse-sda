import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Moon, Plus, Sun, Sunrise, Sunset, X } from 'lucide-react';
import type { Material, StockLog, StockStatus, UserProfile } from '../types/warehouse';
import { getStockStatus, isToday } from '../utils/warehouse';

type ToastFn = (variant: 'success' | 'error' | 'info', title: string, description?: string) => void;

const ROLE_COPY: Record<string, string> = {
  admin: 'Akses penuh: kelola stok, pengguna, dan audit.',
  staff: 'Catat material masuk dan keluar, serta pantau stok gudang.',
  member: 'Lihat dan cari stok material yang tersedia di gudang.',
};

function getFirstName(profile: UserProfile): string {
  const full = (profile.fullName || profile.username || '').trim();
  return full.split(/\s+/)[0] || 'Pengguna';
}

function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return { text: 'Selamat pagi', Icon: Sunrise };
  if (hour >= 11 && hour < 15) return { text: 'Selamat siang', Icon: Sun };
  if (hour >= 15 && hour < 18) return { text: 'Selamat sore', Icon: Sunset };
  return { text: 'Selamat malam', Icon: Moon };
}

function countStock(materials: Material[]) {
  let low = 0;
  let out = 0;
  for (const m of materials) {
    const status = getStockStatus(m.currentStock, m.minStock);
    if (status === 'MENIPIS') low += 1;
    else if (status === 'HABIS') out += 1;
  }
  return { low, out };
}

function readFlag(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    window.sessionStorage.setItem(key, '1');
  } catch {
    // abaikan
  }
}

/**
 * Toast sambutan, tampil sekali setiap kali login (per sesi), setelah data stok selesai dimuat.
 * Kuncinya memakai waktu login terakhir, jadi login baru akan menampilkan lagi.
 */
export function useWelcomeToast({
  sessionKey,
  profile,
  isLoading,
  materials,
  isStaffLevel,
  pushToast,
}: {
  sessionKey: string;
  profile: UserProfile | null;
  isLoading: boolean;
  materials: Material[];
  isStaffLevel: boolean;
  pushToast: ToastFn;
}) {
  const firedRef = useRef('');

  useEffect(() => {
    if (!sessionKey || !profile || isLoading) return;

    const storageKey = `gudang-welcome-toast:${sessionKey}`;
    if (firedRef.current === storageKey) return;
    firedRef.current = storageKey;
    if (readFlag(storageKey)) return;
    writeFlag(storageKey);

    const name = getFirstName(profile);
    const { text } = getGreeting();

    if (!isStaffLevel) {
      pushToast('success', `${text}, ${name}`, 'Anda dapat melihat dan mencari stok material.');
      return;
    }

    const { low, out } = countStock(materials);
    if (low === 0 && out === 0) {
      pushToast('success', `${text}, ${name}`, 'Semua stok material dalam kondisi aman.');
      return;
    }
    const parts: string[] = [];
    if (out > 0) parts.push(`${out} material habis`);
    if (low > 0) parts.push(`${low} menipis`);
    pushToast('info', `${text}, ${name}`, `Perlu perhatian: ${parts.join(', ')}.`);
  }, [sessionKey, profile, isLoading, materials, isStaffLevel, pushToast]);
}

interface WelcomeCardProps {
  sessionKey: string;
  profile: UserProfile;
  materials: Material[];
  logs: StockLog[];
  isStaffLevel: boolean;
  canEdit: boolean;
  roleLabel: string;
  onViewStock: (status: StockStatus | 'ALL') => void;
  onNavigate: (tab: 'logbook' | 'users') => void;
  onChooseTransaction: () => void;
}

const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 min-h-[38px] px-4 rounded-xl text-xs font-bold bg-[#1D4ED8] text-white hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 transition-colors cursor-pointer whitespace-nowrap';
const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 min-h-[38px] px-4 rounded-xl text-xs font-bold border border-[#CBD5E1] dark:border-[#374151] text-[#0F172A] dark:text-[#F9FAFB] hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors cursor-pointer whitespace-nowrap';

export function WelcomeCard({
  sessionKey,
  profile,
  materials,
  logs,
  isStaffLevel,
  canEdit,
  roleLabel,
  onViewStock,
  onNavigate,
  onChooseTransaction,
}: WelcomeCardProps) {
  const cardKey = `gudang-welcome-card:${sessionKey}`;
  const [dismissed, setDismissed] = useState(() => readFlag(cardKey));

  if (dismissed) return null;

  const { text, Icon } = getGreeting();
  const name = getFirstName(profile);
  const { low, out } = countStock(materials);
  const todayCount = logs.filter((l) => isToday(l.createdAt)).length;
  const allSafe = low === 0 && out === 0;
  const isAdmin = profile.role === 'admin';

  const description = isStaffLevel && !canEdit
    ? 'Akun Anda dalam mode hanya lihat dan belum dapat mencatat transaksi.'
    : ROLE_COPY[profile.role] ?? ROLE_COPY.member;

  const dateLabel = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleDismiss = () => {
    writeFlag(cardKey);
    setDismissed(true);
  };

  const tiles: { key: string; label: string; value: number; tone: string; onClick?: () => void }[] = [
    {
      key: 'low',
      label: 'Menipis',
      value: low,
      tone: 'text-amber-600 dark:text-amber-400',
      onClick: low > 0 ? () => onViewStock('MENIPIS') : undefined,
    },
    {
      key: 'out',
      label: 'Habis',
      value: out,
      tone: 'text-red-600 dark:text-red-400',
      onClick: out > 0 ? () => onViewStock('HABIS') : undefined,
    },
  ];
  if (isStaffLevel) {
    tiles.push({
      key: 'today',
      label: 'Transaksi Hari Ini',
      value: todayCount,
      tone: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    });
  }

  return (
    <section
      aria-label="Sambutan"
      className="relative mb-6 rounded-2xl bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-[#374151] p-5 sm:p-6"
    >
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Tutup sambutan"
        title="Tutup"
        className="absolute top-3 right-3 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>

      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between pr-6">
        <div className="flex items-start gap-4 min-w-0">
          <span className="w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/50 dark:text-[#60A5FA]">
            <Icon className="w-6 h-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">{dateLabel}</p>
            <h2 className="mt-0.5 font-display text-xl font-bold leading-tight text-[#0F172A] dark:text-[#F9FAFB] break-words">
              {text}, {name}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-gray-800 dark:text-gray-200">
                {roleLabel}
              </span>
              <span className="text-xs text-[#334155] dark:text-[#D1D5DB]">{description}</span>
            </div>
            <p
              className={`mt-2 text-xs font-semibold ${
                allSafe ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {allSafe ? 'Semua stok material dalam kondisi aman.' : 'Ada material yang perlu perhatian.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:items-end">
          <div className={`grid gap-2 ${tiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {tiles.map((t) => {
              const body = (
                <>
                  <span className={`block text-lg font-extrabold font-display leading-tight tabular-nums ${t.tone}`}>
                    {t.value}
                  </span>
                  <span className="block mt-0.5 text-[11px] leading-tight text-[#475569] dark:text-[#9CA3AF]">
                    {t.label}
                  </span>
                </>
              );
              const cls =
                'min-w-[84px] rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-slate-50 dark:bg-gray-800/40 px-3 py-2 text-center';
              return t.onClick ? (
                <button
                  key={t.key}
                  type="button"
                  onClick={t.onClick}
                  className={`${cls} hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors cursor-pointer`}
                >
                  {body}
                </button>
              ) : (
                <div key={t.key} className={cls}>
                  {body}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2 lg:justify-end">
            {isStaffLevel && canEdit && (
              <button type="button" onClick={onChooseTransaction} className={BTN_PRIMARY}>
                <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Catat Transaksi
              </button>
            )}
            {isStaffLevel && (
              <button type="button" onClick={() => onNavigate('logbook')} className={BTN_SECONDARY}>
                Logbook Audit
              </button>
            )}
            {isAdmin && (
              <button type="button" onClick={() => onNavigate('users')} className={BTN_SECONDARY}>
                Kelola User
              </button>
            )}
            {!isStaffLevel && (low > 0 || out > 0) && (
              <button
                type="button"
                onClick={() => onViewStock(low > 0 ? 'MENIPIS' : 'HABIS')}
                className={BTN_SECONDARY}
              >
                Lihat Stok Perlu Perhatian
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
