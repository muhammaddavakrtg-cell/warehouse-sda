import { useMemo, useState } from 'react';
import { Archive, Info, Search, X } from 'lucide-react';
import type { Material, StockLog } from '../types/warehouse';
import { LogbookView } from './LogbookView';
import { MaterialInfoModal } from './MaterialInfoModal';

export interface DeletedMaterialLog {
  id: string;
  qcode: string;
  name: string;
  description: string;
  category: string;
  unit: string;
  location: string;
  deletedBy: string;
  deletedAt: string;
}

interface LogbookPageProps {
  logs: StockLog[];
  deletedMaterials: DeletedMaterialLog[];
  materials?: Material[];
  canExport?: boolean;
}

const formatDateOnly = (iso: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
};

const toFallbackMaterial = (item: DeletedMaterialLog): Material => ({
  id: item.id,
  qcode: item.qcode,
  name: item.name,
  description: item.description || '',
  category: item.category || '-',
  unit: item.unit || '-',
  location: item.location || '-',
  currentStock: 0,
  minStock: 0,
  updatedAt: item.deletedAt,
});

function DeletedMaterialsLog({ items }: { items: DeletedMaterialLog[] }) {
  const [query, setQuery] = useState('');
  const [infoMaterial, setInfoMaterial] = useState<Material | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) =>
      [it.qcode, it.name, it.description, it.deletedBy]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }, [items, query]);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-surface border border-line space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base text-ink">Riwayat Material Habis</h2>
            <p className="text-xs text-ink-soft">
              Catatan material yang stoknya habis lalu dihapus dari daftar material. Klik QCODE untuk melihat deskripsi.
            </p>
          </div>
          <span className="text-xs font-medium text-ink-soft tabular-nums">
            Menampilkan <strong className="text-ink">{filtered.length}</strong> dari {items.length} catatan
          </span>
        </div>

        <div className="relative">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-soft pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari QCODE, nama material, atau petugas penghapus..."
            aria-label="Cari riwayat material habis"
            className="w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl border border-line bg-surface-2 text-sm text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-brand/30"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-ink-soft hover:bg-surface cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-2xl bg-surface border border-line text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-surface-2 text-ink-soft flex items-center justify-center">
            <Archive className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display font-bold text-base text-ink">
            {items.length === 0 ? 'Belum Ada Material yang Dihapus' : 'Catatan Tidak Ditemukan'}
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            {items.length === 0
              ? 'Material yang stoknya habis lalu dihapus akan tercatat di sini.'
              : 'Coba ubah kata kunci pencarian.'}
          </p>
        </div>
      ) : (
        <>
          {/* Tampilan kartu (HP) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filtered.map((it) => (
              <article
                key={it.id}
                className="p-4 rounded-2xl bg-surface border border-line space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setInfoMaterial(toFallbackMaterial(it))}
                    title="Lihat deskripsi material"
                    className="group text-left cursor-pointer focus:outline-none"
                  >
                    <p className="font-mono text-sm font-bold text-[#1D4ED8] dark:text-[#60A5FA] group-hover:underline inline-flex items-center gap-1.5">
                      <span>{it.qcode}</span>
                      <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </p>
                    <h3 className="mt-0.5 font-normal text-base leading-snug text-ink">{it.name}</h3>
                  </button>
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-out-soft text-out">
                    Habis
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-line/60 text-xs text-ink-soft">
                  <span>Tanggal: {formatDateOnly(it.deletedAt)}</span>
                  <span>Oleh: {it.deletedBy || '-'}</span>
                </div>
              </article>
            ))}
          </div>

          {/* Tampilan tabel (PC) */}
          <div className="hidden md:block rounded-2xl bg-surface border border-line overflow-hidden">
            <div className="scroll-modern overflow-x-auto">
              <table className="w-full min-w-[720px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-36" />
                  <col className="w-64" />
                  <col className="w-24" />
                  <col className="w-32" />
                  <col />
                </colgroup>
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-ink-soft divide-x divide-line/40">
                    <th className="py-3 px-3 text-center whitespace-nowrap">Tanggal Dihapus</th>
                    <th className="py-3 px-3 text-center">QCODE / Nama Material</th>
                    <th className="py-3 px-3 text-center">UoM</th>
                    <th className="py-3 px-3 text-center">Keterangan</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Dihapus Oleh</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {filtered.map((it) => (
                    <tr
                      key={it.id}
                      className="align-middle hover:bg-surface-2 transition-colors divide-x divide-line/40"
                    >
                      <td className="py-3 px-3 text-center whitespace-nowrap text-xs font-medium text-ink-soft tabular-nums">
                        {formatDateOnly(it.deletedAt)}
                      </td>
                      <td className="py-3 px-3 text-left">
                        <button
                          type="button"
                          onClick={() => setInfoMaterial(toFallbackMaterial(it))}
                          title="Lihat deskripsi & detail material"
                          aria-label={`Lihat informasi ${it.name}`}
                          className="group block w-full text-left rounded-lg -mx-1.5 -my-1 px-1.5 py-1 hover:bg-surface-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                        >
                          <p className="font-mono text-sm font-bold text-[#1D4ED8] dark:text-[#60A5FA] inline-flex items-center gap-1.5 group-hover:underline">
                            <span>{it.qcode}</span>
                            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </p>
                          <p className="mt-0.5 font-normal text-ink break-words">{it.name}</p>
                        </button>
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-ink-soft">
                        {it.unit || '-'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-out-soft text-out">
                          Habis
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center text-xs text-ink-soft">
                        {it.deletedBy || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <MaterialInfoModal material={infoMaterial} onClose={() => setInfoMaterial(null)} />
    </div>
  );
}

export function LogbookPage({
  logs,
  deletedMaterials,
  materials = [],
  canExport = false,
}: LogbookPageProps) {
  const [tab, setTab] = useState<'transaksi' | 'habis'>('transaksi');

  const tabs: { id: 'transaksi' | 'habis'; label: string }[] = [
    { id: 'transaksi', label: 'Logbook Transaksi' },
    { id: 'habis', label: `Riwayat Material Habis (${deletedMaterials.length})` },
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Pilihan logbook"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-surface-2 border border-line"
      >
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#1D4ED8] text-white dark:bg-[#3B82F6] dark:text-[#090D16]'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'transaksi' ? (
        <LogbookView
          logs={logs}
          materials={materials}
          deletedMaterials={deletedMaterials}
          canExport={canExport}
        />
      ) : (
        <DeletedMaterialsLog items={deletedMaterials} />
      )}
    </div>
  );
}
