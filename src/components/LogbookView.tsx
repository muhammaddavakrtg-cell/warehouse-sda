import { useMemo, useState } from 'react';
import {
  Calendar,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Info,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { Material, StockLog, TransactionType } from '../types/warehouse';
import { exportKeluarToExcel, exportKeluarToPdf } from '../utils/exportLogs';
import { formatNumber } from '../utils/warehouse';
import type { DeletedMaterialLog } from './LogbookPage';
import { MaterialInfoModal } from './MaterialInfoModal';
import { TransactionBadge } from './StatusBadge';

interface LogbookViewProps {
  logs: StockLog[];
  materials?: Material[];
  deletedMaterials?: DeletedMaterialLog[];
  canExport?: boolean;
}

type KeteranganStatus = 'Masuk' | 'Keluar' | 'Habis';

const EXIT_DATE_RE = /Tanggal Keluar:\s*(\d{4}-\d{2}-\d{2})/;

const pad = (n: number) => String(n).padStart(2, '0');
const toDateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Mengambil tanggal transaksi (YYYY-MM-DD) tanpa jam */
const getLogDateKey = (log: StockLog): string => {
  if (log.type === 'KELUAR') {
    const match = EXIT_DATE_RE.exec(log.notes || '');
    if (match) return match[1];
  }
  const d = new Date(log.createdAt);
  return Number.isNaN(d.getTime()) ? '' : toDateKey(d);
};

/** Format tanggal ringkas tanpa jam (contoh: 04 Des 2026) */
const formatDateOnly = (dateKey: string): string => {
  if (!dateKey) return '-';
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return '-';
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

/** Menentukan keterangan ringkas: Masuk / Keluar / Habis */
const getKeteranganStatus = (log: StockLog): KeteranganStatus => {
  if (Number(log.stockAfter) <= 0) return 'Habis';
  return log.type === 'MASUK' ? 'Masuk' : 'Keluar';
};

function KeteranganBadge({ status }: { status: KeteranganStatus }) {
  if (status === 'Habis') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] dark:bg-[#7F1D1D]/60 dark:text-[#F87171] dark:border-[#991B1B]">
        Habis
      </span>
    );
  }
  if (status === 'Masuk') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] dark:bg-[#14532D]/60 dark:text-[#4ADE80] dark:border-[#166534]">
        Masuk
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74] dark:bg-[#431407]/70 dark:text-[#FB923C] dark:border-[#9A3412]">
      Keluar
    </span>
  );
}

