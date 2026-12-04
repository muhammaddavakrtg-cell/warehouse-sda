import { useEffect, useMemo, useState } from 'react';
import { Edit3, PackageX, Search, Trash2, X } from 'lucide-react';
import type { Material } from '../types/warehouse';

interface DepletedMaterialsViewProps {
  materials: Material[];
  isLoading?: boolean;
  /** Menghapus semua material habis (dicatat ke Riwayat Material Habis). Kosongkan untuk menyembunyikan tombol. */
  onDeleteDepleted?: (items: Material[]) => Promise<void>;
  /** Edit / restock satu material. Kosongkan untuk menyembunyikan tombol. */
  onEditMaterial?: (material: Material) => void;
  /** Hapus satu material. Kosongkan untuk menyembunyikan tombol. */
  onDeleteMaterial?: (material: Material) => void;
}

function formatDate(value: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
}

export function DepletedMaterialsView({
  materials,
  isLoading = false,
  onDeleteDepleted,
  onEditMaterial,
  onDeleteMaterial,
}: DepletedMaterialsViewProps) {
  const [query, setQuery] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);

  const depleted = useMemo(
    () => materials.filter((m) => Number(m.currentStock) <= 0),
    [materials]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return depleted;
    return depleted.filter((m) =>
      [m.qcode, m.name, m.unit, m.description]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }, [depleted, query]);

  useEffect(() => {
    if (!confirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) setConfirmOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmOpen, busy]);

  const openConfirm = () => {
    setConfirmText('');
    setConfirmOpen(true);
  };

  const runDelete = async () => {
    if (!onDeleteDepleted || busy) return;
    setBusy(true);
    try {
      await onDeleteDepleted(depleted);
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const canConfirm = confirmText.trim().toUpperCase() === 'HAPUS';
  const hasActions = Boolean(onEditMaterial || onDeleteMaterial);

  const renderActions = (m: Material) => (
    <div className="flex gap-1.5 md:flex-col md:mx-auto md:max-w-[6.5rem]">
      {onEditMaterial && (
        <button
          type="button"
          onClick={() => onEditMaterial(m)}
          title="Edit Material dan Tambah Stok"
          aria-label={`Edit ${m.name}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[32px] w-full rounded-lg border border-line text-xs font-bold text-ink-soft hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer"
        >
          <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Edit</span>
        </button>
      )}
      {onDeleteMaterial && (
        <button
          type="button"
          onClick={() => onDeleteMaterial(m)}
          title="Hapus material yang sudah habis"
          aria-label={`Hapus ${m.name}`}
          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[32px] w-full rounded-lg border border-out/40 text-xs font-bold text-out hover:bg-out-soft transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Hapus</span>
        </button>
      )}
    </div>
  );

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Material Habis</h2>
          <p className="text-sm text-ink-soft">
            Material yang stoknya sudah 0 dan perlu diisi ulang.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-out-soft text-out whitespace-nowrap">
            {depleted.length} material habis
          </span>
          {onDeleteDepleted && (
            <button
              type="button"
              onClick={openConfirm}
              disabled={depleted.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-semibold border border-out/50 text-out hover:bg-out-soft transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Hapus Riwayat
            </button>
          )}
        </div>
      </div>

      <div className="relative">
        <Search
          className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-soft"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari Qcode, nama material, atau UoM"
          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl text-sm border border-line bg-surface text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-600"
        />
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-ink-soft">
          Memuat data material...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center space-y-2">
          <PackageX className="w-8 h-8 mx-auto text-ink-soft" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink">
            {depleted.length === 0
              ? 'Tidak ada material yang habis'
              : 'Tidak ada material yang cocok dengan pencarian'}
          </p>
          <p className="text-xs text-ink-soft">
            {depleted.length === 0
              ? 'Semua material saat ini masih memiliki stok.'
              : 'Coba kata kunci lain.'}
          </p>
        </div>
      ) : (
        <>
          {/* Tampilan tabel untuk layar lebar */}
          <div className="hidden md:block rounded-2xl bg-surface border border-line overflow-hidden">
            <div className="scroll-modern overflow-x-auto">
              <table className="w-full min-w-[880px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-56" />
                  <col />
                  <col className="w-24" />
                  <col className="w-36" />
                  <col className="w-36" />
                  {hasActions && <col className="w-32" />}
                </colgroup>
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-ink-soft divide-x divide-line/40">
                    <th className="py-3 px-3 text-center">QCODE &amp; Nama Material</th>
                    <th className="py-3 px-3 text-center">Deskripsi Material</th>
                    <th className="py-3 px-3 text-center">UoM</th>
                    <th className="py-3 px-3 text-center">Stok Minimum</th>
                    <th className="py-3 px-3 text-center">Diperbarui</th>
                    {hasActions && <th className="py-3 px-3 text-center">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {filtered.map((m) => (
                    <tr key={m.id} className="align-middle hover:bg-surface-2 transition-colors divide-x divide-line/40">
                      <td className="py-3 px-3 text-left">
                        <p className="font-mono text-sm font-bold text-ink">{m.qcode}</p>
                        <p className="mt-0.5 font-normal text-ink break-words">{m.name}</p>
                      </td>
                      <td className="py-3 px-3 text-left">
                        {m.description ? (
                          <p className="text-xs leading-relaxed text-ink-soft line-clamp-2 break-words">
                            {m.description}
                          </p>
                        ) : (
                          <span className="text-xs text-ink-soft">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-ink-soft">
                        {m.unit || '-'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono font-semibold tabular-nums text-ink">
                        {m.minStock}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap text-xs text-ink-soft">
                        {formatDate(m.updatedAt)}
                      </td>
                      {hasActions && <td className="py-3 px-3">{renderActions(m)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tampilan kartu untuk HP */}
          <div className="md:hidden space-y-3">
            {filtered.map((m) => (
              <div
                key={m.id}
                className="p-4 rounded-2xl bg-surface border border-line space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-ink-soft">
                      {m.qcode}
                    </p>
                    <p className="font-semibold text-ink">{m.name}</p>
                  </div>
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-out-soft text-out">
                    Habis
                  </span>
                </div>
                {m.description && (
                  <p className="text-xs text-ink-soft">{m.description}</p>
                )}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <dt className="text-ink-soft">UoM</dt>
                  <dd className="text-ink text-right">
                    {m.unit || '-'}
                  </dd>
                  <dt className="text-ink-soft">Stok minimum</dt>
                  <dd className="text-ink text-right tabular-nums">
                    {m.minStock} {m.unit}
                  </dd>
                  <dt className="text-ink-soft">Diperbarui</dt>
                  <dd className="text-ink text-right">
                    {formatDate(m.updatedAt)}
                  </dd>
                </dl>
                {hasActions && renderActions(m)}
              </div>
            ))}
          </div>
        </>
      )}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="depleted-delete-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) setConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-surface border border-line shadow-2xl overflow-hidden">
            <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
              <div>
                <h3 id="depleted-delete-title" className="font-display text-lg font-bold text-ink">
                  Hapus riwayat material habis?
                </h3>
                <p className="mt-0.5 text-[13px] text-ink-soft">Tindakan ini tidak dapat dibatalkan.</p>
              </div>
              <button
                type="button"
                onClick={() => !busy && setConfirmOpen(false)}
                aria-label="Tutup"
                className="w-9 h-9 flex items-center justify-center rounded-lg text-ink-soft hover:bg-surface-2 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="px-5 pb-4 space-y-3">
              <div className="rounded-lg bg-out-soft text-out px-3.5 py-2.5 text-sm font-medium">
                {depleted.length} material habis akan dihapus dari daftar dan dicatat di Riwayat
                Material Habis pada Logbook.
              </div>
              <div>
                <label htmlFor="depleted-confirm" className="block text-sm font-semibold text-ink mb-1.5">
                  Ketik <span className="font-mono font-bold">HAPUS</span> untuk melanjutkan
                </label>
                <input
                  id="depleted-confirm"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  autoComplete="off"
                  placeholder="HAPUS"
                  className="w-full h-10 px-3.5 rounded-lg text-sm border border-line bg-surface text-ink placeholder:text-ink-soft/60 focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-line bg-surface-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={busy}
                className="h-10 px-4 rounded-lg text-sm font-semibold text-ink border border-line hover:bg-surface transition cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={runDelete}
                disabled={!canConfirm || busy}
                className="h-10 px-5 rounded-lg text-sm font-bold bg-out text-out-ink hover:brightness-110 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {busy ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}