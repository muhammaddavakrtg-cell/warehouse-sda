import { useEffect } from 'react';
import { ArrowDownLeft, ArrowUpRight, X } from 'lucide-react';
import type { TransactionType } from '../types/warehouse';

interface TransactionTypeChooserProps {
  isOpen: boolean;
  onClose: () => void;
  onChoose: (type: TransactionType) => void;
}

const OPTIONS: {
  type: TransactionType;
  title: string;
  desc: string;
  icon: typeof ArrowDownLeft;
  tile: string;
}[] = [
  {
    type: 'MASUK',
    title: 'Material Masuk',
    desc: 'Catat material atau tambahan stok yang masuk ke gudang.',
    icon: ArrowDownLeft,
    tile: 'bg-ok-soft text-ok',
  },
  {
    type: 'KELUAR',
    title: 'Material Keluar',
    desc: 'Catat pengambilan material dari gudang.',
    icon: ArrowUpRight,
    tile: 'bg-crit-soft text-crit',
  },
];

export function TransactionTypeChooser({ isOpen, onClose, onChoose }: TransactionTypeChooserProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-chooser-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl bg-surface border border-line shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-2">
          <div>
            <h2 id="tx-chooser-title" className="font-display text-lg font-bold text-ink">
              Catat Transaksi
            </h2>
            <p className="mt-0.5 text-[13px] text-ink-soft">Pilih jenis transaksi yang akan dicatat.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-ink-soft hover:bg-surface-2 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 pb-5 pt-1 grid gap-2.5">
          {OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={opt.type}
                type="button"
                onClick={() => onChoose(opt.type)}
                className="w-full flex items-center gap-3 p-3 rounded-xl border border-line bg-surface text-left hover:border-brand hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${opt.tile}`}>
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-ink">{opt.title}</span>
                  <span className="block mt-0.5 text-[13px] leading-snug text-ink-soft">{opt.desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}