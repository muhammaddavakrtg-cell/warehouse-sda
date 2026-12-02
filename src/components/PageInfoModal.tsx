import { useEffect } from 'react';
import { ArrowDownLeft, ArrowUpRight, Info, PackageX, X } from 'lucide-react';

export type MaterialPageInfoVariant = 'MASUK' | 'KELUAR' | 'HABIS';

interface PageInfoModalProps {
  variant: MaterialPageInfoVariant | null;
  onClose: () => void;
  onGoToMaster?: () => void;
}

const INFO_CONTENT: Record<
  MaterialPageInfoVariant,
  {
    title: string;
    badge: string;
    description: string;
    accentBg: string;
    accentText: string;
    borderAccent: string;
    Icon: typeof ArrowDownLeft;
  }
> = {
  MASUK: {
    title: 'Informasi Halaman Material Masuk',
    badge: 'Riwayat Transaksi Masuk',
    description:
      'Halaman ini khusus digunakan untuk melihat riwayat transaksi material masuk ke gudang.',
    accentBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    borderAccent: 'border-emerald-200/80 dark:border-emerald-800/60',
    Icon: ArrowDownLeft,
  },
  KELUAR: {
    title: 'Informasi Halaman Material Keluar',
    badge: 'Riwayat Transaksi Keluar',
    description:
      'Halaman ini khusus digunakan untuk melihat riwayat transaksi material keluar dari gudang.',
    accentBg: 'bg-orange-50 dark:bg-orange-950/50',
    accentText: 'text-orange-700 dark:text-orange-400',
    borderAccent: 'border-orange-200/80 dark:border-orange-800/60',
    Icon: ArrowUpRight,
  },
  HABIS: {
    title: 'Informasi Halaman Material Habis',
    badge: 'Riwayat & Daftar Stok Habis',
    description:
      'Halaman ini khusus digunakan untuk melihat riwayat dan daftar material yang stoknya telah habis (0).',
    accentBg: 'bg-red-50 dark:bg-red-950/50',
    accentText: 'text-red-700 dark:text-red-400',
    borderAccent: 'border-red-200/80 dark:border-red-800/60',
    Icon: PackageX,
  },
};

export function PageInfoModal({ variant, onClose, onGoToMaster }: PageInfoModalProps) {
  useEffect(() => {
    if (!variant) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        onGoToMaster?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [variant, onClose, onGoToMaster]);

  if (!variant) return null;

  const cfg = INFO_CONTENT[variant];
  const { Icon } = cfg;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="page-info-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl border ${cfg.borderAccent} ${cfg.accentBg} ${cfg.accentText} flex items-center justify-center shrink-0`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <span
                className={`inline-block text-[11px] font-semibold uppercase tracking-wider ${cfg.accentText}`}
              >
                {cfg.badge}
              </span>
              <h2
                id="page-info-modal-title"
                className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug"
              >
                {cfg.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToMaster?.();
            }}
            aria-label="Tutup dan kembali ke Master Material"
            title="Tutup dan kembali ke Master Material"
            className="w-8 h-8 -mr-1 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 pb-5 space-y-3">
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {cfg.description}
          </p>

          <div className="flex items-start gap-2.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/60 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-300">
            <Info
              className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Untuk melihat stok dan data material aktual saat ini, silakan buka menu{' '}
              <strong className="font-semibold text-slate-900 dark:text-white">
                Master Material
              </strong>
              .
            </p>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-end gap-2">
          {onGoToMaster && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToMaster();
              }}
              className="h-10 px-4 rounded-lg text-sm font-semibold border-2 border-[#1D4ED8] text-[#1D4ED8] bg-white hover:bg-blue-50 dark:border-[#60A5FA] dark:text-[#60A5FA] dark:bg-slate-900 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Ke Master Material
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-lg text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 shadow-sm transition cursor-pointer"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}