import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Info,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Material, StockLog, TransactionType } from '../types/warehouse';
import { PageInfoModal } from './PageInfoModal';

export interface StockLogChanges {
  quantity: number;
  party: string;
  pic: string;
  notes: string;
  date: string | null;
  // Hanya diisi bila diubah. Mengubah catatan transaksi ini, bukan data master material.
  materialqcode?: string;
  materialName?: string;
}

interface MaterialTransactionsViewProps {
  type: Extract<TransactionType, 'MASUK' | 'KELUAR'>;
  logs: StockLog[];
  materials: Material[];
  isLoading?: boolean;
  canEdit: boolean;
  canExport?: boolean;
  onAdd: () => void;
  onUpdateLog: (log: StockLog, changes: StockLogChanges) => Promise<void>;
  onDeleteLog: (log: StockLog) => Promise<void>;
  onDeleteAllLogs?: () => Promise<BulkDeleteResult>;
  onNavigateToMaster?: () => void;
}

export interface BulkDeleteResult {
  deleted: number;
  failed: { id: string; message: string }[];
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
  operationText: string;
}

const PAGE_SIZE = 25;
const EXIT_DATE_RE = /Tanggal Keluar:\s*(\d{4}-\d{2}-\d{2})/;

const LABEL_CLASS = 'block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1';
const INPUT_CLASS =
  'w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 text-[13px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/15';

const LOCKED_INPUT_CLASS =
  '!bg-slate-100 dark:!bg-slate-800/30 !text-slate-500 dark:!text-slate-400 cursor-not-allowed focus:!ring-0 focus:!border-slate-200 dark:focus:!border-slate-700/70';

const pad = (n: number) => String(n).padStart(2, '0');
const toDateInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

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
    slug: 'material-masuk',
    description: 'Riwayat material masuk ke gudang.',
    addLabel: 'Tambah Masuk',
    dateLabel: 'Tanggal masuk',
    partyLabel: 'Sumber',
    picLabel: 'PIC',
    sign: '+',
    addBtn: 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500',
    qtyText: 'text-emerald-700 dark:text-emerald-400',
  },
  KELUAR: {
    title: 'Material Keluar',
    slug: 'material-keluar',
    description: 'Riwayat material keluar dari gudang.',
    addLabel: 'Catat Keluar',
    dateLabel: 'Tanggal keluar',
    partyLabel: 'Pengambil',
    picLabel: 'Area Penggunaan',
    sign: '-',
    addBtn: 'bg-[#C2410C] hover:bg-[#9A3412]',
    qtyText: 'text-orange-700 dark:text-orange-400',
  },
} as const;

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatStockOperation(
  txType: TransactionType,
  currentStock: number,
  quantity: number,
  unit: string
): string {
  const opSign = txType === 'MASUK' ? '+' : '-';
  return `${fmt(currentStock)} ${opSign} ${fmt(quantity)} ${unit}`.trim();
}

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

