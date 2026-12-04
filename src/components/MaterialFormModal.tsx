import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Package, Pencil, RotateCcw, TriangleAlert, X } from 'lucide-react';
import type {
  CreateMaterialInput,
  Material,
  MaterialUnit,
  UpdateMaterialInput,
} from '../types/warehouse';
import { formatNumber } from '../utils/warehouse';

interface MaterialFormModalProps {
  isOpen: boolean;
  editingMaterial: Material | null;
  materials?: Material[];
  onClose: () => void;
  onCreate: (input: CreateMaterialInput & {
    description?: string;
    entryDate?: string;
  }) => Promise<void>;
  onUpdate: (
    id: string,
    input: UpdateMaterialInput & {
      description?: string;
      entryDate?: string;
      addedStock?: number;
    }
  ) => Promise<void>;
}

const UOM_OPTIONS: MaterialUnit[] = ['PCS', 'EA', 'SET', 'BOX', 'METER', 'LINK', 'CAN', 'SHEET'];

// Animasi pop up "Material sudah terdaftar" (otomatis nonaktif jika pengguna memilih reduced motion).
const DUP_POPUP_CSS = `
@keyframes dup-fade-in { from { opacity: 0 } to { opacity: 1 } }
@keyframes dup-pop-in {
  0% { opacity: 0; transform: translateY(20px) scale(.92) }
  60% { opacity: 1; transform: translateY(-3px) scale(1.015) }
  100% { opacity: 1; transform: translateY(0) scale(1) }
}
@keyframes dup-ring { 0% { transform: scale(.9); opacity: .55 } 100% { transform: scale(2); opacity: 0 } }
@keyframes dup-wiggle {
  0%, 100% { transform: rotate(0) }
  15% { transform: rotate(-12deg) }
  30% { transform: rotate(10deg) }
  45% { transform: rotate(-7deg) }
  60% { transform: rotate(5deg) }
  75% { transform: rotate(-2deg) }
}
@keyframes dup-sheen { 0% { transform: translateX(-130%) skewX(-18deg) } 60%, 100% { transform: translateX(330%) skewX(-18deg) } }
@keyframes dup-rise { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: translateY(0) } }
@keyframes dup-slide-down { from { opacity: 0; transform: translateY(-8px) scale(.98) } to { opacity: 1; transform: none } }
.dup-backdrop { animation: dup-fade-in .2s ease-out both }
.dup-card { animation: dup-pop-in .5s cubic-bezier(.22, 1, .36, 1) both }
.dup-ring { opacity: 0; animation: dup-ring 1.9s ease-out infinite }
.dup-ring.dup-ring-2 { animation-delay: .95s }
.dup-icon { animation: dup-wiggle .9s .4s ease-in-out both }
.dup-sheen { position: relative; overflow: hidden }
.dup-sheen::after {
  content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 38%; pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .35), transparent);
  animation: dup-sheen 2.8s 1.2s ease-in-out infinite;
}
.dup-rise { animation: dup-rise .45s ease-out both }
.dup-banner { animation: dup-slide-down .4s ease-out both }
@media (prefers-reduced-motion: reduce) {
  .dup-backdrop, .dup-card, .dup-ring, .dup-icon, .dup-sheen::after, .dup-rise, .dup-banner { animation: none !important }
}
`;

