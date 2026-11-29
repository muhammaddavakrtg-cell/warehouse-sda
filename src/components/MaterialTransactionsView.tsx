import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Material, StockLog, TransactionType } from '../types/warehouse';

export interface StockLogChanges {
  quantity: number;
  party: string;
  pic: string;
  notes: string;
  /** yyyy-mm-dd. Hanya dikirim untuk Material Masuk saat tanggal diubah. */
  date: string | null;
}

interface MaterialTransactionsViewProps {
  type: Extract<TransactionType, 'MASUK' | 'KELUAR'>;
  logs: StockLog[];
  materials: Material[];
  isLoading?: boolean;
  canEdit: boolean;
  onAdd: () => void;
  onUpdateLog: (log: StockLog, changes: StockLogChanges) => Promise<void>;
  onDeleteLog: (log: StockLog) => Promise<void>;
}

interface DiffRow {
  label: string;
  from: string;
  to: string;
}

interface StockImpact {
  name: string;
  qcode: string;
  unit: string;
  from: number;
  to: number;
}

const PAGE_SIZE = 25;
const EXIT_DATE_RE = /Tanggal Keluar:\s*(\d{4}-\d{2}-\d{2})/;

const LABEL_CLASS = 'block text-[13px] font-medium text-slate-500 dark:text-slate-400 mb-1.5';
const INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] focus:ring-4 focus:ring-blue-500/10';

const pad = (n: number) => String(n).padStart(2, '0');

const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Tanggal yang ditampilkan: Material Keluar memakai "Tanggal Keluar" di catatan, selainnya waktu pencatatan
const getLogDate = (log: StockLog): string => {
  if (log.type === 'KELUAR') {
    const match = EXIT_DATE_RE.exec(log.notes || '');
    if (match) return match[1];
  }
  const d = new Date(log.createdAt);
  return Number.isNaN(d.getTime()) ? '' : toDateInput(d);
};

const formatDate = (value: string) => {
  if (!value) return '-';
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
};

const fmt = (n: number) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: 3 });

const withExitDate = (notes: string, date: string) =>
  EXIT_DATE_RE.test(notes)
    ? notes.replace(EXIT_DATE_RE, `Tanggal Keluar: ${date}`)
    : `${notes ? `${notes} · ` : ''}Tanggal Keluar: ${date}`;

const cleanNotes = (log: StockLog) =>
  (log.notes || '')
    .replace(EXIT_DATE_RE, '')
    .replace(/^[\s·|]+|[\s·|]+$/g, '')
    .trim();

const TYPE_CONFIG = {
  MASUK: {
    title: 'Material Masuk',
    description: 'Riwayat material yang masuk ke gudang beserta tanggalnya.',
    addLabel: 'Tambah Material Masuk',
    dateLabel: 'Tanggal masuk',
    partyLabel: 'Sumber',
    picLabel: 'PIC / penginput',
    sign: '+',
    addBtn: 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500',
    qtyText: 'text-emerald-700 dark:text-emerald-400',
  },
  KELUAR: {
    title: 'Material Keluar',
    description: 'Riwayat material yang diambil dari gudang beserta tanggalnya.',
    addLabel: 'Catat Material Keluar',
    dateLabel: 'Tanggal keluar',
    partyLabel: 'Nama pengambil',
    picLabel: 'Area penggunaan',
    sign: '-',
    addBtn: 'bg-[#C2410C] hover:bg-[#9A3412]',
    qtyText: 'text-orange-700 dark:text-orange-400',
  },
} as const;

function Modal({
  children,
  labelledBy,
  onClose,
  maxWidth = 'max-w-lg',
  layer = 'z-50',
}: {
  children: ReactNode;
  labelledBy: string;
  onClose: () => void;
  maxWidth?: string;
  layer?: string;
}) {
  return (
    <div
      className={`fixed inset-0 ${layer} flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden`}
      >
        {children}
      </div>
    </div>
  );
}

