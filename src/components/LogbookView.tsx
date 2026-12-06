import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  AlignLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserCheck,
  X,
} from 'lucide-react';
import type { Material, StockLog, TransactionType } from '../types/warehouse';
import { exportKeluarToExcel, exportKeluarToPdf } from '../utils/exportLogs';
import { formatNumber } from '../utils/warehouse';
import type { DeletedMaterialLog } from './LogbookPage';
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

/** Mengambil teks penggunaan / keterangan bersih tanpa tag Tanggal Keluar */
const getUsageText = (log: StockLog): string => {
  const raw = (log.notes || '')
    .replace(EXIT_DATE_RE, '')
    .replace(/^[\s·|]+|[\s·|]+$/g, '')
    .trim();
  return raw;
};

/** Menentukan keterangan ringkas: Masuk / Keluar / Habis */
const getKeteranganStatus = (log: StockLog): KeteranganStatus => {
  if (Number(log.stockAfter) <= 0) return 'Habis';
  return log.type === 'MASUK' ? 'Masuk' : 'Keluar';
};

/** Menyusun laporan Material Keluar dalam teks biasa (.txt) */
const buildKeluarTxt = (logs: StockLog[], periode: string): string => {
  const line = '='.repeat(48);
  const thin = '-'.repeat(48);
  const printed = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rows = logs.map((log, i) =>
    [
      `${i + 1}. ${formatDateOnly(getLogDateKey(log))}`,
      `   QCODE       : ${log.materialqcode || '-'}`,
      `   Material    : ${log.materialName || '-'}`,
      `   Stok Awal   : ${formatNumber(log.stockBefore)} ${log.materialUnit}`,
      `   Dikeluarkan : -${formatNumber(log.quantity)} ${log.materialUnit}`,
      `   Stok Akhir  : ${formatNumber(log.stockAfter)} ${log.materialUnit}`,
      `   Pengambil   : ${log.party || '-'}`,
      `   Area        : ${log.pic || '-'}`,
      `   Penggunaan  : ${getUsageText(log) || '-'}`,
    ].join('\n')
  );

  return [
    'LAPORAN MATERIAL KELUAR',
    `Periode : ${periode || 'Semua tanggal'}`,
    `Dicetak : ${printed}`,
    `Total   : ${logs.length} transaksi`,
    line,
    rows.join(`\n${thin}\n`),
    line,
  ].join('\n');
};