export function LogbookView({
  logs,
  materials = [],
  deletedMaterials = [],
  canExport = false,
}: LogbookViewProps) {
  const [typeFilter, setTypeFilter] = useState<'SEMUA' | TransactionType>('SEMUA');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null);
  const [infoMaterial, setInfoMaterial] = useState<Material | null>(null);

  // Lookup material aktif maupun yang sudah masuk riwayat habis untuk menampilkan deskripsi saat QCODE diklik
  const materialLookup = useMemo(() => {
    const byId = new Map<string, Material>();
    const byQcode = new Map<string, Material>();

    for (const m of materials) {
      byId.set(m.id, m);
      if (m.qcode) byQcode.set(m.qcode.trim().toUpperCase(), m);
    }

    for (const del of deletedMaterials) {
      const key = del.qcode?.trim().toUpperCase();
      if (key && !byQcode.has(key)) {
        byQcode.set(key, {
          id: del.id,
          qcode: del.qcode,
          name: del.name,
          description: del.description || '',
          category: del.category || '-',
          unit: del.unit || '-',
          location: del.location || '-',
          currentStock: 0,
          minStock: 0,
          updatedAt: del.deletedAt,
        });
      }
    }

    return { byId, byQcode };
  }, [materials, deletedMaterials]);

  const handleOpenMaterialInfo = (log: StockLog) => {
    const found =
      materialLookup.byId.get(log.materialId) ||
      materialLookup.byQcode.get((log.materialqcode || '').trim().toUpperCase());

    if (found) {
      setInfoMaterial(found);
      return;
    }

    // Fallback jika material tidak lagi ada di master maupun riwayat habis
    setInfoMaterial({
      id: log.materialId || log.id,
      qcode: log.materialqcode || '-',
      name: log.materialName || '-',
      description: '',
      category: '-',
      unit: log.materialUnit || '-',
      location: '-',
      currentStock: Number(log.stockAfter) || 0,
      minStock: 0,
      updatedAt: log.createdAt,
    });
  };

  // Filter pencarian + tanggal (dipakai juga untuk ekspor material keluar)
  const dateSearchLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return logs.filter((log) => {
      const dateKey = getLogDateKey(log);
      if (dateFrom && (!dateKey || dateKey < dateFrom)) return false;
      if (dateTo && (!dateKey || dateKey > dateTo)) return false;

      if (q) {
        const keterangan = getKeteranganStatus(log);
        const match = [
          log.materialName,
          log.materialqcode,
          log.party,
          log.pic,
          keterangan,
        ]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [logs, searchQuery, dateFrom, dateTo]);

  const filteredLogs = useMemo(
    () =>
      typeFilter === 'SEMUA'
        ? dateSearchLogs
        : dateSearchLogs.filter((log) => log.type === typeFilter),
    [dateSearchLogs, typeFilter]
  );

  const keluarLogs = useMemo(
    () => dateSearchLogs.filter((log) => log.type === 'KELUAR'),
    [dateSearchLogs]
  );

  const hasActiveFilter = Boolean(searchQuery || dateFrom || dateTo || typeFilter !== 'SEMUA');

  const resetAllFilters = () => {
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
    setTypeFilter('SEMUA');
  };

  const applyDatePreset = (preset: 'today' | '7d' | 'all') => {
    if (preset === 'all') {
      setDateFrom('');
      setDateTo('');
      return;
    }
    const now = new Date();
    const toIso = toDateKey(now);
    if (preset === 'today') {
      setDateFrom(toIso);
      setDateTo(toIso);
    } else {
      const sevenAgo = new Date(now.getTime() - 6 * 86400 * 1000);
      setDateFrom(toDateKey(sevenAgo));
      setDateTo(toIso);
    }
  };

  const handleExport = async (kind: 'pdf' | 'excel') => {
    if (keluarLogs.length === 0 || exporting) return;
    setExporting(kind);
    try {
      if (kind === 'pdf') {
        const periode =
          dateFrom || dateTo ? `${dateFrom || 'awal'} s/d ${dateTo || 'sekarang'}` : '';
        await exportKeluarToPdf(keluarLogs, { periode });
      } else {
        await exportKeluarToExcel(keluarLogs);
      }
    } catch (err) {
      console.error(err);
      window.alert('Gagal membuat file unduhan. Silakan coba lagi.');
    } finally {
      setExporting(null);
    }
  };

  const totalMasuk = filteredLogs.filter((l) => l.type === 'MASUK').length;
  const totalKeluar = filteredLogs.filter((l) => l.type === 'KELUAR').length;

  /** Identitas QCODE (klik untuk detail) + Nama Material */
  const renderMaterialIdentity = (log: StockLog) => (
    <button
      type="button"
      onClick={() => handleOpenMaterialInfo(log)}
      title="Klik untuk melihat deskripsi material"
      aria-label={`Lihat informasi ${log.materialName}`}
      className="group block w-full text-left rounded-lg -mx-1.5 -my-1 px-1.5 py-1 hover:bg-surface-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
    >
      <p className="font-mono text-sm font-bold text-[#1D4ED8] dark:text-[#60A5FA] inline-flex items-center gap-1.5 group-hover:underline">
        <span>{log.materialqcode || '-'}</span>
        <Info className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
      </p>
      <p className="mt-0.5 font-normal text-ink break-words leading-snug">
        {log.materialName || '-'}
      </p>
    </button>
  );

  /** Pemisahan jelas antara Sumber (Masuk) dan Pemohon (Keluar) */
  const renderPartyAndPic = (log: StockLog) => {
    const isMasuk = log.type === 'MASUK';
    return (
      <div className="space-y-1 text-xs leading-snug">
        <div className="flex items-start gap-1.5">
          <span
            className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
              isMasuk
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800/60'
                : 'bg-orange-50 text-orange-700 border border-orange-200/80 dark:bg-orange-950/50 dark:text-orange-400 dark:border-orange-800/60'
            }`}
          >
            {isMasuk ? 'Sumber' : 'Pemohon'}
          </span>
          <span className="font-medium text-ink break-words">{log.party || '-'}</span>
        </div>
        <p className="text-ink-soft pl-0.5">
          <span>{isMasuk ? 'PIC:' : 'Area / PIC:'}</span>{' '}
          <span className="text-ink font-medium">{log.pic || '-'}</span>
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Filter Controls Card */}
      <div className="p-4 rounded-2xl bg-surface border border-line space-y-3.5">
        <div className="flex flex-col lg:flex-row gap-2.5">
          {/* Search */}
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-ink-soft absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari QCODE, nama material, sumber/pemohon, atau PIC..."
              aria-label="Cari logbook"
              className="w-full min-h-[42px] pl-10 pr-9 py-2 rounded-xl border border-line bg-surface-2 text-sm text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-ink-soft hover:bg-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Date Range Inputs */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <Calendar
                className="w-4 h-4 text-ink-soft absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Dari tanggal"
                className="w-full sm:w-auto min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-line bg-surface-2 text-xs sm:text-sm font-mono text-ink [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-brand/30"
              />
            </div>
            <span className="text-xs font-semibold text-ink-soft">s/d</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Sampai tanggal"
              className="flex-1 sm:flex-initial min-h-[42px] px-3 py-2 rounded-xl border border-line bg-surface-2 text-xs sm:text-sm font-mono text-ink [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>

          {canExport && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={keluarLogs.length === 0 || exporting !== null}
                onClick={() => handleExport('pdf')}
                title={`Unduh ${keluarLogs.length} data material keluar (PDF)`}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold border border-line bg-surface text-ink hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>{exporting === 'pdf' ? 'Membuat PDF...' : 'PDF Keluar'}</span>
              </button>
              <button
                type="button"
                disabled={keluarLogs.length === 0 || exporting !== null}
                onClick={() => handleExport('excel')}
                title={`Unduh ${keluarLogs.length} data material keluar (Excel)`}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold border border-line bg-surface text-ink hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span>{exporting === 'excel' ? 'Membuat Excel...' : 'Excel Keluar'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Type Filter + Date Presets + Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Filter jenis transaksi"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-2 border border-line"
            >
              {(['SEMUA', 'MASUK', 'KELUAR'] as const).map((type) => {
                const active = typeFilter === type;
                return (
                  <button
                    key={type}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setTypeFilter(type)}
                    className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#1D4ED8] text-white dark:bg-[#3B82F6] dark:text-[#090D16]'
                        : 'text-ink-soft hover:text-ink'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyDatePreset('today')}
                className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border border-line text-ink-soft hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => applyDatePreset('7d')}
                className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border border-line text-ink-soft hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
              >
                7 Hari
              </button>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-surface-2 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-medium text-ink-soft tabular-nums">
            <span>
              Total: <strong className="text-ink">{filteredLogs.length}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#15803D] dark:text-[#4ADE80] font-semibold">
              Masuk: {totalMasuk}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#C2410C] dark:text-[#FB923C] font-semibold">
              Keluar: {totalKeluar}
            </span>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredLogs.length === 0 ? (
        <div className="p-10 rounded-2xl bg-surface border border-line text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-surface-2 text-ink-soft flex items-center justify-center">
            <ClipboardList className="w-6 h-6" aria-hidden="true" />
          </div>
          <p className="mt-3 font-display font-bold text-base text-ink">
            Belum Ada Riwayat yang Cocok
          </p>
          <p className="mt-1 text-sm text-ink-soft">
            Sesuaikan rentang tanggal, jenis transaksi, atau kata kunci pencarian.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Timeline Card View */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredLogs.map((log) => {
              const dateKey = getLogDateKey(log);
              const keterangan = getKeteranganStatus(log);
              return (
                <article
                  key={log.id}
                  className="p-4 rounded-2xl bg-surface border border-line space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <TransactionBadge type={log.type} />
                      <KeteranganBadge status={keterangan} />
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-ink-soft">
                      {formatDateOnly(dateKey)}
                    </span>
                  </div>

                  <div>{renderMaterialIdentity(log)}</div>

                  {/* Ringkasan Stok Terpisah */}
                  <div className="grid grid-cols-3 divide-x divide-line rounded-xl bg-surface-2 border border-line py-2 text-center">
                    <div className="px-2">
                      <span className="block text-[11px] text-ink-soft">Stok Awal</span>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-ink">
                        {formatNumber(log.stockBefore)}{' '}
                        <span className="font-sans text-[11px] font-normal text-ink-soft">
                          {log.materialUnit}
                        </span>
                      </p>
                    </div>
                    <div className="px-2">
                      <span className="block text-[11px] text-ink-soft">Jumlah</span>
                      <p
                        className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                          log.type === 'MASUK'
                            ? 'text-[#15803D] dark:text-[#4ADE80]'
                            : 'text-[#C2410C] dark:text-[#FB923C]'
                        }`}
                      >
                        {log.type === 'MASUK' ? '+' : '-'}
                        {formatNumber(log.quantity)}{' '}
                        <span className="font-sans text-[11px] font-normal text-ink-soft">
                          {log.materialUnit}
                        </span>
                      </p>
                    </div>
                    <div className="px-2">
                      <span className="block text-[11px] text-ink-soft">Stok Akhir</span>
                      <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-ink">
                        {formatNumber(log.stockAfter)}{' '}
                        <span className="font-sans text-[11px] font-normal text-ink-soft">
                          {log.materialUnit}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-line/60">{renderPartyAndPic(log)}</div>
                </article>
              );
            })}
          </div>

          {/* Desktop Audit Table */}
          <div className="hidden md:block rounded-2xl bg-surface border border-line overflow-hidden">
            <div className="scroll-modern overflow-x-auto">
              <table className="w-full min-w-[960px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-32" />
                  <col className="w-28" />
                  <col className="w-56" />
                  <col className="w-28" />
                  <col className="w-28" />
                  <col className="w-28" />
                  <col />
                  <col className="w-28" />
                </colgroup>
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-ink-soft divide-x divide-line/40">
                    <th className="py-3 px-3 text-center whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Jenis</th>
                    <th className="py-3 px-3 text-center">QCODE / Nama Material</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Jumlah</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Stok Awal</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Stok Akhir</th>
                    <th className="py-3 px-3 text-center">Sumber / Pemohon</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {filteredLogs.map((log) => {
                    const dateKey = getLogDateKey(log);
                    const keterangan = getKeteranganStatus(log);
                    return (
                      <tr
                        key={log.id}
                        className="align-middle hover:bg-surface-2 transition-colors divide-x divide-line/40"
                      >
                        <td className="py-3 px-3 text-center text-xs font-medium tabular-nums whitespace-nowrap text-ink-soft">
                          {formatDateOnly(dateKey)}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <TransactionBadge type={log.type} />
                        </td>
                        <td className="py-3 px-3 text-left">{renderMaterialIdentity(log)}</td>
                        <td
                          className={`py-3 px-3 text-center font-mono font-bold tabular-nums whitespace-nowrap ${
                            log.type === 'MASUK'
                              ? 'text-[#15803D] dark:text-[#4ADE80]'
                              : 'text-[#C2410C] dark:text-[#FB923C]'
                          }`}
                        >
                          {log.type === 'MASUK' ? '+' : '-'}
                          {formatNumber(log.quantity)}{' '}
                          <span className="font-sans text-xs font-normal text-ink-soft">
                            {log.materialUnit}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-ink-soft">
                          {formatNumber(log.stockBefore)}{' '}
                          <span className="font-sans font-normal">{log.materialUnit}</span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-sm font-bold tabular-nums whitespace-nowrap text-ink">
                          {formatNumber(log.stockAfter)}{' '}
                          <span className="font-sans text-xs font-normal text-ink-soft">
                            {log.materialUnit}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-left">{renderPartyAndPic(log)}</td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <KeteranganBadge status={keterangan} />
                        </td>
                      </tr>
                    );
                  })}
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