function ModalHeader({ id, title, subtitle, onClose }: { id: string; title: string; subtitle?: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
      <div>
        <h2 id={id} className="font-display text-[17px] font-bold leading-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup"
        className="w-9 h-9 -mr-2 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
      >
        <X className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}

function MaterialSummary({ qcode, name }: { qcode: string; name: string }) {
  return (
    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/50 px-4 py-3">
      <p className="text-[11px] font-mono font-semibold tracking-wide text-slate-500 dark:text-slate-400">{qcode}</p>
      <p className="mt-0.5 text-[15px] font-semibold leading-snug text-slate-900 dark:text-white">{name}</p>
    </div>
  );
}

function StockImpactBox({ impact }: { impact: StockImpact }) {
  const negative = impact.to < 0;
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-[13px] ${
        negative
          ? 'bg-red-50 border-red-100 dark:bg-red-950/40 dark:border-red-900/60'
          : 'bg-slate-50 border-slate-200/70 dark:bg-slate-800/50 dark:border-slate-700/50'
      }`}
    >
      <p className="text-slate-500 dark:text-slate-400">Dampak ke stok material</p>
      <p className="mt-1 flex flex-wrap items-center gap-2 font-semibold tabular-nums text-slate-900 dark:text-white">
        <span>
          {fmt(impact.from)} {impact.unit}
        </span>
        <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
        <span className={negative ? 'text-red-600 dark:text-red-400' : ''}>
          {fmt(impact.to)} {impact.unit}
        </span>
      </p>
    </div>
  );
}

export function MaterialTransactionsView({
  type,
  logs,
  materials,
  isLoading = false,
  canEdit,
  onAdd,
  onUpdateLog,
  onDeleteLog,
}: MaterialTransactionsViewProps) {
  const cfg = TYPE_CONFIG[type];

  const [query, setQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Dialog edit
  const [editing, setEditing] = useState<StockLog | null>(null);
  const [formQty, setFormQty] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formParty, setFormParty] = useState('');
  const [formPic, setFormPic] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Dialog konfirmasi
  const [confirmEdit, setConfirmEdit] = useState<{
    log: StockLog;
    changes: StockLogChanges;
    rows: DiffRow[];
    impact: StockImpact | null;
  } | null>(null);
  const [deleting, setDeleting] = useState<StockLog | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const materialsById = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);

  const typeLogs = useMemo(
    () =>
      logs
        .filter((l) => l.type === type)
        .sort((a, b) => {
          const byDate = getLogDate(b).localeCompare(getLogDate(a));
          return byDate !== 0 ? byDate : String(b.createdAt).localeCompare(String(a.createdAt));
        }),
    [logs, type]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return typeLogs.filter((l) => {
      const date = getLogDate(l);
      if (dateFrom && date < dateFrom) return false;
      if (dateTo && date > dateTo) return false;
      if (!q) return true;
      return [l.materialqcode, l.materialName, l.party, l.pic]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [typeLogs, query, dateFrom, dateTo]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, dateFrom, dateTo, type]);

  const stats = useMemo(() => {
    const thisMonth = toDateInput(new Date()).slice(0, 7);
    return {
      total: typeLogs.length,
      monthCount: typeLogs.filter((l) => getLogDate(l).startsWith(thisMonth)).length,
      lastDate: typeLogs[0] ? getLogDate(typeLogs[0]) : '',
    };
  }, [typeLogs]);

  const hasFilter = Boolean(query || dateFrom || dateTo);

  // Esc menutup dialog paling atas
  useEffect(() => {
    if (!editing && !deleting && !confirmEdit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return;
      if (confirmEdit) setConfirmEdit(null);
      else if (deleting) setDeleting(null);
      else setEditing(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing, deleting, confirmEdit, busy]);

  const openEdit = (log: StockLog) => {
    setEditing(log);
    setFormQty(String(log.quantity));
    setFormDate(getLogDate(log));
    setFormParty(log.party ?? '');
    setFormPic(log.pic ?? '');
    setFormNotes(type === 'MASUK' ? log.notes ?? '' : '');
    setFormError('');
    setActionError('');
  };

  const openDelete = (log: StockLog) => {
    setDeleting(log);
    setActionError('');
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setFormError('');

    const material = materialsById.get(editing.materialId);
    if (!material) {
      setFormError('Material ini sudah dihapus, sehingga transaksinya tidak dapat diubah.');
      return;
    }

    const qty = Number(formQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Jumlah harus lebih dari 0.');
      return;
    }
    if (!formDate) {
      setFormError(`${cfg.dateLabel} wajib diisi.`);
      return;
    }
    const party = formParty.trim();
    const pic = formPic.trim();
    if (!party) {
      setFormError(`${cfg.partyLabel} wajib diisi.`);
      return;
    }
    if (type === 'KELUAR' && !pic) {
      setFormError(`${cfg.picLabel} wajib diisi.`);
      return;
    }

    const oldDate = getLogDate(editing);
    const dateChanged = formDate !== oldDate;
    const oldQty = Number(editing.quantity);
    const delta = type === 'MASUK' ? qty - oldQty : oldQty - qty;
    const currentStock = Number(material.currentStock) || 0;
    const newStock = currentStock + delta;

    if (newStock < 0) {
      setFormError(
        `Perubahan ini membuat stok menjadi negatif (stok saat ini ${fmt(currentStock)} ${material.unit}).`
      );
      return;
    }

    const newPic = pic || '-';
    const newNotes =
      type === 'MASUK'
        ? formNotes.trim()
        : dateChanged
          ? withExitDate(editing.notes || '', formDate)
          : editing.notes || '';

    const unit = editing.materialUnit;
    const rows: DiffRow[] = [];
    if (qty !== oldQty) rows.push({ label: 'Jumlah', from: `${fmt(oldQty)} ${unit}`, to: `${fmt(qty)} ${unit}` });
    if (dateChanged) rows.push({ label: cfg.dateLabel, from: formatDate(oldDate), to: formatDate(formDate) });
    if (party !== (editing.party ?? '')) rows.push({ label: cfg.partyLabel, from: editing.party || '-', to: party });
    if (newPic !== (editing.pic || '-')) rows.push({ label: cfg.picLabel, from: editing.pic || '-', to: newPic });
    if (type === 'MASUK' && newNotes !== (editing.notes ?? '').trim()) {
      rows.push({ label: 'Keterangan', from: (editing.notes ?? '').trim() || '-', to: newNotes || '-' });
    }

    if (rows.length === 0) {
      setFormError('Belum ada perubahan yang dilakukan.');
      return;
    }

    setActionError('');
    setConfirmEdit({
      log: editing,
      changes: {
        quantity: qty,
        party,
        pic: newPic,
        notes: newNotes,
        date: type === 'MASUK' && dateChanged ? formDate : null,
      },
      rows,
      impact:
        delta !== 0
          ? { name: material.name, qcode: material.qcode, unit: material.unit, from: currentStock, to: newStock }
          : null,
    });
  };

  const runConfirmedEdit = async () => {
    if (!confirmEdit) return;
    setBusy(true);
    setActionError('');
    try {
      await onUpdateLog(confirmEdit.log, confirmEdit.changes);
      setConfirmEdit(null);
      setEditing(null);
    } catch (err: any) {
      setActionError(err?.message || 'Gagal menyimpan perubahan.');
    } finally {
      setBusy(false);
    }
  };

  const runConfirmedDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    setActionError('');
    try {
      await onDeleteLog(deleting);
      setDeleting(null);
    } catch (err: any) {
      setActionError(err?.message || 'Gagal menghapus data.');
    } finally {
      setBusy(false);
    }
  };

  const deleteMaterial = deleting ? materialsById.get(deleting.materialId) : undefined;
  const deleteImpact: StockImpact | null =
    deleting && deleteMaterial
      ? {
          name: deleteMaterial.name,
          qcode: deleteMaterial.qcode,
          unit: deleteMaterial.unit,
          from: Number(deleteMaterial.currentStock) || 0,
          to:
            (Number(deleteMaterial.currentStock) || 0) +
            (deleting.type === 'MASUK' ? -Number(deleting.quantity) : Number(deleting.quantity)),
        }
      : null;
  const deleteBlocked = !deleteMaterial || (deleteImpact ? deleteImpact.to < 0 : false);

  const visibleLogs = filtered.slice(0, visibleCount);

  const renderActions = (log: StockLog) => {
    const missing = !materialsById.has(log.materialId);
    const hint = missing ? 'Material sudah dihapus' : undefined;
    return (
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => openEdit(log)}
          disabled={missing}
          title={hint ?? 'Edit'}
          aria-label={`Edit ${log.materialName}`}
          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          Edit
        </button>
        <button
          type="button"
          onClick={() => openDelete(log)}
          disabled={missing}
          title={hint ?? 'Hapus'}
          aria-label={`Hapus ${log.materialName}`}
          className="h-9 px-3 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1.5 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          Hapus
        </button>
      </div>
    );
  };

  const renderDetail = (log: StockLog) => {
    const notes = type === 'MASUK' ? (log.notes || '').trim() : cleanNotes(log);
    return (
      <div className="space-y-0.5 text-[13px]">
        <p className="text-slate-800 dark:text-slate-200">
          <span className="text-slate-400 dark:text-slate-500">{cfg.partyLabel}: </span>
          {log.party || '-'}
        </p>
        <p className="text-slate-800 dark:text-slate-200">
          <span className="text-slate-400 dark:text-slate-500">{cfg.picLabel}: </span>
          {log.pic || '-'}
        </p>
        {notes && <p className="text-slate-500 dark:text-slate-400 line-clamp-2">{notes}</p>}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header halaman */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight lg:hidden">{cfg.title}</h2>
          <p className="text-sm text-[#475569] dark:text-[#9CA3AF]">{cfg.description}</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={onAdd}
            className={`inline-flex items-center gap-2 h-10 px-4 rounded-xl text-sm font-bold text-white transition-colors cursor-pointer whitespace-nowrap ${cfg.addBtn}`}
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            {cfg.addLabel}
          </button>
        )}
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: 'Total transaksi', value: fmt(stats.total) },
          { label: 'Bulan ini', value: fmt(stats.monthCount) },
          { label: 'Terakhir', value: stats.lastDate ? formatDate(stats.lastDate) : '-' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] px-4 py-3.5"
          >
            <p className="text-xs font-medium text-[#475569] dark:text-[#9CA3AF]">{item.label}</p>
            <p className="mt-1 font-display text-xl font-bold tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="flex flex-col lg:flex-row lg:items-end gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari QCODE, nama material, atau nama orang"
            aria-label="Cari transaksi"
            className={`${INPUT_CLASS} pl-10 !bg-white dark:!bg-[#111827]`}
          />
        </div>
        <div className="flex items-end gap-2">
          <div>
            <label htmlFor="tx-from" className="block text-xs font-medium text-[#475569] dark:text-[#9CA3AF] mb-1">
              Dari tanggal
            </label>
            <input
              id="tx-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className={`${INPUT_CLASS} !bg-white dark:!bg-[#111827] [color-scheme:light] dark:[color-scheme:dark]`}
            />
          </div>
          <div>
            <label htmlFor="tx-to" className="block text-xs font-medium text-[#475569] dark:text-[#9CA3AF] mb-1">
              Sampai tanggal
            </label>
            <input
              id="tx-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className={`${INPUT_CLASS} !bg-white dark:!bg-[#111827] [color-scheme:light] dark:[color-scheme:dark]`}
            />
          </div>
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setDateFrom('');
                setDateTo('');
              }}
              className="h-11 px-3.5 rounded-xl text-sm font-semibold text-[#1D4ED8] dark:text-[#3B82F6] hover:bg-slate-100 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Daftar */}
      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] py-14 text-center text-sm text-[#475569] dark:text-[#9CA3AF]">
          Memuat data...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] py-14 px-4 text-center">
          <p className="text-sm font-semibold">
            {hasFilter ? 'Tidak ada transaksi yang cocok' : `Belum ada data ${cfg.title.toLowerCase()}`}
          </p>
          <p className="mt-1 text-sm text-[#475569] dark:text-[#9CA3AF]">
            {hasFilter ? 'Coba ubah kata kunci atau rentang tanggal.' : 'Data akan muncul di sini setelah ada transaksi.'}
          </p>
        </div>
      ) : (
        <>
          {/* Tabel (layar sedang ke atas) */}
          <div className="hidden md:block rounded-2xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-[#475569] dark:text-[#9CA3AF] border-b border-[#E2E8F0] dark:border-[#374151]">
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Material</th>
                  <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Jumlah</th>
                  <th className="px-4 py-3 font-semibold whitespace-nowrap">Stok</th>
                  <th className="px-4 py-3 font-semibold">Keterangan</th>
                  {canEdit && <th className="px-4 py-3 font-semibold text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#374151]">
                {visibleLogs.map((log) => (
                  <tr key={log.id} className="align-top hover:bg-slate-50/70 dark:hover:bg-gray-800/40">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <p className="font-semibold">{formatDate(getLogDate(log))}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">dicatat {formatTime(log.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3.5 min-w-[200px]">
                      <p className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                        {log.materialqcode}
                      </p>
                      <p className="font-semibold leading-snug">{log.materialName}</p>
                    </td>
                    <td className={`px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap ${cfg.qtyText}`}>
                      {cfg.sign}
                      {fmt(log.quantity)} {log.materialUnit}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap tabular-nums text-slate-500 dark:text-slate-400">
                      {fmt(log.stockBefore)} → <span className="font-semibold text-slate-800 dark:text-slate-200">{fmt(log.stockAfter)}</span>
                    </td>
                    <td className="px-4 py-3.5 min-w-[220px]">{renderDetail(log)}</td>
                    {canEdit && <td className="px-4 py-3.5">{renderActions(log)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Kartu (HP) */}
          <div className="md:hidden space-y-3">
            {visibleLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-2xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                      {log.materialqcode}
                    </p>
                    <p className="font-semibold leading-snug">{log.materialName}</p>
                  </div>
                  <p className={`shrink-0 font-bold tabular-nums ${cfg.qtyText}`}>
                    {cfg.sign}
                    {fmt(log.quantity)} {log.materialUnit}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{formatDate(getLogDate(log))}</span>
                  <span className="tabular-nums">
                    Stok {fmt(log.stockBefore)} → {fmt(log.stockAfter)}
                  </span>
                </div>
                {renderDetail(log)}
                {canEdit && renderActions(log)}
              </div>
            ))}
          </div>

          <div className="flex flex-col items-center gap-2 pt-1">
            <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">
              Menampilkan {fmt(visibleLogs.length)} dari {fmt(filtered.length)} transaksi
            </p>
            {filtered.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="h-10 px-5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] text-sm font-semibold hover:bg-slate-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                Tampilkan lebih banyak
              </button>
            )}
          </div>
        </>
      )}

      {/* Dialog edit */}
      {editing && (
        <Modal labelledBy="edit-log-title" onClose={() => setEditing(null)}>
          <ModalHeader
            id="edit-log-title"
            title={`Edit ${cfg.title}`}
            subtitle="Perubahan akan diperiksa lagi sebelum disimpan"
            onClose={() => setEditing(null)}
          />
          <form onSubmit={handleEditSubmit} className="flex flex-col min-h-0">
            <div className="px-6 pb-5 space-y-4 overflow-y-auto">
              <MaterialSummary qcode={editing.materialqcode} name={editing.materialName} />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="edit-qty" className={LABEL_CLASS}>
                    Jumlah ({editing.materialUnit})
                  </label>
                  <input
                    id="edit-qty"
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={formQty}
                    onChange={(e) => setFormQty(e.target.value)}
                    className={`${INPUT_CLASS} font-semibold tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="edit-date" className={LABEL_CLASS}>
                    {cfg.dateLabel}
                  </label>
                  <input
                    id="edit-date"
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className={`${INPUT_CLASS} [color-scheme:light] dark:[color-scheme:dark]`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="edit-party" className={LABEL_CLASS}>
                    {cfg.partyLabel}
                  </label>
                  <input
                    id="edit-party"
                    type="text"
                    required
                    value={formParty}
                    onChange={(e) => setFormParty(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="edit-pic" className={LABEL_CLASS}>
                    {cfg.picLabel}
                  </label>
                  <input
                    id="edit-pic"
                    type="text"
                    required={type === 'KELUAR'}
                    value={formPic}
                    onChange={(e) => setFormPic(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {type === 'MASUK' && (
                <div>
                  <label htmlFor="edit-notes" className={LABEL_CLASS}>
                    Keterangan
                  </label>
                  <textarea
                    id="edit-notes"
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white resize-none transition focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl text-[13px] font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
                >
                  {formError}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-11 px-5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-11 px-6 rounded-xl text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 shadow-sm transition cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Pop up konfirmasi edit */}
      {confirmEdit && (
        <Modal
          labelledBy="confirm-edit-title"
          onClose={() => !busy && setConfirmEdit(null)}
          maxWidth="max-w-md"
          layer="z-[60]"
        >
          <ModalHeader
            id="confirm-edit-title"
            title="Periksa perubahan"
            subtitle="Pastikan data yang diubah sudah benar"
            onClose={() => !busy && setConfirmEdit(null)}
          />
          <div className="px-6 pb-5 space-y-4 overflow-y-auto">
            <MaterialSummary qcode={confirmEdit.log.materialqcode} name={confirmEdit.log.materialName} />

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 divide-y divide-slate-100 dark:divide-slate-800">
              {confirmEdit.rows.map((row) => (
                <div key={row.label} className="px-4 py-3 text-[13px]">
                  <p className="text-slate-500 dark:text-slate-400">{row.label}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-slate-400 line-through decoration-slate-300 dark:decoration-slate-600 break-words">
                      {row.from}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-slate-900 dark:text-white break-words">{row.to}</span>
                  </p>
                </div>
              ))}
            </div>

            {confirmEdit.impact && <StockImpactBox impact={confirmEdit.impact} />}

            {actionError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl text-[13px] font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
              >
                {actionError}
              </div>
            )}
          </div>
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmEdit(null)}
              disabled={busy}
              className="h-11 px-5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-40 cursor-pointer"
            >
              Periksa lagi
            </button>
            <button
              type="button"
              onClick={runConfirmedEdit}
              disabled={busy}
              className="h-11 px-6 rounded-xl text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Menyimpan...' : 'Ya, simpan perubahan'}
            </button>
          </div>
        </Modal>
      )}

      {/* Pop up konfirmasi hapus */}
      {deleting && (
        <Modal
          labelledBy="confirm-delete-title"
          onClose={() => !busy && setDeleting(null)}
          maxWidth="max-w-md"
          layer="z-[60]"
        >
          <ModalHeader
            id="confirm-delete-title"
            title={`Hapus data ${cfg.title.toLowerCase()}?`}
            subtitle="Data yang dihapus tidak dapat dikembalikan"
            onClose={() => !busy && setDeleting(null)}
          />
          <div className="px-6 pb-5 space-y-4 overflow-y-auto">
            <MaterialSummary qcode={deleting.materialqcode} name={deleting.materialName} />

            <dl className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 divide-y divide-slate-100 dark:divide-slate-800 text-[13px]">
              {[
                { label: cfg.dateLabel, value: formatDate(getLogDate(deleting)) },
                { label: 'Jumlah', value: `${cfg.sign}${fmt(deleting.quantity)} ${deleting.materialUnit}` },
                { label: cfg.partyLabel, value: deleting.party || '-' },
                { label: cfg.picLabel, value: deleting.pic || '-' },
              ].map((row) => (
                <div key={row.label} className="px-4 py-2.5 flex items-start justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">{row.label}</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white text-right break-words">{row.value}</dd>
                </div>
              ))}
            </dl>

            {deleteImpact && <StockImpactBox impact={deleteImpact} />}

            {deleteBlocked && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl text-[13px] font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
              >
                {deleteMaterial
                  ? 'Data ini tidak dapat dihapus karena stok material akan menjadi negatif.'
                  : 'Material ini sudah dihapus, sehingga transaksinya tidak dapat dihapus.'}
              </div>
            )}

            {actionError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl text-[13px] font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
              >
                {actionError}
              </div>
            )}
          </div>
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDeleting(null)}
              disabled={busy}
              className="h-11 px-5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-40 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={runConfirmedDelete}
              disabled={busy || deleteBlocked}
              className="h-11 px-6 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {busy ? 'Menghapus...' : 'Ya, hapus data'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}