const downloadTextFile = (filename: string, content: string) => {
  const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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
  const [exporting, setExporting] = useState<'pdf' | 'excel' | 'txt' | null>(null);
  // Di HP, panel cari/filter/unduh diringkas dan dibuka dengan sekali ketuk
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detailLog, setDetailLog] = useState<StockLog | null>(null);

  // Lookup deskripsi material dari daftar material aktif maupun riwayat habis
  const descriptionLookup = useMemo(() => {
    const byId = new Map<string, string>();
    const byQcode = new Map<string, string>();

    for (const m of materials) {
      if (m.description) {
        byId.set(m.id, m.description);
        if (m.qcode) byQcode.set(m.qcode.trim().toUpperCase(), m.description);
      }
    }

    for (const del of deletedMaterials) {
      const key = del.qcode?.trim().toUpperCase();
      if (del.description && key && !byQcode.has(key)) {
        byQcode.set(key, del.description);
      }
    }

    return { byId, byQcode };
  }, [materials, deletedMaterials]);

  useEffect(() => {
    if (!detailLog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailLog(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailLog]);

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
          getUsageText(log),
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

  const handleExport = async (kind: 'pdf' | 'excel' | 'txt') => {
    if (keluarLogs.length === 0 || exporting) return;
    setExporting(kind);
    try {
      if (kind === 'pdf') {
        const periode =
          dateFrom || dateTo ? `${dateFrom || 'awal'} s/d ${dateTo || 'sekarang'}` : '';
        await exportKeluarToPdf(keluarLogs, { periode });
      } else if (kind === 'excel') {
        await exportKeluarToExcel(keluarLogs);
      } else {
        const periode =
          dateFrom || dateTo ? `${dateFrom || 'awal'} s/d ${dateTo || 'sekarang'}` : '';
        downloadTextFile(
          `material-keluar-${toDateKey(new Date())}.txt`,
          buildKeluarTxt(keluarLogs, periode)
        );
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

  /** Tombol pop-up ringkas untuk melihat detail Sumber / Pemohon */
  const renderPartyPopupButton = (log: StockLog, fullWidth = false) => {
    const isMasuk = log.type === 'MASUK';
    return (
      <button
        type="button"
        onClick={() => setDetailLog(log)}
        title={`Klik untuk melihat detail ${isMasuk ? 'sumber, PIC & penggunaan' : 'pemohon, area & penggunaan'}`}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
          fullWidth ? 'w-full' : ''
        } ${
          isMasuk
            ? 'border-emerald-200/90 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/80 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:hover:bg-emerald-950/70'
            : 'border-orange-200/90 bg-orange-50/70 text-orange-700 hover:bg-orange-100/80 dark:border-orange-800/70 dark:bg-orange-950/40 dark:text-orange-400 dark:hover:bg-orange-950/70'
        }`}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{isMasuk ? 'Detail Sumber' : 'Detail Pemohon'}</span>
      </button>
    );
  };

  const detailDescription = detailLog
    ? descriptionLookup.byId.get(detailLog.materialId) ||
      descriptionLookup.byQcode.get((detailLog.materialqcode || '').trim().toUpperCase()) ||
      ''
    : '';

  const detailUsage = detailLog ? getUsageText(detailLog) : '';

  // Baris detail: Material Masuk menampilkan PIC lalu Sumber (tanpa Penggunaan);
  // Material Keluar menampilkan Pemohon, Area Penggunaan, lalu Penggunaan.
  const detailRows: { key: string; label: string; icon?: boolean; value: string }[] = !detailLog
    ? []
    : detailLog.type === 'MASUK'
      ? [
          { key: 'pic', label: 'PIC', icon: true, value: detailLog.pic || '-' },
          { key: 'party', label: 'Sumber Material', value: detailLog.party || '-' },
        ]
      : [
          { key: 'party', label: 'Pemohon / Pengambil', value: detailLog.party || '-' },
          { key: 'pic', label: 'Area Penggunaan / PIC', icon: true, value: detailLog.pic || '-' },
          { key: 'usage', label: 'Penggunaan', value: detailUsage || '-' },
        ];

  return (
    <div className="space-y-4">
      {/* Filter Controls Card */}
      <div className="rounded-2xl bg-surface border border-line">
        {/* Ringkasan (HP): ketuk untuk membuka cari, filter, dan unduh */}
        <button
          type="button"
          onClick={() => setFiltersOpen((open) => !open)}
          aria-expanded={filtersOpen}
          aria-controls="logbook-filters"
          className="md:hidden w-full flex items-center justify-between gap-3 px-4 min-h-[48px] text-left rounded-2xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <SlidersHorizontal className="w-4 h-4 shrink-0 text-ink-soft" aria-hidden="true" />
            <span className="flex items-center gap-1.5 text-sm">
              {(
                [
                  ['SEMUA', 'Semua'],
                  ['MASUK', 'Masuk'],
                  ['KELUAR', 'Keluar'],
                ] as const
              ).map(([value, label], i) => (
                <Fragment key={value}>
                  {i > 0 && (
                    <span className="text-ink-soft" aria-hidden="true">
                      ·
                    </span>
                  )}
                  <span
                    className={
                      typeFilter === value ? 'font-bold text-brand' : 'font-medium text-ink-soft'
                    }
                  >
                    {label}
                  </span>
                </Fragment>
              ))}
            </span>
            {(searchQuery || dateFrom || dateTo) && (
              <span
                className="w-1.5 h-1.5 rounded-full bg-brand shrink-0"
                aria-label="Ada filter aktif"
              />
            )}
          </span>
          <span className="flex items-center gap-2 text-xs text-ink-soft tabular-nums shrink-0">
            {filteredLogs.length} data
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${filtersOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </span>
        </button>

        <div
          id="logbook-filters"
          className={`${filtersOpen ? 'block border-t border-line md:border-t-0' : 'hidden'} md:block p-4 space-y-3.5`}
        >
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
              placeholder="Cari QCODE, nama material, sumber/pemohon, PIC, atau penggunaan..."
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
              <button
                type="button"
                disabled={keluarLogs.length === 0 || exporting !== null}
                onClick={() => handleExport('txt')}
                title={`Unduh ${keluarLogs.length} data material keluar (TXT)`}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold border border-line bg-surface text-ink hover:bg-surface-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <AlignLeft className="w-4 h-4 shrink-0 text-ink-soft" aria-hidden="true" />
                <span>{exporting === 'txt' ? 'Membuat TXT...' : 'TXT Keluar'}</span>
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

                  <div>
                    <p className="font-mono text-sm font-bold text-ink">
                      {log.materialqcode || '-'}
                    </p>
                    <h3 className="mt-0.5 font-normal text-base leading-snug text-ink break-words">
                      {log.materialName || '-'}
                    </h3>
                  </div>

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
                      <span className="block text-[11px] text-ink-soft">
                        {log.type === 'MASUK' ? 'Stok Ditambah' : 'Stok Dikeluarkan'}
                      </span>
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

                  {renderPartyPopupButton(log, true)}
                </article>
              );
            })}
          </div>

          {/* Desktop Audit Table */}
          <div className="hidden md:block rounded-2xl bg-surface border border-line overflow-hidden">
            <div className="scroll-modern overflow-x-auto">
              <table className="w-full min-w-[920px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-28" />
                  <col className="w-32" />
                  <col />
                  <col className="w-28" />
                  <col className="w-36" />
                  <col className="w-28" />
                  <col className="w-40" />
                  <col className="w-28" />
                </colgroup>
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-ink-soft divide-x divide-line/40">
                    <th className="py-3 px-3 text-center whitespace-nowrap">Jenis</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-3 text-center">QCODE / Nama Material</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Stok Awal</th>
                    <th className="py-3 px-3 text-center leading-snug">
                      {typeFilter === 'MASUK'
                        ? 'Stok Ditambah'
                        : typeFilter === 'KELUAR'
                          ? 'Stok Dikeluarkan'
                          : 'Stok Ditambah / Dikeluarkan'}
                    </th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Stok Akhir</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Sumber / Pemohon</th>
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
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <TransactionBadge type={log.type} />
                        </td>
                        <td className="py-3 px-3 text-center text-xs font-medium tabular-nums whitespace-nowrap text-ink-soft">
                          {formatDateOnly(dateKey)}
                        </td>
                        <td className="py-3 px-3 text-left">
                          <p className="font-mono text-sm font-bold text-ink">
                            {log.materialqcode || '-'}
                          </p>
                          <p className="mt-0.5 font-normal text-ink break-words leading-snug">
                            {log.materialName || '-'}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-ink-soft">
                          {formatNumber(log.stockBefore)}{' '}
                          <span className="font-sans font-normal">{log.materialUnit}</span>
                        </td>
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
                        <td className="py-3 px-3 text-center font-mono text-sm font-bold tabular-nums whitespace-nowrap text-ink">
                          {formatNumber(log.stockAfter)}{' '}
                          <span className="font-sans text-xs font-normal text-ink-soft">
                            {log.materialUnit}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          {renderPartyPopupButton(log)}
                        </td>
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

      {/* Pop-up Detail Sumber / Pemohon */}
      {detailLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-party-detail-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailLog(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    detailLog.type === 'MASUK'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/60'
                      : 'bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/60 dark:text-orange-400 dark:border-orange-800/60'
                  }`}
                >
                  {detailLog.type === 'MASUK' ? (
                    <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <h3
                    id="log-party-detail-title"
                    className="font-display text-base font-bold text-slate-900 dark:text-white leading-tight"
                  >
                    {detailLog.type === 'MASUK'
                      ? 'Detail Sumber Material Masuk'
                      : 'Detail Pemohon Material Keluar'}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Tanggal: {formatDateOnly(getLogDateKey(detailLog))}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDetailLog(null)}
                aria-label="Tutup"
                className="w-8 h-8 -mr-1 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 py-4 space-y-3.5 text-xs">
              {/* Identitas Material */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 px-3.5 py-2.5">
                <p className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                  {detailLog.materialqcode || '-'}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {detailLog.materialName || '-'}
                </p>
                {detailDescription && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {detailDescription}
                  </p>
                )}
              </div>

              {/* Detail Sumber / Pemohon, PIC, dan stok */}
              <dl className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 divide-y divide-slate-100 dark:divide-slate-800">
                {detailRows.map((row) => (
                  <div
                    key={row.key}
                    className="px-3.5 py-2.5 flex items-start justify-between gap-4"
                  >
                    <dt className="text-slate-500 dark:text-slate-400 shrink-0 inline-flex items-center gap-1">
                      {row.icon && <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                      <span>{row.label}</span>
                    </dt>
                    <dd className="font-semibold text-slate-900 dark:text-white text-right break-words">
                      {row.value}
                    </dd>
                  </div>
                ))}

                <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">Stok Awal</dt>
                  <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white text-right">
                    {formatNumber(detailLog.stockBefore)} {detailLog.materialUnit}
                  </dd>
                </div>

                <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">
                    {detailLog.type === 'MASUK' ? 'Stok Ditambah' : 'Stok Dikeluarkan'}
                  </dt>
                  <dd
                    className={`font-mono font-bold tabular-nums text-right ${
                      detailLog.type === 'MASUK'
                        ? 'text-[#15803D] dark:text-[#4ADE80]'
                        : 'text-[#C2410C] dark:text-[#FB923C]'
                    }`}
                  >
                    {detailLog.type === 'MASUK' ? '+' : '-'}
                    {formatNumber(detailLog.quantity)} {detailLog.materialUnit}
                  </dd>
                </div>

                <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">Stok Akhir</dt>
                  <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white text-right">
                    {formatNumber(detailLog.stockAfter)} {detailLog.materialUnit}
                  </dd>
                </div>

                <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">Keterangan</dt>
                  <dd>
                    <KeteranganBadge status={getKeteranganStatus(detailLog)} />
                  </dd>
                </div>
              </dl>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailLog(null)}
                className="h-9 px-4 rounded-lg text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 transition cursor-pointer"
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
