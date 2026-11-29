import { useMemo, useState } from 'react';
import { PackageX, Search } from 'lucide-react';
import type { Material } from '../types/warehouse';

interface DepletedMaterialsViewProps {
  materials: Material[];
  isLoading?: boolean;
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

export function DepletedMaterialsView({ materials, isLoading = false }: DepletedMaterialsViewProps) {
  const [query, setQuery] = useState('');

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

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Material Habis</h2>
          <p className="mt-0.5 text-sm sm:text-base text-ink-soft">
            Material yang stoknya sudah 0 dan perlu diisi ulang.
          </p>
        </div>
        <span className="px-3.5 py-1.5 rounded-full text-sm font-bold bg-out-soft text-out">
          {depleted.length} material habis
        </span>
      </div>

      <div className="relative">
        <Search
          className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari Qcode, nama material, atau UoM"
          aria-label="Cari material habis"
          className="w-full min-h-[48px] pl-12 pr-4 py-2.5 rounded-xl text-base border border-line bg-surface text-ink placeholder:text-ink-soft/70 focus:outline-none focus:ring-2 focus:ring-brand"
        />
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center text-base text-ink-soft">
          Memuat data material...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center space-y-2">
          <PackageX className="w-9 h-9 mx-auto text-ink-soft" aria-hidden="true" />
          <p className="text-base font-semibold text-ink">
            {depleted.length === 0
              ? 'Tidak ada material yang habis'
              : 'Tidak ada material yang cocok dengan pencarian'}
          </p>
          <p className="text-sm text-ink-soft">
            {depleted.length === 0
              ? 'Semua material saat ini masih memiliki stok.'
              : 'Coba kata kunci lain.'}
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:block rounded-2xl border border-line bg-surface overflow-x-auto">
            <table className="w-full text-[15px]">
              <thead>
                <tr className="text-left text-sm font-semibold text-ink-soft bg-surface-2 border-b border-line">
                  <th className="px-4 py-3.5">Qcode</th>
                  <th className="px-4 py-3.5">Nama Material</th>
                  <th className="px-4 py-3.5">UoM</th>
                  <th className="px-4 py-3.5 text-right">Stok Minimum</th>
                  <th className="px-4 py-3.5">Diperbarui</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id} className="border-b last:border-b-0 border-line hover:bg-surface-2 transition-colors">
                    <td className="px-4 py-3.5 font-mono font-bold text-ink whitespace-nowrap">
                      {m.qcode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-normal text-ink">{m.name}</p>
                      {m.description && (
                        <p className="mt-0.5 text-sm text-ink-soft line-clamp-2">{m.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-ink-soft">{m.unit || '-'}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-ink-soft whitespace-nowrap">
                      {m.minStock} {m.unit}
                    </td>
                    <td className="px-4 py-3.5 text-ink-soft whitespace-nowrap">
                      {formatDate(m.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {filtered.map((m) => (
              <div key={m.id} className="rounded-2xl border border-line bg-surface p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-base font-bold text-ink">{m.qcode}</p>
                    <p className="mt-0.5 text-base font-normal text-ink">{m.name}</p>
                  </div>
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full text-xs font-bold bg-out-soft text-out">
                    Habis
                  </span>
                </div>
                {m.description && <p className="text-sm text-ink-soft">{m.description}</p>}
                <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                  <dt className="text-ink-soft">UoM</dt>
                  <dd className="text-ink text-right font-mono">{m.unit || '-'}</dd>
                  <dt className="text-ink-soft">Stok minimum</dt>
                  <dd className="text-ink text-right tabular-nums">
                    {m.minStock} {m.unit}
                  </dd>
                  <dt className="text-ink-soft">Diperbarui</dt>
                  <dd className="text-ink text-right">{formatDate(m.updatedAt)}</dd>
                </dl>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}