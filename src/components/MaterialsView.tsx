import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Boxes,
  Check,
  Copy,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Material, StockStatus, TransactionType } from '../types/warehouse';
import { exportMaterialsToExcel, exportMaterialsToPdf } from '../utils/exportMaterials';
import { formatNumber, getStockStatus, sortMaterialsByUrgency } from '../utils/warehouse';
import { StockStatusBadge } from './StatusBadge';
import { BrandLogo } from './BrandLogo';

interface MaterialsViewProps {
  materials: Material[];
  statusFilter: StockStatus | 'ALL';
  onStatusFilterChange: (status: StockStatus | 'ALL') => void;
  onAddMaterial: () => void;
  onEditMaterial: (material: Material) => void;
  onQuickTransaction: (type: TransactionType, materialId: string) => void;
  canEdit?: boolean;
  canExport?: boolean;
  readOnly?: boolean;
  onDeleteMaterial?: (material: Material) => void;
}

const STATUS_TABS: { id: StockStatus | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'AMAN', label: 'Aman' },
  { id: 'MENIPIS', label: 'Menipis' },
  { id: 'HABIS', label: 'Habis' },
];

interface DescriptionCellProps {
  text: string;
  onReadMore: () => void;
}

// Deskripsi dibatasi 2 baris. Tombol "baca selengkapnya" hanya muncul
// kalau teks memang terpotong, dan dihitung ulang saat lebar layar berubah
// (desktop, tablet, HP).
function DescriptionCell({ text, onReadMore }: DescriptionCellProps) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [isClamped, setIsClamped] = useState(false);

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;

    const measure = () => setIsClamped(el.scrollHeight > el.clientHeight + 1);
    measure();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div>
      <p
        ref={textRef}
        className="text-xs text-ink-soft leading-relaxed line-clamp-2 break-words"
      >
        {text}
      </p>
      {isClamped && (
        <button
          type="button"
          onClick={onReadMore}
          className="mt-0.5 text-xs font-semibold text-brand hover:underline cursor-pointer"
        >
          baca selengkapnya
        </button>
      )}
    </div>
  );
}

