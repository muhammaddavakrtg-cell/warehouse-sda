import { useEffect, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { Material, StockLog, StockStatus, UserProfile } from '../types/warehouse';
import { getStockStatus } from '../utils/warehouse';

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
  if (hour >= 4 && hour < 11) return { text: 'Selamat pagi' };
  if (hour >= 11 && hour < 15) return { text: 'Selamat siang' };
  if (hour >= 15 && hour < 18) return { text: 'Selamat sore' };
  return { text: 'Selamat malam' };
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

/**
 * Sambutan ringkas di atas halaman awal. Statistik dan menu sudah ada di KPI dashboard,
 * header, dan sidebar, jadi di sini hanya sapaan, peran, dan ringkasan kondisi stok.
 */
export function WelcomeCard({
  sessionKey,
  profile,
  materials,
  isStaffLevel,
  canEdit,
  roleLabel,
  onViewStock,
}: WelcomeCardProps) {
  const cardKey = `gudang-welcome-card:${sessionKey}`;
  const [dismissed, setDismissed] = useState(() => readFlag(cardKey));

  if (dismissed) return null;

  const { text } = getGreeting();
  const name = getFirstName(profile);
  const { low, out } = countStock(materials);
  const attention = low + out;

  const description =
    isStaffLevel && !canEdit
      ? 'Mode hanya lihat, belum dapat mencatat transaksi.'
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

  return (
    <section aria-label="Sambutan" className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs text-ink-soft">{dateLabel}</p>
        <h2 className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-display text-lg font-semibold leading-snug text-ink">
          <span className="break-words">
            {text}, {name}
          </span>
          <span className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-surface-2 text-ink-soft">
            {roleLabel}
          </span>
        </h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-soft">
          <span>{description}</span>
          <span aria-hidden="true">·</span>
          {attention === 0 ? (
            <span className="font-medium text-ok">Semua stok aman</span>
          ) : (
            <button
              type="button"
              onClick={() => onViewStock(out > 0 && low === 0 ? 'HABIS' : 'MENIPIS')}
              className="inline-flex items-center gap-1 font-medium text-warn hover:underline cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {attention} material perlu perhatian
              <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
            </button>
          )}
        </p>

      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Tutup sambutan"
        title="Tutup"
        className="w-8 h-8 -mr-1 shrink-0 rounded-lg flex items-center justify-center text-ink-soft hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </section>
  );
}
