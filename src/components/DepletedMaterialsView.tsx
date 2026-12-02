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
      [m.qcode, m.name, m.category, m.unit, m.description]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }, [depleted, query]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Material Habis</h2>
          <p className="text-sm text-ink-soft">
            Material yang stoknya sudah 0 dan perlu diisi ulang.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-out-soft text-out">
          {depleted.length} material habis
        </span>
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
          placeholder="Cari kode, nama, kategori, atau UoM"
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
              <table className="w-full min-w-[820px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-56" />
                  <col />
                  <col className="w-36" />
                  <col className="w-24" />
                  <col className="w-32" />
                  <col className="w-36" />
                </colgroup>
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-ink-soft divide-x divide-line/40">
                    <th className="py-3 px-3 text-left">QCODE &amp; Nama Material</th>
                    <th className="py-3 px-3 text-left">Deskripsi Material</th>
                    <th className="py-3 px-3 text-center">Kategori</th>
                    <th className="py-3 px-3 text-center">UoM</th>
                    <th className="py-3 px-3 text-center">Stok Minimum</th>
                    <th className="py-3 px-3 text-center">Diperbarui</th>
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
                      <td className="py-3 px-3 text-center text-xs text-ink">{m.category || '-'}</td>
                      <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-ink-soft">
                        {m.unit || '-'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono font-semibold tabular-nums text-ink">
                        {m.minStock}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap text-xs text-ink-soft">
                        {formatDate(m.updatedAt)}
                      </td>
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
                  <dt className="text-ink-soft">Kategori</dt>
                  <dd className="text-ink text-right">
                    {m.category || '-'}
                  </dd>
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
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}