export function MaterialsView({
  materials,
  statusFilter,
  onStatusFilterChange,
  onAddMaterial,
  onEditMaterial,
  canExport = false,
  readOnly = false,
  onDeleteMaterial,
}: MaterialsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [selectedMaterial]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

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

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = materials.filter((item) => {
      const status = getStockStatus(item.currentStock, item.minStock);
      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (q) {
        const match =
          item.qcode.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          (item.description || '').toLowerCase().includes(q) ||
          item.unit.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
    return sortMaterialsByUrgency(list);
  }, [materials, statusFilter, searchQuery]);

  const handleExport = async (kind: 'pdf' | 'excel') => {
    if (filteredMaterials.length === 0 || exporting) return;
    setExporting(kind);
    try {
      if (kind === 'pdf') {
        await exportMaterialsToPdf(filteredMaterials);
      } else {
        await exportMaterialsToExcel(filteredMaterials);
      }
    } catch (err) {
      console.error(err);
      window.alert('Gagal membuat file unduhan. Silakan coba lagi.');
    } finally {
      setExporting(null);
    }
  };

  const renderDescriptionPreview = (item: Material) => {
    const desc = (item.description || '').trim();
    if (!desc) {
      return <span className="text-ink-soft">-</span>;
    }
    return <DescriptionCell text={desc} onReadMore={() => setSelectedMaterial(item)} />;
  };

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-surface border border-line space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-ink-soft absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Qcode, nama material, deskripsi, atau UoM..."
              aria-label="Cari material"
              className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl border border-line bg-surface-2 text-sm text-ink placeholder:text-ink-soft/70 focus:outline-none focus:ring-2 focus:ring-brand"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-lg text-ink-soft hover:bg-surface-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={onAddMaterial}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold bg-brand text-brand-ink hover:brightness-110 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tambah Material</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter status stok"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-surface-2 border border-line"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onStatusFilterChange(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-brand text-brand-ink'
                      : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs font-medium text-ink-soft tabular-nums">
              Menampilkan{' '}
              <strong className="text-ink">{filteredMaterials.length}</strong>{' '}
              dari {materials.length} material
            </p>
            {canExport && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={filteredMaterials.length === 0 || exporting !== null}
                  onClick={() => handleExport('pdf')}
                  title="Unduh daftar master material yang tampil (PDF)"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border border-line bg-surface hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{exporting === 'pdf' ? 'Membuat PDF...' : 'Unduh PDF'}</span>
                </button>
                <button
                  type="button"
                  disabled={filteredMaterials.length === 0 || exporting !== null}
                  onClick={() => handleExport('excel')}
                  title="Unduh daftar master material yang tampil (Excel)"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold border border-line bg-surface hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{exporting === 'excel' ? 'Membuat Excel...' : 'Unduh Excel'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {filteredMaterials.length === 0 ? (
        <div className="p-10 rounded-2xl bg-surface border border-line text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-surface-2 text-ink-soft flex items-center justify-center">
            <Boxes className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display font-bold text-base">Material Tidak Ditemukan</p>
          <p className="mt-1 text-sm text-ink-soft">
            Coba ubah kata kunci pencarian atau reset filter status stok.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onStatusFilterChange('ALL');
            }}
            className="mt-4 inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold border border-line hover:bg-surface-2 cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 xl:hidden">
            {filteredMaterials.map((item) => {
              const status = getStockStatus(item.currentStock, item.minStock);
              const desc = (item.description || '').trim();
              return (
                <article
                  key={item.id}
                  className="p-4 rounded-2xl bg-surface border border-line flex flex-col gap-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-sm font-bold tracking-wide text-ink">
                        {item.qcode}
                      </p>
                      <h3 className="mt-0.5 font-display font-normal text-base leading-snug break-words">
                        {item.name}
                      </h3>
                    </div>
                    <div className="w-2/5 shrink-0 border-l border-line pl-3">
                      <p className="text-[11px] font-semibold text-ink-soft mb-1">
                        Deskripsi Material
                      </p>
                      {desc ? (
                        <DescriptionCell
                          text={desc}
                          onReadMore={() => setSelectedMaterial(item)}
                        />
                      ) : (
                        <span className="text-xs text-ink-soft">-</span>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-start">
                    <StockStatusBadge status={status} />
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-line rounded-xl bg-surface-2 border border-line py-2.5 text-center">
                    <div className="px-2">
                      <span className="block text-[11px] text-ink-soft">UoM</span>
                      <p className="mt-0.5 text-sm font-mono font-semibold text-center">
                        {item.unit || '-'}
                      </p>
                    </div>
                    <div className="px-2">
                      <span className="block text-[11px] text-ink-soft">Stok Minimum</span>
                      <p className="mt-0.5 text-sm font-mono font-semibold tabular-nums text-ink text-center">
                        {formatNumber(item.minStock)}
                      </p>
                    </div>
                    <div className="px-2">
                      <span className="block text-[11px] text-ink-soft">Stok Saat Ini</span>
                      <p className="mt-0.5 text-lg font-display font-extrabold tabular-nums leading-tight text-center">
                        {formatNumber(item.currentStock)}
                      </p>
                    </div>
                  </div>

                  {!readOnly && (
                    <div className="flex gap-2 mt-auto">
                      <button
                        type="button"
                        onClick={() => onEditMaterial(item)}
                        className="flex-1 inline-flex items-center justify-center gap-2 min-h-[38px] px-3 rounded-lg text-xs font-bold border border-line text-ink hover:bg-surface-2 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Edit Material & Stok</span>
                      </button>
                      {onDeleteMaterial && item.currentStock <= 0 && (
                        <button
                          type="button"
                          onClick={() => onDeleteMaterial(item)}
                          aria-label={`Hapus ${item.name}`}
                          className="inline-flex items-center justify-center gap-2 min-h-[38px] px-3 rounded-lg text-xs font-bold border border-out/40 text-out hover:bg-out-soft cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <div className="hidden xl:block rounded-2xl bg-surface border border-line overflow-hidden">
            <div className="scroll-modern overflow-x-auto">
              <table className="w-full table-fixed border-collapse">
                <colgroup>
                  <col className="w-56" />
                  <col />
                  <col className="w-24" />
                  <col className="w-32" />
                  <col className="w-32" />
                  <col className="w-32" />
                  {!readOnly && <col className="w-32" />}
                </colgroup>
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-ink-soft divide-x divide-line/40">
                    <th className="py-3 px-3 text-center">Qcode &amp; Nama Material</th>
                    <th className="py-3 px-3 text-center">Deskripsi Material</th>
                    <th className="py-3 px-3 text-center">Stok Minimum</th>
                    <th className="py-3 px-3 text-center">Stok Saat Ini</th>
                    <th className="py-3 px-3 text-center">UoM</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    {!readOnly && <th className="py-3 px-3 text-center">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {filteredMaterials.map((item) => {
                    const status = getStockStatus(item.currentStock, item.minStock);
                    return (
                      <tr key={item.id} className="hover:bg-surface-2 transition-colors divide-x divide-line/40">
                        <td className="py-3 px-3 text-left">
                          <p className="font-mono text-sm font-bold text-ink">{item.qcode}</p>
                          <p className="mt-0.5 font-normal text-ink break-words">{item.name}</p>
                        </td>
                        <td className="py-3 px-3 text-left">{renderDescriptionPreview(item)}</td>
                        <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-ink-soft">
                          {item.unit || '-'}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-semibold tabular-nums text-ink">
                          {formatNumber(item.minStock)}
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-bold tabular-nums">
                          {formatNumber(item.currentStock)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex justify-center">
                            <StockStatusBadge status={status} />
                          </div>
                        </td>
                        {!readOnly && (
                          <td className="py-3 px-3">
                            <div className="mx-auto flex w-full max-w-[6.5rem] flex-col gap-1.5">
                              <button
                                type="button"
                                onClick={() => onEditMaterial(item)}
                                title="Edit Material dan Tambah Stok"
                                aria-label={`Edit ${item.name}`}
                                className="inline-flex items-center justify-center gap-1.5 h-8 w-full rounded-lg border border-line text-xs font-bold text-ink-soft hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                              {onDeleteMaterial && item.currentStock <= 0 && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteMaterial(item)}
                                  title="Hapus material yang sudah habis"
                                  aria-label={`Hapus ${item.name}`}
                                  className="inline-flex items-center justify-center gap-1.5 h-8 w-full rounded-lg border border-out/40 text-xs font-bold text-out hover:bg-out-soft transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>Hapus</span>
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {selectedMaterial && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="material-detail-title"
          onClick={() => setSelectedMaterial(null)}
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
                onClick={() => setSelectedMaterial(null)}
                aria-label="Tutup informasi material"
                className="w-10 h-10 flex items-center justify-center rounded-xl text-ink-soft hover:bg-surface-2 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="scroll-modern flex-1 overflow-y-auto px-6 py-5">
              <dl className="rounded-xl border border-line divide-y divide-line overflow-hidden">
                <div className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4 px-4 py-3.5">
                  <dt className="text-sm font-medium text-ink-soft">Qcode</dt>
                  <dd className="font-mono text-base font-bold text-ink">{selectedMaterial.qcode}</dd>
                </div>
                <div className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4 px-4 py-3.5">
                  <dt className="text-sm font-medium text-ink-soft">Nama Material</dt>
                  <dd className="text-base font-normal text-ink">{selectedMaterial.name}</dd>
                </div>
                <div className="grid gap-1 sm:grid-cols-[11rem_1fr] sm:gap-4 px-4 py-3.5">
                  <dt className="text-sm font-medium text-ink-soft">Unit of Measure (UoM)</dt>
                  <dd className="font-mono text-base text-ink">{selectedMaterial.unit || '-'}</dd>
                </div>
              </dl>

              <section>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h4 className="text-sm font-semibold text-ink">Deskripsi Lengkap</h4>
                  {selectedMaterial.description?.trim() && (
                    <button
                      type="button"
                      onClick={() => handleCopyDescription(selectedMaterial.description!.trim())}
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
                  {selectedMaterial.description?.trim() || 'Tidak ada deskripsi material.'}
                </div>
              </section>

              <section
                aria-label="Stok material"
                className="rounded-xl border border-line overflow-hidden grid grid-cols-2 sm:grid-cols-3 gap-px bg-line"
              >
                <div className="bg-surface-2 p-4">
                  <p className="text-sm text-ink-soft">Stok Saat Ini</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-ink leading-none">
                    {formatNumber(selectedMaterial.currentStock)}
                    <span className="ml-1.5 text-base font-semibold text-ink-soft">
                      {selectedMaterial.unit}
                    </span>
                  </p>
                </div>
                <div className="bg-surface-2 p-4">
                  <p className="text-sm text-ink-soft">Batas Minimum</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-ink leading-none">
                    {formatNumber(selectedMaterial.minStock)}
                    <span className="ml-1.5 text-base font-semibold text-ink-soft">
                      {selectedMaterial.unit}
                    </span>
                  </p>
                </div>
                <div className="bg-surface-2 p-4 col-span-2 sm:col-span-1">
                  <p className="text-sm text-ink-soft">Status</p>
                  <div className="mt-1.5 min-h-[1.875rem] flex items-center">
                    <StockStatusBadge
                      status={getStockStatus(selectedMaterial.currentStock, selectedMaterial.minStock)}
                    />
                  </div>
                </div>
              </section>
            </div>

            <div className="shrink-0 px-6 py-4 border-t border-line bg-surface-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedMaterial(null)}
                className="min-h-[44px] px-7 rounded-xl text-base font-bold bg-brand text-brand-ink hover:brightness-110 transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}