import { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { Material } from '../types/warehouse';
import { formatNumber, getStockStatus } from '../utils/warehouse';
import { StockStatusBadge } from './StatusBadge';
import { BrandLogo } from './BrandLogo';

interface MaterialInfoModalProps {
  material: Material | null;
  onClose: () => void;
}

// Pop up "Informasi Material" yang dipakai bersama di Master Material
// dan di halaman Material Masuk / Keluar.
export function MaterialInfoModal({ material, onClose }: MaterialInfoModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [material]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (!material) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [material, onClose]);

  const handleCopyDescription = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback untuk browser/koneksi non-HTTPS
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopied(true);
    } catch (err) {
      console.error(err);
      window.alert('Gagal menyalin deskripsi.');
    }
  };

  if (!material) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="material-detail-title"
      onClick={() => onClose()}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl bg-surface border border-line shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 flex items-center justify-between gap-4 px-6 py-4 border-b border-line">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo className="w-18 h-18" src="/info.png" />
            <h3 id="material-detail-title" className="font-display text-xl font-bold text-ink">
              Informasi Material
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="Tutup informasi material"
            className="w-10 h-10 flex items-center justify-center rounded-xl text-ink-soft hover:bg-surface-2 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="scroll-modern flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <dl className="rounded-xl border border-line divide-y divide-line overflow-hidden">
            <div className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4 px-4 py-3.5">
              <dt className="text-sm font-medium text-ink-soft">Qcode</dt>
              <dd className="font-mono text-base font-bold text-ink">{material.qcode}</dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4 px-4 py-3.5">
              <dt className="text-sm font-medium text-ink-soft">Nama Material</dt>
              <dd className="text-base font-normal text-ink">{material.name}</dd>
            </div>
            <div className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4 px-4 py-3.5">
              <dt className="text-sm font-medium text-ink-soft">Unit of Measure (UoM)</dt>
              <dd className="font-mono text-base text-ink">{material.unit || '-'}</dd>
            </div>
          </dl>

          <section>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold text-ink">Deskripsi Lengkap</h4>
              {material.description?.trim() && (
                <button
                  type="button"
                  onClick={() => handleCopyDescription(material.description!.trim())}
                  aria-label="Salin deskripsi"
                  title="Salin deskripsi"
                  className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 rounded-lg border border-line text-xs font-semibold text-ink-soft hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 shrink-0 text-brand" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span aria-live="polite">{copied ? 'Tersalin' : 'Salin'}</span>
                </button>
              )}
            </div>
            <div className="p-4 rounded-xl bg-surface-2 border border-line text-base text-ink whitespace-pre-line leading-relaxed break-words">
              {material.description?.trim() || 'Tidak ada deskripsi material.'}
            </div>
          </section>

          <section
            aria-label="Stok material"
            className="rounded-xl border border-line overflow-hidden grid grid-cols-2 sm:grid-cols-3 gap-px bg-line"
          >
            <div className="bg-surface-2 p-4">
              <p className="text-sm text-ink-soft">Stok Saat Ini</p>
              <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-ink leading-none">
                {formatNumber(material.currentStock)}
                <span className="ml-1.5 text-base font-semibold text-ink-soft">
                  {material.unit}
                </span>
              </p>
            </div>
            <div className="bg-surface-2 p-4">
              <p className="text-sm text-ink-soft">Batas Minimum</p>
              <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-ink leading-none">
                {formatNumber(material.minStock)}
                <span className="ml-1.5 text-base font-semibold text-ink-soft">
                  {material.unit}
                </span>
              </p>
            </div>
            <div className="bg-surface-2 p-4 col-span-2 sm:col-span-1">
              <p className="text-sm text-ink-soft">Status</p>
              <div className="mt-1.5 min-h-[1.875rem] flex items-center">
                <StockStatusBadge
                  status={getStockStatus(material.currentStock, material.minStock)}
                />
              </div>
            </div>
          </section>
        </div>

        <div className="shrink-0 px-6 py-4 border-t border-line bg-surface-2 flex justify-end">
          <button
            type="button"
            onClick={() => onClose()}
            className="min-h-[44px] px-7 rounded-xl text-base font-bold bg-brand text-brand-ink hover:brightness-110 transition cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