// Samakan huruf besar-kecil dan spasi berlebih supaya perbedaan sepele tidak dianggap tidak sesuai.
function normalizeText(value: string | undefined | null): string {
  return (value || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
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
      window.alert(`Gagal menyalin ${label.toLowerCase()}.`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Salin ${label.toLowerCase()}`}
      title={`Salin ${label.toLowerCase()}`}
      className="shrink-0 inline-flex items-center gap-1.5 min-h-[28px] px-2 rounded-lg border border-[#CBD5E1] dark:border-[#374151] text-[11px] font-semibold text-[#475569] dark:text-[#9CA3AF] hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
    >
      {copied ? (
        <Check className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
      ) : (
        <Copy className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      <span aria-live="polite">{copied ? 'Tersalin' : 'Salin'}</span>
    </button>
  );
}

type LockableField = 'qcode' | 'name' | 'description';

const ALL_LOCKED: Record<LockableField, boolean> = { qcode: false, name: false, description: false };

// Tombol kecil di samping label untuk membuka kunci / membatalkan edit satu kolom.
function FieldEditButton({
  editing,
  label,
  onClick,
}: {
  editing: boolean;
  label: string;
  onClick: () => void;
}) {
  const text = editing ? `Batalkan edit ${label}` : `Edit ${label}`;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={text}
      title={text}
      className="shrink-0 inline-flex items-center gap-1 h-6 px-1.5 rounded-md border border-[#CBD5E1] dark:border-[#374151] text-[11px] font-semibold text-[#475569] dark:text-[#9CA3AF] hover:bg-slate-100 dark:hover:bg-gray-800 cursor-pointer"
    >
      {editing ? (
        <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
      ) : (
        <Pencil className="w-3 h-3 shrink-0" aria-hidden="true" />
      )}
      <span>{editing ? 'Batal' : 'Edit'}</span>
    </button>
  );
}

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function MaterialFormModal({
  isOpen,
  editingMaterial,
  materials = [],
  onClose,
  onCreate,
  onUpdate,
}: MaterialFormModalProps) {
  const [qcode, setQcode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [addedQty, setAddedQty] = useState<number>(1);
  const [entryDate, setEntryDate] = useState<string>(() => getTodayDateString());
  const [uom, setUom] = useState<MaterialUnit>('pcs');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [mismatchPopup, setMismatchPopup] = useState<{
    qcode: string;
    existingName: string;
    enteredName: string;
    existingDescription: string;
    enteredDescription: string;
    nameDiffers: boolean;
    descriptionDiffers: boolean;
  } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Material yang ternyata sudah terdaftar -> form otomatis dialihkan ke mode edit material itu.
  const [switchedMaterial, setSwitchedMaterial] = useState<Material | null>(null);
  const [dupPopup, setDupPopup] = useState<Material | null>(null);
  // Kolom yang sudah dibuka kuncinya pada mode edit otomatis.
  const [unlocked, setUnlocked] = useState(ALL_LOCKED);
  const pendingQtyRef = useRef<number | null>(null);
  const qcodeInputRef = useRef<HTMLInputElement>(null);
  const activeMaterial = editingMaterial ?? switchedMaterial;

  useEffect(() => {
    if (isOpen) {
      if (activeMaterial) {
        setQcode(activeMaterial.qcode);
        setName(activeMaterial.name);
        setDescription((activeMaterial as any).description ?? '');
        setAddedQty(pendingQtyRef.current ?? 0);
        pendingQtyRef.current = null;
        setEntryDate(getTodayDateString());
        setUom(activeMaterial.unit);
      } else {
        setQcode('');
        setName('');
        setDescription('');
        setAddedQty(1);
        setEntryDate(getTodayDateString());
        setUom('pcs');
      }
      setUnlocked(ALL_LOCKED);
      setErrorMsg('');
      setMismatchPopup(null);
      setConfirmOpen(false);
      setDupPopup(null);
    }
  }, [isOpen, activeMaterial]);

  // Reset saat modal ditutup.
  useEffect(() => {
    if (!isOpen) {
      setSwitchedMaterial(null);
      setDupPopup(null);
      pendingQtyRef.current = null;
    }
  }, [isOpen]);

  // Deteksi QCODE yang sudah terdaftar (hanya saat input material baru).
  const typedQcode = qcode.trim().toUpperCase();
  const duplicateMaterial = useMemo(() => {
    if (activeMaterial || !typedQcode) return null;
    return materials.find((m) => m.qcode.trim().toUpperCase() === typedQcode) ?? null;
  }, [materials, typedQcode, activeMaterial]);

  // Selama QCODE sama dengan material yang sudah terdaftar, pop up selalu muncul lagi
  // (jeda singkat agar tidak mengganggu saat masih mengetik) dan form tetap terkunci.
  useEffect(() => {
    if (!isOpen || !duplicateMaterial) {
      setDupPopup(null);
      return;
    }
    const timer = window.setTimeout(() => setDupPopup(duplicateMaterial), 400);
    return () => window.clearTimeout(timer);
  }, [isOpen, duplicateMaterial]);

  // Tombol Esc sama dengan tombol X: tutup pop up dan kosongkan form.
  useEffect(() => {
    if (!dupPopup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDupPopup(null);
        setQcode('');
        setName('');
        setDescription('');
        setAddedQty(1);
        setEntryDate(getTodayDateString());
        setUom('pcs');
        setErrorMsg('');
        window.setTimeout(() => qcodeInputRef.current?.focus(), 60);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dupPopup]);

  // Setelah beralih ke mode edit otomatis, langsung arahkan kursor ke "Tambah Stok".
  useEffect(() => {
    if (!switchedMaterial) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById('mat-added-qty') as HTMLInputElement | null;
      el?.focus();
      el?.select();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [switchedMaterial]);

  if (!isOpen) return null;

  const isEdit = Boolean(activeMaterial);
  const isLocked = Boolean(duplicateMaterial);
  const addedStockValue = Math.max(0, Number(addedQty) || 0);

  const isAutoEdit = Boolean(switchedMaterial && !editingMaterial);
  // Angka untuk pop up konfirmasi (material baru: stok terakhir = 0).
  const stockBefore = Number(activeMaterial?.currentStock) || 0;
  const qtyToSave = isEdit ? addedStockValue : Math.max(1, Number(addedQty) || 1);
  const isReadOnly = (field: LockableField) => isAutoEdit && !unlocked[field];
  const lockedClass =
    'read-only:bg-[#E2E8F0] dark:read-only:bg-[#1F2937] read-only:text-[#475569] dark:read-only:text-[#9CA3AF] read-only:cursor-default';

  const toggleFieldLock = (field: LockableField) => {
    if (!activeMaterial) return;
    if (unlocked[field]) {
      // Batal: kembalikan nilai asli lalu kunci lagi.
      if (field === 'qcode') setQcode(activeMaterial.qcode);
      if (field === 'name') setName(activeMaterial.name);
      if (field === 'description') setDescription(activeMaterial.description ?? '');
    } else {
      window.setTimeout(() => document.getElementById(`mat-${field}`)?.focus(), 0);
    }
    setUnlocked((prev) => ({ ...prev, [field]: !prev[field] }));
    setErrorMsg('');
  };

  const isFormValid =
    qcode.trim().length > 0 &&
    name.trim().length > 0 &&
    description.trim().length > 0 &&
    entryDate.trim().length > 0 &&
    Boolean(uom) &&
    !isLocked &&
    (isEdit ? addedStockValue >= 0 : Number(addedQty) >= 1);

  const adjustAddedQty = (delta: number) => {
    setAddedQty((prev) => {
      const base = Number.isFinite(Number(prev)) ? Number(prev) : 0;
      return Math.max(isEdit ? 0 : 1, base + delta);
    });
  };

  const handleEditExisting = () => {
    if (!dupPopup) return;
    pendingQtyRef.current = Math.max(0, Number(addedQty) || 0);
    setSwitchedMaterial(dupPopup);
    setDupPopup(null);
  };

  // Tombol X / Esc pada pop up: tutup pop up dan kosongkan seluruh form.
  const handleResetForm = () => {
    setDupPopup(null);
    setQcode('');
    setName('');
    setDescription('');
    setAddedQty(1);
    setEntryDate(getTodayDateString());
    setUom('pcs');
    setErrorMsg('');
    window.setTimeout(() => qcodeInputRef.current?.focus(), 60);
  };

  const executeSave = async () => {
    setConfirmOpen(false);
    setErrorMsg('');
    const qtyValue = Math.max(1, Number(addedQty) || 1);

    try {
      setIsSubmitting(true);
      if (activeMaterial) {
        await onUpdate(activeMaterial.id, {
          qcode: qcode.trim().toUpperCase(),
          name: name.trim(),
          category: activeMaterial.category || 'Raw Material',
          unit: uom,
          minStock: activeMaterial.minStock ?? 1,
          location: activeMaterial.location || '-',
          description: description.trim(),
          entryDate,
          addedStock: addedStockValue,
        });
      } else {
        await onCreate({
          qcode: qcode.trim().toUpperCase(),
          name: name.trim(),
          category: 'Raw Material',
          unit: uom,
          currentStock: qtyValue,
          minStock: 1,
          location: '-',
          description: description.trim(),
          entryDate,
        });
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan data material.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isFormValid) {
      setErrorMsg('Harap lengkapi semua kolom (QCODE, Nama, Deskripsi, Jumlah, Tanggal, dan UoM).');
      return;
    }

    const normalizedQcode = qcode.trim().toUpperCase();
    const trimmedDesc = description.trim();
    const trimmedName = name.trim();

    const existingMaterial = materials.find(
      (m) =>
        m.qcode.trim().toUpperCase() === normalizedQcode &&
        (!activeMaterial || m.id !== activeMaterial.id)
    );

    if (existingMaterial && !activeMaterial) {
      setDupPopup(existingMaterial);
      return;
    }

    if (existingMaterial) {
      const existingDesc = (existingMaterial.description || '').trim();
      const existingName = (existingMaterial.name || '').trim();
      const nameDiffers = normalizeText(existingName) !== normalizeText(trimmedName);
      const descriptionDiffers = normalizeText(existingDesc) !== normalizeText(trimmedDesc);
      if (nameDiffers || descriptionDiffers) {
        setMismatchPopup({
          qcode: existingMaterial.qcode,
          existingName: existingName || '(Tidak ada nama sebelumnya)',
          enteredName: trimmedName,
          existingDescription: existingDesc || '(Tidak ada deskripsi sebelumnya)',
          enteredDescription: trimmedDesc,
          nameDiffers,
          descriptionDiffers,
        });
        return;
      }
    }

    setConfirmOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mat-modal-title"
    >
      <style>{DUP_POPUP_CSS}</style>
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-[#374151] shadow-2xl overflow-hidden">
        <div className="sm:hidden pt-2 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-gray-700" />
        </div>

        <div className="px-5 py-3 border-b border-[#CBD5E1] dark:border-[#374151] flex items-center justify-between gap-3">
          <h2 id="mat-modal-title" className="font-display text-base font-bold">
            {isEdit ? 'Edit Master Material / Restock' : 'Tambah Material Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-[#334155] dark:text-[#D1D5DB] hover:bg-slate-100 dark:hover:bg-gray-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {isLocked && !dupPopup && (
            <div role="status" className="dup-banner flex items-center gap-2 p-2.5 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200">
              <TriangleAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              Form terkunci: QCODE ini sudah terdaftar.
            </div>
          )}
          {isAutoEdit && (
            <div
              role="status"
              className="dup-banner flex items-start gap-2.5 p-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200"
            >
              <Pencil className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <p className="text-xs leading-relaxed">
                <span className="font-bold">Mode edit otomatis.</span> QCODE ini sudah terdaftar, jadi
                datanya sudah dimuat. Isi <span className="font-bold">Tambah Stok</span> lalu simpan.
                QCODE, nama, dan deskripsi dikunci; tekan <span className="font-bold">Edit</span> jika
                perlu mengubahnya.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 min-h-[24px] mb-1">
                <label
                  htmlFor="mat-qcode"
                  className="block text-xs font-bold text-[#334155] dark:text-[#D1D5DB]"
                >
                  QCODE Material *
                </label>
                {isAutoEdit && (
                  <FieldEditButton editing={unlocked.qcode} label="QCODE" onClick={() => toggleFieldLock('qcode')} />
                )}
              </div>
              <input
                id="mat-qcode"
                ref={qcodeInputRef}
                type="text"
                required
                readOnly={isReadOnly('qcode')}
                value={qcode}
                onChange={(e) => {
                  setQcode(e.target.value.toUpperCase());
                  setErrorMsg('');
                }}
                placeholder="Contoh: QC-001"
                className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed ${lockedClass}`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 min-h-[24px] mb-1">
                <label
                  htmlFor="mat-name"
                  className="block text-xs font-bold text-[#334155] dark:text-[#D1D5DB]"
                >
                  Nama Material *
                </label>
                {isAutoEdit && (
                  <FieldEditButton editing={unlocked.name} label="nama material" onClick={() => toggleFieldLock('name')} />
                )}
              </div>
              <input
                id="mat-name"
                type="text"
                disabled={isLocked}
                required
                readOnly={isReadOnly('name')}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Contoh: Kabel NYM 3x2.5mm"
                className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] text-sm focus:outline-none focus:ring-2 focus:ring-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed ${lockedClass}`}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 min-h-[24px] mb-1">
              <label
                htmlFor="mat-description"
                className="block text-xs font-bold text-[#334155] dark:text-[#D1D5DB]"
              >
                Deskripsi Material *
              </label>
              {isAutoEdit && (
                <FieldEditButton editing={unlocked.description} label="deskripsi" onClick={() => toggleFieldLock('description')} />
              )}
            </div>
            <textarea
              id="mat-description"
              rows={2}
              disabled={isLocked}
              required
              readOnly={isReadOnly('description')}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setErrorMsg('');
              }}
              placeholder="Tuliskan spesifikasi atau deskripsi material..."
              className={`w-full px-3 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] text-sm focus:outline-none focus:ring-2 focus:ring-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed ${lockedClass}`}
            />
          </div>

          {isEdit ? (
            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <label className="block text-[11px] font-bold text-[#334155] dark:text-[#D1D5DB] mb-1">
                  Stok Saat Ini
                </label>
                <div className="h-9 flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-[#374151] bg-[#F1F5F9] dark:bg-[#090D16] font-mono text-xs font-bold tabular-nums">
                  {Number(activeMaterial?.currentStock) || 0} {uom}
                </div>
              </div>
              <div className="min-w-0">
                <label htmlFor="mat-added-qty" className="block text-[11px] font-bold text-[#334155] dark:text-[#D1D5DB] mb-1">
                  Tambah Stok *
                </label>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => adjustAddedQty(-1)} aria-label="Kurangi tambah stok" className="w-7 h-9 rounded-lg border border-[#CBD5E1] dark:border-[#374151] text-xs font-bold cursor-pointer">-</button>
                  <input
                    id="mat-added-qty"
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={addedQty}
                    onChange={(e) => setAddedQty(Math.max(0, Number(e.target.value) || 0))}
                    className="min-w-0 w-full h-9 px-1 rounded-lg border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#090D16] text-center font-mono text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <button type="button" onClick={() => adjustAddedQty(1)} aria-label="Tambah stok" className="w-7 h-9 rounded-lg border border-[#CBD5E1] dark:border-[#374151] text-xs font-bold cursor-pointer">+</button>
                </div>
              </div>
              <div className="min-w-0">
                <label className="block text-[11px] font-bold text-green-700 dark:text-green-400 mb-1">
                  Aktual Stok
                </label>
                <div className="h-9 flex items-center justify-center rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950 font-mono text-xs font-bold text-green-700 dark:text-green-400 tabular-nums">
                  {(Number(activeMaterial?.currentStock) || 0) + addedStockValue} {uom}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="mat-added-qty" className="text-xs font-bold text-[#334155] dark:text-[#D1D5DB]">
                  Jumlah Material *
                </label>
                <button type="button" onClick={() => setAddedQty(1)} disabled={isLocked} className="text-[11px] font-semibold text-[#15803D] dark:text-[#4ADE80] hover:underline cursor-pointer">
                  Reset ke 1
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => adjustAddedQty(-1)} disabled={isLocked} aria-label="Kurangi 1" className="w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] font-mono text-sm font-bold cursor-pointer">-</button>
                <input
                  id="mat-added-qty"
                  type="number"
                  disabled={isLocked}
                  min={1}
                  step="any"
                  required
                  value={addedQty}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setAddedQty(Number.isFinite(val) ? Math.max(1, val) : 1);
                  }}
                  className="flex-1 h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#090D16] text-center font-mono text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <button type="button" onClick={() => adjustAddedQty(1)} disabled={isLocked} aria-label="Tambah 1" className="w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] font-mono text-sm font-bold cursor-pointer">+</button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="mat-entry-date"
                className="block text-xs font-bold text-[#334155] dark:text-[#D1D5DB] mb-1"
              >
                Tanggal Material Masuk *
              </label>
              <input
                id="mat-entry-date"
                type="date"
                disabled={isLocked}
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] text-sm focus:outline-none focus:ring-2 focus:ring-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label
                htmlFor="mat-uom"
                className="block text-xs font-bold text-[#334155] dark:text-[#D1D5DB] mb-1"
              >
                Unit of Measure (UoM) *
              </label>
              <select
                id="mat-uom"
                disabled={isLocked}
                required
                value={uom}
                onChange={(e) => setUom(e.target.value as MaterialUnit)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#15803D] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {UOM_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-2.5 rounded-xl text-xs font-bold bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] dark:bg-[#7F1D1D] dark:text-[#F87171] dark:border-[#991B1B]"
            >
              {errorMsg}
            </div>
          )}

          <div className="pt-1 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl text-sm font-bold border border-[#CBD5E1] dark:border-[#374151] hover:bg-slate-100 dark:hover:bg-gray-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isFormValid}
              className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl text-sm font-bold bg-[#15803D] text-white hover:bg-green-800 dark:bg-[#16A34A] dark:text-white dark:hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isSubmitting
                  ? 'Menyimpan...'
                  : isEdit
                    ? 'Simpan Perubahan'
                    : 'Input Material'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {dupPopup && (
        <div
          className="dup-backdrop fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="dup-title"
          aria-describedby="dup-desc"
        >
          <div
            className="dup-card relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#111827] border border-amber-300 dark:border-amber-500/40 shadow-[0_24px_80px_-12px_rgba(245,158,11,0.4)]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-48 w-80 rounded-full bg-amber-400/25 blur-3xl"
            />

            <button
              type="button"
              onClick={handleResetForm}
              aria-label="Tutup dan kosongkan form"
              title="Tutup dan kosongkan form"
              className="absolute top-3 right-3 z-10 w-9 h-9 flex items-center justify-center rounded-xl text-[#334155] dark:text-[#D1D5DB] hover:bg-amber-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/40 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="relative px-6 pt-8 pb-6">
              <div className="flex flex-col items-center text-center">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <span aria-hidden="true" className="dup-ring absolute inset-0 rounded-2xl bg-amber-400/50" />
                  <span aria-hidden="true" className="dup-ring dup-ring-2 absolute inset-0 rounded-2xl bg-amber-400/50" />
                  <span className="dup-icon relative w-16 h-16 rounded-2xl flex items-center justify-center bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-lg shadow-amber-500/30">
                    <TriangleAlert className="w-8 h-8" aria-hidden="true" />
                  </span>
                </div>

                <h3
                  id="dup-title"
                  className="dup-rise mt-4 font-display text-lg font-extrabold text-[#0F172A] dark:text-[#F9FAFB]"
                  style={{ animationDelay: '120ms' }}
                >
                  Perhatian! Material Sudah Terdaftar
                </h3>
                <p
                  id="dup-desc"
                  className="dup-rise mt-1.5 text-sm leading-relaxed text-[#475569] dark:text-[#9CA3AF]"
                  style={{ animationDelay: '180ms' }}
                >
                  QCODE <span className="font-mono font-bold text-amber-700 dark:text-amber-400">{dupPopup.qcode}</span>{' '}
                  sudah ada di gudang, jadi tidak perlu dibuat baru. Cukup edit material ini untuk menambah stoknya.
                </p>
              </div>

              <div
                className="dup-rise mt-5 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20 p-4"
                style={{ animationDelay: '240ms' }}
              >
                <div className="flex items-start gap-3">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                    <Package className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-sm font-bold leading-snug text-[#0F172A] dark:text-[#F9FAFB] break-words">
                      {dupPopup.name}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#475569] dark:text-[#9CA3AF] line-clamp-2 break-words">
                      {dupPopup.description?.trim() || '(Tidak ada deskripsi)'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#475569] dark:text-[#9CA3AF]">
                      Stok saat ini
                    </p>
                    <p className="font-mono text-sm font-extrabold tabular-nums text-[#0F172A] dark:text-[#F9FAFB]">
                      {formatNumber(Number(dupPopup.currentStock) || 0)}{' '}
                      <span className="text-xs font-bold">{dupPopup.unit}</span>
                    </p>
                  </div>
                </div>
              </div>

              <ol
                className="dup-rise mt-4 grid grid-cols-3 gap-2 text-center text-[11px] leading-snug text-[#475569] dark:text-[#9CA3AF]"
                style={{ animationDelay: '300ms' }}
              >
                {['Klik Edit Material Ini', 'Form edit terbuka otomatis', 'Isi Tambah Stok lalu simpan'].map(
                  (label, i) => (
                    <li key={label} className="flex flex-col items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold bg-amber-500 text-amber-950">
                        {i + 1}
                      </span>
                      {label}
                    </li>
                  )
                )}
              </ol>

              <div className="dup-rise mt-6 space-y-2" style={{ animationDelay: '360ms' }}>
                <button
                  type="button"
                  onClick={handleEditExisting}
                  autoFocus
                  className="dup-sheen w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-2xl text-sm font-extrabold bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-amber-950 shadow-lg shadow-amber-500/30 transition-transform active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/50 cursor-pointer"
                >
                  <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Edit Material Ini</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-2xl text-sm font-bold text-[#0F172A] dark:text-[#F9FAFB] bg-white dark:bg-[#1F2937] border border-[#CBD5E1] dark:border-[#4B5563] shadow-md shadow-slate-900/10 dark:shadow-black/40 hover:-translate-y-0.5 hover:shadow-lg hover:border-amber-400 active:translate-y-0 active:shadow-sm transition-all focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/40 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="underline decoration-2 underline-offset-4 decoration-amber-500">
                    Bukan ini, ganti QCODE
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {mismatchPopup && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="desc-mismatch-title"
          onClick={() => setMismatchPopup(null)}
        >
          <div
            className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111827] border border-red-300 dark:border-red-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 id="desc-mismatch-title" className="font-display text-base font-bold text-red-700 dark:text-red-400">
                Gagal Mencatat Material Masuk —{' '}
                {mismatchPopup.nameDiffers && mismatchPopup.descriptionDiffers
                  ? 'Nama dan Deskripsi Tidak Sesuai'
                  : mismatchPopup.nameDiffers
                    ? 'Nama Material Tidak Sesuai'
                    : 'Deskripsi Tidak Sesuai'}
              </h3>
              <p className="text-xs text-[#334155] dark:text-[#D1D5DB]">
                Qcode ini sudah terdaftar dengan{' '}
                {mismatchPopup.nameDiffers && mismatchPopup.descriptionDiffers
                  ? 'nama dan deskripsi material'
                  : mismatchPopup.nameDiffers
                    ? 'nama material'
                    : 'deskripsi material'}{' '}
                yang berbeda. Berikut data yang sebelumnya diinput:
              </p>
            </div>

            <dl className="rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] divide-y divide-[#CBD5E1] dark:divide-[#374151] text-xs">
              <div className="px-3.5 py-2.5 flex justify-between gap-3">
                <dt className="font-semibold text-[#475569] dark:text-[#9CA3AF] shrink-0">Qcode</dt>
                <dd className="font-mono font-bold text-[#0F172A] dark:text-[#F9FAFB] text-right">
                  {mismatchPopup.qcode}
                </dd>
              </div>

              <div className="px-3.5 py-2.5 space-y-1">
                <dt className="flex items-center justify-between gap-2 font-semibold text-[#475569] dark:text-[#9CA3AF]">
                  <span className="flex items-center gap-2 min-w-0">
                    Nama Material Sebelumnya
                    {mismatchPopup.nameDiffers && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
                        Berbeda
                      </span>
                    )}
                  </span>
                  <CopyButton text={mismatchPopup.existingName} label="Nama material" />
                </dt>
                <dd className="font-semibold text-[#0F172A] dark:text-[#F9FAFB] whitespace-pre-line break-words">
                  {mismatchPopup.existingName}
                </dd>
              </div>

              <div className="px-3.5 py-2.5 space-y-1">
                <dt className="flex items-center justify-between gap-2 font-semibold text-[#475569] dark:text-[#9CA3AF]">
                  <span className="flex items-center gap-2 min-w-0">
                    Deskripsi Material Sebelumnya
                    {mismatchPopup.descriptionDiffers && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
                        Berbeda
                      </span>
                    )}
                  </span>
                  <CopyButton text={mismatchPopup.existingDescription} label="Deskripsi material" />
                </dt>
                <dd className="font-medium text-[#0F172A] dark:text-[#F9FAFB] whitespace-pre-line break-words">
                  {mismatchPopup.existingDescription}
                </dd>
              </div>
            </dl>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setMismatchPopup(null)}
                className="min-h-[40px] px-5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Mengerti & Perbaiki
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mat-confirm-title"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-[#374151] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 id="mat-confirm-title" className="font-display text-base font-bold text-[#0F172A] dark:text-[#F9FAFB]">
                Konfirmasi Material Masuk
              </h3>
              <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                Apakah data material masuk ini sudah sesuai?
              </p>
            </div>

            <dl className="rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] divide-y divide-[#CBD5E1] dark:divide-[#374151] text-xs">
              <div className="px-3.5 py-2 flex justify-between gap-3">
                <dt className="text-[#475569] dark:text-[#9CA3AF]">Qcode</dt>
                <dd className="font-mono font-bold text-[#0F172A] dark:text-[#F9FAFB]">{qcode.trim().toUpperCase()}</dd>
              </div>
              <div className="px-3.5 py-2 flex justify-between gap-3">
                <dt className="text-[#475569] dark:text-[#9CA3AF]">Nama Material</dt>
                <dd className="font-semibold text-[#0F172A] dark:text-[#F9FAFB] text-right">{name.trim()}</dd>
              </div>
              <div className="px-3.5 py-2 space-y-0.5">
                <dt className="text-[#475569] dark:text-[#9CA3AF]">Deskripsi</dt>
                <dd className="text-[#0F172A] dark:text-[#F9FAFB] whitespace-pre-line break-words">{description.trim()}</dd>
              </div>
              <div className="px-3.5 py-2 flex justify-between gap-3">
                <dt className="text-[#475569] dark:text-[#9CA3AF]">Stok Terakhir</dt>
                <dd className="font-mono font-bold text-[#0F172A] dark:text-[#F9FAFB] tabular-nums">
                  {stockBefore} {uom}
                </dd>
              </div>
              <div className="px-3.5 py-2 flex justify-between gap-3">
                <dt className="text-[#475569] dark:text-[#9CA3AF]">Stok yang Ditambah</dt>
                <dd className="font-mono font-bold text-[#0F172A] dark:text-[#F9FAFB] tabular-nums">
                  +{qtyToSave} {uom}
                </dd>
              </div>
              <div className="px-3.5 py-2 flex justify-between gap-3">
                <dt className="text-[#475569] dark:text-[#9CA3AF]">Jumlah Stok</dt>
                <dd className="font-mono font-bold text-green-700 dark:text-green-400 tabular-nums">
                  {stockBefore + qtyToSave} {uom}
                </dd>
              </div>
              <div className="px-3.5 py-2 flex justify-between gap-3">
                <dt className="text-[#475569] dark:text-[#9CA3AF]">Tanggal Masuk</dt>
                <dd className="font-mono text-[#0F172A] dark:text-[#F9FAFB]">{entryDate}</dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[40px] px-4 rounded-xl text-xs font-bold border border-[#CBD5E1] dark:border-[#374151] hover:bg-slate-100 dark:hover:bg-gray-800 cursor-pointer"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                onClick={executeSave}
                disabled={isSubmitting}
                className="min-h-[40px] px-4 rounded-xl text-xs font-bold bg-[#15803D] hover:bg-green-800 dark:bg-[#16A34A] dark:hover:bg-green-700 text-white disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Menyimpan...' : 'Ya, Sudah Sesuai'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}