function ModalHeader({
  id,
  title,
  subtitle,
  onClose,
}: {
  id: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
      <div>
        <h2 id={id} className="font-display text-base font-bold leading-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup"
        className="w-8 h-8 -mr-1.5 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function MaterialSummary({ qcode, name }: { qcode: string; name: string }) {
  return (
    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/50 px-3.5 py-2.5">
      <p className="text-[11px] font-mono font-semibold tracking-wide text-slate-500 dark:text-slate-400">
        {qcode}
      </p>
      <p className="mt-0.5 text-sm font-semibold leading-snug text-slate-900 dark:text-white">{name}</p>
    </div>
  );
}

function StockImpactBox({ impact }: { impact: StockImpact }) {
  const negative = impact.to < 0;
  return (
    <div
      className={`rounded-xl border px-3.5 py-2.5 text-xs ${
        negative
          ? 'bg-red-50 border-red-100 dark:bg-red-950/40 dark:border-red-900/60'
          : 'bg-slate-50 border-slate-200/70 dark:bg-slate-800/50 dark:border-slate-700/50'
      }`}
    >
      <p className="text-slate-500 dark:text-slate-400">Perubahan stok material</p>
      <p className="mt-1 flex flex-wrap items-center gap-1.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
        <span>{impact.operationText}</span>
        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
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
  canExport = true,
  onAdd,
  onUpdateLog,
  onDeleteLog,
  onDeleteAllLogs,
  onNavigateToMaster,
}: MaterialTransactionsViewProps) {
  const cfg = TYPE_CONFIG[type];
  // Istilah stok: Stok Awal -> Stok Ditambah/Dikeluarkan -> Stok Akhir
  const addedLabel = type === 'MASUK' ? 'Stok Ditambah' : 'Stok Dikeluarkan';
  // Pada Material Masuk, Sumber dan PIC dikunci (tidak bisa diubah dari form edit).
  const partyPicLocked = type === 'MASUK';
  // Pada Material Keluar, QCODE dan Nama Material dikunci.
  const identityLocked = type === 'KELUAR';

  const [query, setQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [detailLog, setDetailLog] = useState<StockLog | null>(null);

  const [editing, setEditing] = useState<StockLog | null>(null);
  const [formQty, setFormQty] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formParty, setFormParty] = useState('');
  const [formPic, setFormPic] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formQcode, setFormQcode] = useState('');
  const [formName, setFormName] = useState('');
  const [formError, setFormError] = useState('');

  const [confirmEdit, setConfirmEdit] = useState<{
    log: StockLog;
    changes: StockLogChanges;
    rows: DiffRow[];
    impact: StockImpact | null;
  } | null>(null);
  const [deleting, setDeleting] = useState<StockLog | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkConfirmText, setBulkConfirmText] = useState('');
  const [bulkMessage, setBulkMessage] = useState('');

  const materialsById = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);

  // Material yang stoknya habis (0) atau sudah dihapus tidak ditampilkan di halaman
  // Material Masuk dan Material Keluar. Riwayatnya hanya ada di Material Habis dan Logbook.
  const typeLogs = useMemo(
    () =>
      logs
        .filter((l) => {
          if (l.type !== type) return false;
          const material = materialsById.get(l.materialId);
          return Boolean(material) && Number(material?.currentStock) > 0;
        })
        .sort((a, b) => {
          const byDate = getLogDate(b).localeCompare(getLogDate(a));
          return byDate !== 0 ? byDate : String(b.createdAt).localeCompare(String(a.createdAt));
        }),
    [logs, type, materialsById]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return typeLogs.filter((l) => {
      if (l.type !== type) return false;
      const date = getLogDate(l);
      if (dateFrom && date < dateFrom) return false;
      if (dateTo && date > dateTo) return false;
      if (!q) return true;
      return [l.materialqcode, l.materialName, l.party, l.pic, cleanNotes(l), l.notes]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [typeLogs, type, query, dateFrom, dateTo]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, dateFrom, dateTo, type]);

  useEffect(() => {
    setDownloadMenuOpen(false);
    setInfoOpen(false);
  }, [type]);

  const stats = useMemo(() => {
    const thisMonth = toDateInput(new Date()).slice(0, 7);
    return {
      total: typeLogs.length,
      monthCount: typeLogs.filter((l) => getLogDate(l).startsWith(thisMonth)).length,
      lastDate: typeLogs[0] ? getLogDate(typeLogs[0]) : '',
    };
  }, [typeLogs]);

  const hasFilter = Boolean(query || dateFrom || dateTo);

  const handleDownloadCsv = () => {
    const rowsToExport = filtered.filter((l) => l.type === type);
    if (rowsToExport.length === 0) return;

    const headers = [
      'Jenis',
      cfg.dateLabel,
      'QCODE',
      'Nama Material',
      'Stok Awal',
      addedLabel,
      'Stok Akhir',
      'Satuan',
      cfg.partyLabel,
      cfg.picLabel,
      type === 'MASUK' ? 'Keterangan' : 'Penggunaan',
    ];

    const csvLines = [
      headers.join(','),
      ...rowsToExport.map((log) => {
        const notes = type === 'MASUK' ? (log.notes || '').trim() : cleanNotes(log);
        const cells = [
          cfg.title,
          getLogDate(log) || '-',
          log.materialqcode,
          log.materialName,
          log.stockBefore,
          `${cfg.sign}${log.quantity}`,
          log.stockAfter,
          log.materialUnit,
          log.party || '-',
          log.pic || '-',
          notes || '-',
        ];
        return cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',');
      }),
    ];

    
const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
  type: 'text/csv;charset=utf-8;'
});

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-${cfg.slug}-${toDateInput(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadMenuOpen(false);
  };

  const handleDownloadPdf = () => {
    const rowsToExport = filtered.filter((l) => l.type === type);
    if (rowsToExport.length === 0) return;

    const printWindow = window.open('', '_blank', 'width=960,height=680');
    if (!printWindow) {
      window.alert('Izinkan pop-up browser untuk mengunduh PDF.');
      return;
    }

    const tableRows = rowsToExport
      .map((log) => {
        const notes = type === 'MASUK' ? (log.notes || '').trim() : cleanNotes(log);
        return `
          <tr>
            <td>${escapeHtml(formatDate(getLogDate(log)))}</td>
            <td style="font-family:monospace;">${escapeHtml(log.materialqcode)}</td>
            <td>${escapeHtml(log.materialName)}</td>
            <td style="text-align:center;">${fmt(log.stockBefore)} ${escapeHtml(log.materialUnit)}</td>
            <td style="text-align:center;font-weight:700;">${cfg.sign}${fmt(log.quantity)} ${escapeHtml(log.materialUnit)}</td>
            <td style="text-align:center;font-weight:700;">${fmt(log.stockAfter)} ${escapeHtml(log.materialUnit)}</td>
            <td>${escapeHtml(log.party || '-')}</td>
            <td>${escapeHtml(log.pic || '-')}</td>
            <td>${escapeHtml(notes || '-')}</td>
          </tr>
        `;
      })
      .join('');

    printWindow.document.write(`
      <!doctype html>
      <html lang="id">
      <head>
        <meta charset="utf-8" />
        <title>Laporan ${escapeHtml(cfg.title)}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; font-size: 12px; }
          h1 { margin: 0 0 4px; font-size: 18px; }
          p.meta { margin: 0 0 16px; color: #475569; font-size: 11px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
          th { background: #f1f5f9; text-align: left; font-size: 11px; }
          @media print { body { margin: 12px; } }
        </style>
      </head>
      <body>
        <h1>Laporan Khusus ${escapeHtml(cfg.title)}</h1>
        <p class="meta">Dicetak: ${escapeHtml(new Date().toLocaleString('id-ID'))} · Total baris: ${rowsToExport.length} (hanya ${escapeHtml(cfg.title)})</p>
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>QCODE</th>
              <th>Material</th>
              <th style="text-align:center;">Stok Awal</th>
              <th style="text-align:center;">${escapeHtml(addedLabel)}</th>
              <th style="text-align:center;">Stok Akhir</th>
              <th>${escapeHtml(cfg.partyLabel)}</th>
              <th>${escapeHtml(cfg.picLabel)}</th>
              <th>${type === 'MASUK' ? 'Keterangan' : 'Penggunaan'}</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 200);
    setDownloadMenuOpen(false);
  };

  useEffect(() => {
    if (!editing && !deleting && !confirmEdit && !bulkOpen && !detailLog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return;
      if (confirmEdit) setConfirmEdit(null);
      else if (bulkOpen) setBulkOpen(false);
      else if (deleting) setDeleting(null);
      else if (editing) setEditing(null);
      else setDetailLog(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editing, deleting, confirmEdit, bulkOpen, detailLog, busy]);

  const openEdit = (log: StockLog) => {
    setEditing(log);
    setFormQty(String(log.quantity));
    setFormDate(getLogDate(log));
    setFormQcode(log.materialqcode ?? '');
    setFormName(log.materialName ?? '');
    setFormParty(log.party ?? '');
    setFormPic(log.pic ?? '');
    setFormNotes(type === 'MASUK' ? log.notes ?? '' : cleanNotes(log));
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
    const newQcode = identityLocked
      ? (editing.materialqcode ?? '').trim()
      : formQcode.trim().toUpperCase();
    const newName = identityLocked ? (editing.materialName ?? '').trim() : formName.trim();
    if (!identityLocked && !newQcode) {
      setFormError('QCODE wajib diisi.');
      return;
    }
    if (!identityLocked && !newName) {
      setFormError('Nama material wajib diisi.');
      return;
    }
    const qcodeChanged = newQcode !== (editing.materialqcode ?? '').trim();
    const nameChanged = newName !== (editing.materialName ?? '').trim();

    const party = formParty.trim();
    const pic = formPic.trim();
    if (!partyPicLocked && !party) {
      setFormError(`${cfg.partyLabel} wajib diisi.`);
      return;
    }
    if (!partyPicLocked && type === 'KELUAR' && !pic) {
      setFormError(`${cfg.picLabel} wajib diisi.`);
      return;
    }

    const oldDate = getLogDate(editing);
    const dateChanged = formDate !== oldDate;
    const oldQty = Number(editing.quantity);
    const qtyDiff = Math.abs(qty - oldQty);
    const delta = type === 'MASUK' ? qty - oldQty : oldQty - qty;
    const currentStock = Number(material.currentStock) || 0;
    const newStock = currentStock + delta;

    if (newStock < 0) {
      setFormError(
        `Perubahan ini membuat stok menjadi negatif (stok saat ini ${fmt(currentStock)} ${material.unit}).`
      );
      return;
    }

    const newPic = partyPicLocked ? editing.pic || '-' : pic || '-';
    const usageText = formNotes.trim();
    const hadExitDate = EXIT_DATE_RE.test(editing.notes || '');
    const newNotes =
      type === 'MASUK'
        ? usageText
        : hadExitDate || dateChanged
          ? withExitDate(usageText, formDate)
          : usageText;

    const unit = editing.materialUnit;
    const rows: DiffRow[] = [];
    if (qcodeChanged) {
      rows.push({ label: 'QCODE', from: editing.materialqcode || '-', to: newQcode });
    }
    if (nameChanged) {
      rows.push({ label: 'Nama Material', from: editing.materialName || '-', to: newName });
    }
    if (qty !== oldQty) {
      rows.push({ label: 'Jumlah', from: `${fmt(oldQty)} ${unit}`, to: `${fmt(qty)} ${unit}` });
    }
    if (dateChanged) {
      rows.push({ label: cfg.dateLabel, from: formatDate(oldDate), to: formatDate(formDate) });
    }
    if (!partyPicLocked && party !== (editing.party ?? '')) {
      rows.push({ label: cfg.partyLabel, from: editing.party || '-', to: party });
    }
    if (!partyPicLocked && newPic !== (editing.pic || '-')) {
      rows.push({ label: cfg.picLabel, from: editing.pic || '-', to: newPic });
    }
    if (type === 'MASUK' && newNotes !== (editing.notes ?? '').trim()) {
      rows.push({ label: 'Keterangan', from: (editing.notes ?? '').trim() || '-', to: newNotes || '-' });
    }
    if (type === 'KELUAR' && usageText !== cleanNotes(editing)) {
      rows.push({ label: 'Penggunaan', from: cleanNotes(editing) || '-', to: usageText || '-' });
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
        ...(qcodeChanged ? { materialqcode: newQcode } : {}),
        ...(nameChanged ? { materialName: newName } : {}),
      },
      rows,
      impact:
        delta !== 0
          ? {
              name: material.name,
              qcode: material.qcode,
              unit: material.unit,
              from: currentStock,
              to: newStock,
              operationText: formatStockOperation(
                delta > 0 ? 'MASUK' : 'KELUAR',
                currentStock,
                qtyDiff,
                material.unit
              ),
            }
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

  const openBulkDelete = () => {
    setBulkConfirmText('');
    setBulkMessage('');
    setBulkOpen(true);
  };

  const runBulkDelete = async () => {
    if (!onDeleteAllLogs) return;
    setBusy(true);
    setBulkMessage('');
    try {
      const result = await onDeleteAllLogs();
      if (result.failed.length === 0) {
        setBulkOpen(false);
      } else {
        const reasons = Array.from(new Set(result.failed.map((f) => f.message))).slice(0, 2);
        setBulkConfirmText('');
        setBulkMessage(
          `${result.deleted} data terhapus, ${result.failed.length} data gagal dihapus. ${reasons.join(' | ')}`
        );
      }
    } catch (err: any) {
      setBulkMessage(err?.message || 'Gagal menghapus riwayat.');
    } finally {
      setBusy(false);
    }
  };

  const deleteMaterial = deleting ? materialsById.get(deleting.materialId) : undefined;
  const deleteImpact: StockImpact | null =
    deleting && deleteMaterial
      ? (() => {
          const currentStock = Number(deleteMaterial.currentStock) || 0;
          const qty = Number(deleting.quantity) || 0;
          const nextStock =
            deleting.type === 'MASUK' ? currentStock - qty : currentStock + qty;
          return {
            name: deleteMaterial.name,
            qcode: deleteMaterial.qcode,
            unit: deleteMaterial.unit,
            from: currentStock,
            to: nextStock,
            operationText: formatStockOperation(
              deleting.type === 'MASUK' ? 'KELUAR' : 'MASUK',
              currentStock,
              qty,
              deleteMaterial.unit
            ),
          };
        })()
      : null;
  const deleteBlocked = !deleteMaterial || (deleteImpact ? deleteImpact.to < 0 : false);

  const visibleLogs = filtered.slice(0, visibleCount);

  const renderMaterialIdentity = (log: StockLog, size: 'table' | 'card') => {
    const qcodeCls =
      size === 'table'
        ? 'font-mono text-sm font-bold text-ink'
        : 'font-mono text-sm font-bold tracking-wide text-ink';
    const nameCls =
      size === 'table'
        ? 'mt-0.5 font-normal text-ink break-words'
        : 'mt-0.5 text-base font-normal leading-snug text-ink break-words';
    return (
      <div>
        <p className={qcodeCls}>{log.materialqcode || '-'}</p>
        <p className={nameCls}>{log.materialName || '-'}</p>
      </div>
    );
  };

  const renderActions = (log: StockLog, align: 'center' | 'end' | 'stretch' = 'end') => {
    const missing = !materialsById.has(log.materialId);
    const hint = missing ? 'Material sudah dihapus' : undefined;
    const stretch = align === 'stretch';
    const stacked = align === 'center';
    const btnSize = stretch
      ? 'flex-1 justify-center min-h-[38px] px-3'
      : stacked
        ? 'h-8 w-full justify-center px-3'
        : 'h-8 px-3';
    return (
      <div
        className={
          stacked
            ? 'mx-auto flex w-full max-w-[6.5rem] flex-col gap-1.5'
            : `flex items-center gap-2 ${align === 'end' ? 'justify-end' : ''}`
        }
      >
        <button
          type="button"
          onClick={() => openEdit(log)}
          disabled={missing}
          title={hint ?? 'Edit'}
          aria-label={`Edit ${log.materialName}`}
          className={`${btnSize} rounded-lg border border-line text-xs font-bold text-ink-soft hover:bg-surface-2 hover:text-ink inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer`}
        >
          <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Edit
        </button>
        <button
          type="button"
          onClick={() => openDelete(log)}
          disabled={missing}
          title={hint ?? 'Hapus'}
          aria-label={`Hapus ${log.materialName}`}
          className={`${btnSize} rounded-lg border border-out/40 text-xs font-bold text-out hover:bg-out-soft inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer`}
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Hapus
        </button>
      </div>
    );
  };

  const renderMaterialSummaryLines = (log: StockLog) => {
    return (
      <div className="grid grid-cols-3 divide-x divide-line rounded-xl bg-surface-2 border border-line py-2.5 text-center">
        <div className="px-2">
          <span className="block text-[11px] text-ink-soft">Stok Awal</span>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-ink">
            {fmt(log.stockBefore)}{' '}
            <span className="font-sans text-[11px] font-normal text-ink-soft">{log.materialUnit}</span>
          </p>
        </div>
        <div className="px-2">
          <span className="block text-[11px] text-ink-soft">{addedLabel}</span>
          <p className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${cfg.qtyText}`}>
            {cfg.sign}
            {fmt(log.quantity)}{' '}
            <span className="font-sans text-[11px] font-normal text-ink-soft">{log.materialUnit}</span>
          </p>
        </div>
        <div className="px-2">
          <span className="block text-[11px] text-ink-soft">Stok Akhir</span>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-ink">
            {fmt(log.stockAfter)}{' '}
            <span className="font-sans text-[11px] font-normal text-ink-soft">{log.materialUnit}</span>
          </p>
        </div>
      </div>
    );
  };

  const renderKeteranganPopupButton = (log: StockLog, fullWidth = false) => {
    const isKeluar = type === 'KELUAR';
    return (
      <button
        type="button"
        onClick={() => setDetailLog(log)}
        title={
          isKeluar
            ? 'Klik untuk melihat detail pengambil, area, dan penggunaan'
            : 'Klik untuk melihat detail sumber, PIC, dan keterangan'
        }
        className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
          fullWidth ? 'w-full' : ''
        } ${
          isKeluar
            ? 'border-orange-200/90 bg-orange-50/70 text-orange-700 hover:bg-orange-100/80 dark:border-orange-800/70 dark:bg-orange-950/40 dark:text-orange-400 dark:hover:bg-orange-950/70'
            : 'border-emerald-200/90 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/80 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:hover:bg-emerald-950/70'
        }`}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{isKeluar ? 'Lihat Keterangan' : 'Detail Keterangan'}</span>
      </button>
    );
  };

  // "Penggunaan" hanya relevan untuk Material Keluar
  const detailUsageText = detailLog && detailLog.type === 'KELUAR' ? cleanNotes(detailLog) : '';

  const detailMaterial = detailLog ? materialsById.get(detailLog.materialId) : undefined;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-base font-bold tracking-tight lg:hidden">{cfg.title}</h2>
          <div className="flex items-center gap-1.5">
            <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">{cfg.description}</p>
            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              title={`Lihat informasi halaman ${cfg.title}`}
              aria-label={`Informasi halaman ${cfg.title}`}
              className="inline-flex items-center justify-center w-5 h-5 rounded-full text-slate-400 hover:text-[#1D4ED8] dark:hover:text-[#3B82F6] hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <div className="relative">
              <button
                type="button"
                disabled={filtered.length === 0}
                onClick={() => setDownloadMenuOpen((prev) => !prev)}
                title={`Unduh data khusus ${cfg.title}`}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Download {cfg.title}</span>
              </button>

              {downloadMenuOpen && filtered.length > 0 && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-slate-900 shadow-lg py-1 z-20">
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Excel / CSV (.csv)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                    <span>Cetak / PDF</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {canEdit && onDeleteAllLogs && (
            <button
              type="button"
              disabled={logs.length === 0}
              onClick={openBulkDelete}
              title="Hapus semua riwayat Material Masuk dan Keluar (ujicoba)"
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Hapus Semua Riwayat</span>
            </button>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={onAdd}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap ${cfg.addBtn}`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {cfg.addLabel}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {[
          { label: 'Total', value: fmt(stats.total) },
          { label: 'Bulan ini', value: fmt(stats.monthCount) },
          { label: 'Terakhir', value: stats.lastDate ? formatDate(stats.lastDate) : '-' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] px-3.5 py-2.5"
          >
            <p className="text-[11px] font-medium text-[#475569] dark:text-[#9CA3AF]">{item.label}</p>
            <p className="mt-0.5 font-display text-base font-bold tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end gap-2">
        <div className="relative flex-1">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari QCODE, nama material, pengambil, atau penggunaan"
            aria-label="Cari transaksi"
            className={`${INPUT_CLASS} pl-8 !bg-white dark:!bg-[#111827]`}
          />
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="tx-from" className="block text-[11px] font-medium text-[#475569] dark:text-[#9CA3AF] mb-0.5">
              Dari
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
            <label htmlFor="tx-to" className="block text-[11px] font-medium text-[#475569] dark:text-[#9CA3AF] mb-0.5">
              Sampai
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
              className="h-9 px-3 rounded-lg text-xs font-semibold text-[#1D4ED8] dark:text-[#3B82F6] hover:bg-slate-100 dark:hover:bg-gray-800 cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] py-10 text-center text-xs text-[#475569] dark:text-[#9CA3AF]">
          Memuat data...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#111827] py-10 px-4 text-center">
          <p className="text-xs font-semibold">
            {hasFilter ? 'Tidak ada transaksi yang cocok' : `Belum ada data ${cfg.title.toLowerCase()}`}
          </p>
          <p className="mt-1 text-xs text-[#475569] dark:text-[#9CA3AF]">
            {hasFilter
              ? 'Coba ubah kata kunci atau rentang tanggal.'
              : 'Data akan muncul di sini setelah ada transaksi.'}
          </p>
        </div>
      ) : (
        <>
          <div className="hidden md:block rounded-2xl bg-surface border border-line overflow-hidden">
            <div className="scroll-modern overflow-x-auto">
              <table className="w-full min-w-[920px] table-fixed border-collapse">
                <colgroup>
                  <col className="w-56" />
                  <col className="w-28" />
                  <col className="w-36" />
                  <col className="w-28" />
                  <col className="w-24" />
                  <col className="w-40" />
                  {canEdit && <col className="w-32" />}
                </colgroup>
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-xs font-semibold text-ink-soft divide-x divide-line/40">
                    <th className="py-3 px-3 text-center">QCODE / Nama Material</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Stok Awal</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">
                      {addedLabel}
                    </th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Stok Akhir</th>
                    <th className="py-3 px-3 text-center">UoM</th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">Keterangan</th>
                    {canEdit && <th className="py-3 px-3 text-center">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-sm">
                  {visibleLogs.map((log) => (
                    <tr key={log.id} className="align-middle hover:bg-surface-2 transition-colors divide-x divide-line/40">
                      <td className="py-3 px-3 text-left">{renderMaterialIdentity(log, 'table')}</td>
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono font-semibold tabular-nums text-ink">
                        {fmt(log.stockBefore)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <p className={`font-mono font-bold tabular-nums whitespace-nowrap ${cfg.qtyText}`}>
                          {cfg.sign}
                          {fmt(log.quantity)}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-ink-soft">
                          {formatDate(getLogDate(log))}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap font-mono font-bold tabular-nums text-ink">
                        {fmt(log.stockAfter)}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-xs font-semibold text-ink-soft">
                        {log.materialUnit || '-'}
                      </td>
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        {renderKeteranganPopupButton(log)}
                      </td>
                      {canEdit && <td className="py-3 px-3">{renderActions(log, 'center')}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-3">
            {visibleLogs.map((log) => (
              <article
                key={log.id}
                className="p-4 rounded-2xl bg-surface border border-line flex flex-col gap-3.5"
              >
                <div>
                  {renderMaterialIdentity(log, 'card')}
                  <p className="mt-1 text-xs font-semibold text-ink-soft">
                    {formatDate(getLogDate(log))}
                  </p>
                </div>
                {renderMaterialSummaryLines(log)}
                {renderKeteranganPopupButton(log, true)}
                {canEdit && renderActions(log, 'stretch')}
              </article>
            ))}
          </div>

          <div className="flex flex-col items-center gap-1.5 pt-0.5">
            <p className="text-xs font-medium text-ink-soft tabular-nums">
              Menampilkan {fmt(visibleLogs.length)} dari {fmt(filtered.length)} transaksi
            </p>
            {filtered.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="min-h-[36px] px-4 rounded-lg border border-line bg-surface text-xs font-bold hover:bg-surface-2 transition-colors cursor-pointer"
              >
                Tampilkan lebih banyak
              </button>
            )}
          </div>
        </>
      )}

      {detailLog && (
        <Modal
          labelledBy="log-keterangan-detail-title"
          onClose={() => setDetailLog(null)}
          maxWidth="max-w-md"
          layer="z-50"
        >
          <ModalHeader
            id="log-keterangan-detail-title"
            title={
              detailLog.type === 'KELUAR'
                ? 'Detail Keterangan Material Keluar'
                : 'Detail Keterangan Material Masuk'
            }
            subtitle={`Tanggal: ${formatDate(getLogDate(detailLog))}`}
            onClose={() => setDetailLog(null)}
          />
          <div className="scroll-modern px-5 pb-4 space-y-3 overflow-y-auto text-xs">
            <MaterialSummary qcode={detailLog.materialqcode} name={detailLog.materialName} />

            {detailMaterial?.description && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/50 px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Deskripsi Material
                </p>
                <p className="mt-0.5 text-slate-700 dark:text-slate-200 leading-relaxed break-words">
                  {detailMaterial.description}
                </p>
              </div>
            )}

            <dl className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 divide-y divide-slate-100 dark:divide-slate-800">
              <div className="px-3.5 py-2.5 flex items-start justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400 shrink-0">
                  {detailLog.type === 'KELUAR' ? 'Pengambil' : 'Sumber'}
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white text-right break-words">
                  {detailLog.party || '-'}
                </dd>
              </div>

              <div className="px-3.5 py-2.5 flex items-start justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400 shrink-0">
                  {detailLog.type === 'KELUAR' ? 'Area Penggunaan' : 'PIC'}
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-white text-right break-words">
                  {detailLog.pic || '-'}
                </dd>
              </div>

              {detailLog.type === 'KELUAR' && (
                <div className="px-3.5 py-2.5 flex items-start justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">Penggunaan</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white text-right break-words">
                    {detailUsageText || '-'}
                  </dd>
                </div>
              )}

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400 shrink-0">Stok Awal</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white text-right">
                  {fmt(detailLog.stockBefore)} {detailLog.materialUnit}
                </dd>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400 shrink-0">
                  {detailLog.type === 'KELUAR' ? 'Stok Dikeluarkan' : 'Stok Ditambah'}
                </dt>
                <dd
                  className={`font-mono font-bold tabular-nums text-right ${
                    TYPE_CONFIG[detailLog.type].qtyText
                  }`}
                >
                  {TYPE_CONFIG[detailLog.type].sign}
                  {fmt(detailLog.quantity)} {detailLog.materialUnit}
                </dd>
              </div>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400 shrink-0">Stok Akhir</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white text-right">
                  {fmt(detailLog.stockAfter)} {detailLog.materialUnit}
                </dd>
              </div>
            </dl>
          </div>
          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDetailLog(null)}
              className="h-9 px-4 rounded-lg text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 shadow-sm transition cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </Modal>
      )}

      <PageInfoModal
        variant={infoOpen ? type : null}
        onClose={() => setInfoOpen(false)}
        onGoToMaster={onNavigateToMaster}
      />

      {editing && (
        <Modal labelledBy="edit-log-title" onClose={() => setEditing(null)} maxWidth="max-w-xl">
          <ModalHeader
            id="edit-log-title"
            title={`Edit ${cfg.title}`}
            subtitle="Perubahan akan diperiksa lagi sebelum disimpan"
            onClose={() => setEditing(null)}
          />
          <form onSubmit={handleEditSubmit} className="flex flex-col min-h-0">
            <div className="scroll-modern px-5 pb-4 space-y-3 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-qcode" className={`${LABEL_CLASS} flex items-center gap-1`}>
                    QCODE
                    {identityLocked && <Lock className="w-3 h-3" aria-label="Dikunci" />}
                  </label>
                  <input
                    id="edit-qcode"
                    type="text"
                    required={!identityLocked}
                    readOnly={identityLocked}
                    aria-readonly={identityLocked}
                    title={identityLocked ? 'Dikunci, tidak dapat diubah' : undefined}
                    autoComplete="off"
                    value={formQcode}
                    onChange={(e) => setFormQcode(e.target.value)}
                    className={`${INPUT_CLASS} font-mono font-semibold uppercase ${identityLocked ? LOCKED_INPUT_CLASS : ''}`}
                  />
                </div>
                <div>
                  <label htmlFor="edit-name" className={`${LABEL_CLASS} flex items-center gap-1`}>
                    Nama Material
                    {identityLocked && <Lock className="w-3 h-3" aria-label="Dikunci" />}
                  </label>
                  <input
                    id="edit-name"
                    type="text"
                    required={!identityLocked}
                    readOnly={identityLocked}
                    aria-readonly={identityLocked}
                    title={identityLocked ? 'Dikunci, tidak dapat diubah' : undefined}
                    autoComplete="off"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className={`${INPUT_CLASS} ${identityLocked ? LOCKED_INPUT_CLASS : ''}`}
                  />
                </div>
              </div>
              {!identityLocked && (
                <p className="-mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  Perubahan QCODE dan nama hanya berlaku pada catatan transaksi ini. Data master dan stok material tidak berubah.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-party" className={`${LABEL_CLASS} flex items-center gap-1`}>
                    {cfg.partyLabel}
                    {partyPicLocked && <Lock className="w-3 h-3" aria-label="Dikunci" />}
                  </label>
                  <input
                    id="edit-party"
                    type="text"
                    required={!partyPicLocked}
                    readOnly={partyPicLocked}
                    aria-readonly={partyPicLocked}
                    title={partyPicLocked ? 'Dikunci, tidak dapat diubah' : undefined}
                    value={formParty}
                    onChange={(e) => setFormParty(e.target.value)}
                    className={`${INPUT_CLASS} ${partyPicLocked ? LOCKED_INPUT_CLASS : ''}`}
                  />
                </div>
                <div>
                  <label htmlFor="edit-pic" className={`${LABEL_CLASS} flex items-center gap-1`}>
                    {cfg.picLabel}
                    {partyPicLocked && <Lock className="w-3 h-3" aria-label="Dikunci" />}
                  </label>
                  <input
                    id="edit-pic"
                    type="text"
                    required={!partyPicLocked && type === 'KELUAR'}
                    readOnly={partyPicLocked}
                    aria-readonly={partyPicLocked}
                    title={partyPicLocked ? 'Dikunci, tidak dapat diubah' : undefined}
                    value={formPic}
                    onChange={(e) => setFormPic(e.target.value)}
                    className={`${INPUT_CLASS} ${partyPicLocked ? LOCKED_INPUT_CLASS : ''}`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="edit-notes" className={LABEL_CLASS}>
                  {type === 'MASUK' ? 'Keterangan / Deskripsi' : 'Penggunaan'}
                </label>
                <textarea
                  id="edit-notes"
                  rows={type === 'MASUK' ? 6 : 1}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder={
                    type === 'KELUAR' ? 'Opsional (contoh: perbaikan pompa, penggantian sensor)' : undefined
                  }
                  className={
                    type === 'MASUK'
                      ? 'w-full min-h-[9rem] px-3.5 py-3 rounded-lg border border-slate-300 dark:border-slate-600 scroll-modern bg-white dark:bg-slate-800 text-sm leading-relaxed text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 break-words resize-y transition focus:outline-none focus:border-[#1D4ED8] dark:focus:border-[#3B82F6] focus:ring-2 focus:ring-blue-500/20'
                      : `scroll-modern ${INPUT_CLASS} !h-auto min-h-9 py-2 leading-snug break-words resize-y`
                  }
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
                >
                  {formError}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-9 px-4 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="h-9 px-5 rounded-lg text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 shadow-sm transition cursor-pointer"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </Modal>
      )}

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
          <div className="scroll-modern px-5 pb-4 space-y-3 overflow-y-auto">
            <MaterialSummary qcode={confirmEdit.log.materialqcode} name={confirmEdit.log.materialName} />

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 divide-y divide-slate-100 dark:divide-slate-800">
              {confirmEdit.rows.map((row) => (
                <div key={row.label} className="px-3.5 py-2.5 text-xs">
                  <p className="text-slate-500 dark:text-slate-400">{row.label}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-slate-400 line-through decoration-slate-300 dark:decoration-slate-600 break-words">
                      {row.from}
                    </span>
                    <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-slate-900 dark:text-white break-words">
                      {row.to}
                    </span>
                  </p>
                </div>
              ))}
            </div>

            {confirmEdit.impact && <StockImpactBox impact={confirmEdit.impact} />}

            {actionError && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg text-xs font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
              >
                {actionError}
              </div>
            )}
          </div>
          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmEdit(null)}
              disabled={busy}
              className="h-9 px-4 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-40 cursor-pointer"
            >
              Periksa lagi
            </button>
            <button
              type="button"
              onClick={runConfirmedEdit}
              disabled={busy}
              className="h-9 px-5 rounded-lg text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 shadow-sm transition disabled:opacity-50 cursor-pointer"
            >
              {busy ? 'Menyimpan...' : 'Ya, simpan perubahan'}
            </button>
          </div>
        </Modal>
      )}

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
          <div className="scroll-modern px-5 pb-4 space-y-3 overflow-y-auto">
            <MaterialSummary qcode={deleting.materialqcode} name={deleting.materialName} />

            <dl className="rounded-xl border border-slate-200/80 dark:border-slate-700/60 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {[
                { label: cfg.dateLabel, value: formatDate(getLogDate(deleting)) },
                { label: 'Jumlah', value: `${cfg.sign}${fmt(deleting.quantity)} ${deleting.materialUnit}` },
                { label: cfg.partyLabel, value: deleting.party || '-' },
                { label: cfg.picLabel, value: deleting.pic || '-' },
                ...(deleting.type === 'KELUAR'
                  ? [{ label: 'Penggunaan', value: cleanNotes(deleting) || '-' }]
                  : []),
              ].map((row) => (
                <div key={row.label} className="px-3.5 py-2 flex items-start justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">{row.label}</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white text-right break-words">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            {deleteImpact && <StockImpactBox impact={deleteImpact} />}

            {deleteBlocked && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg text-xs font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
              >
                {deleteMaterial
                  ? 'Data ini tidak dapat dihapus karena stok material akan menjadi negatif.'
                  : 'Material ini sudah dihapus, sehingga transaksinya tidak dapat dihapus.'}
              </div>
            )}

            {actionError && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg text-xs font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
              >
                {actionError}
              </div>
            )}
          </div>
          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDeleting(null)}
              disabled={busy}
              className="h-9 px-4 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-40 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={runConfirmedDelete}
              disabled={busy || deleteBlocked}
              className="h-9 px-5 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {busy ? 'Menghapus...' : 'Ya, hapus data'}
            </button>
          </div>
        </Modal>
      )}

      {bulkOpen && onDeleteAllLogs && (
        <Modal
          labelledBy="bulk-delete-title"
          onClose={() => !busy && setBulkOpen(false)}
          maxWidth="max-w-md"
          layer="z-[60]"
        >
          <ModalHeader
            id="bulk-delete-title"
            title="Hapus semua riwayat?"
            subtitle="Fitur ujicoba. Data yang dihapus tidak dapat dikembalikan"
            onClose={() => !busy && setBulkOpen(false)}
          />
          <div className="scroll-modern px-5 pb-4 space-y-3 overflow-y-auto">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/50 px-3.5 py-2.5 text-sm">
              <p className="font-semibold text-slate-900 dark:text-white">
                Seluruh riwayat Material Masuk dan Material Keluar akan dihapus
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Filter pencarian dan tanggal tidak berlaku. Semua data dihapus, termasuk yang belum tampil di daftar.
              </p>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Stok material dikoreksi otomatis seperti hapus satuan: riwayat keluar dihapus lebih dulu
              (stok dikembalikan), lalu riwayat masuk (stok dikurangkan). Proses bisa memakan waktu
              bila datanya banyak, jangan tutup halaman sampai selesai.
            </p>

            <div>
              <label htmlFor="bulk-delete-confirm" className={LABEL_CLASS}>
                Ketik <strong>HAPUS</strong> untuk melanjutkan
              </label>
              <input
                id="bulk-delete-confirm"
                type="text"
                autoComplete="off"
                value={bulkConfirmText}
                onChange={(e) => setBulkConfirmText(e.target.value)}
                disabled={busy}
                className={INPUT_CLASS}
              />
            </div>

            {bulkMessage && (
              <div
                role="alert"
                className="px-3 py-2 rounded-lg text-xs font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
              >
                {bulkMessage}
              </div>
            )}
          </div>
          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              disabled={busy}
              className="h-9 px-4 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-40 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={runBulkDelete}
              disabled={busy || bulkConfirmText.trim() !== 'HAPUS'}
              className="h-9 px-5 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {busy ? 'Menghapus...' : 'Ya, hapus semua riwayat'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
