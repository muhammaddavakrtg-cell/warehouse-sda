import { useEffect, useState } from 'react';
import { ArrowRight, Check, Copy, Edit3, X } from 'lucide-react';
import type {
  CreateMaterialInput,
  Material,
  MaterialUnit,
  UpdateMaterialInput,
} from '../types/warehouse';

interface MaterialFormModalProps {
  isOpen: boolean;
  editingMaterial: Material | null;
  materials?: Material[];
  onClose: () => void;
  onSwitchToEdit?: (
    existingMaterial: Material,
    draft?: { addedQty?: number; description?: string; entryDate?: string }
  ) => void;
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

const POPUP_ANIMATION_CSS = `
@keyframes duplicatePopupIn {
  0% {
    opacity: 0;
    transform: translateY(14px) scale(0.95);
  }
  70% {
    opacity: 1;
    transform: translateY(-2px) scale(1.01);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes radarPing {
  0% {
    transform: scale(0.95);
    opacity: 0.65;
  }
  75%, 100% {
    transform: scale(1.45);
    opacity: 0;
  }
}

.animate-duplicate-popup {
  animation: duplicatePopupIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.animate-radar-ping {
  animation: radarPing 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
}
`;

const UOM_OPTIONS: MaterialUnit[] = ['PCS', 'EA', 'SET', 'BOX', 'METER', 'LINK', 'CAN', 'SHEET'];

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
  onSwitchToEdit,
  onCreate,
  onUpdate,
}: MaterialFormModalProps) {
  const [qcode, setQcode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [addedQty, setAddedQty] = useState<number>(1);
  const [entryDate, setEntryDate] = useState<string>(() => getTodayDateString());
  const [uom, setUom] = useState<MaterialUnit>('PCS');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [duplicatePopup, setDuplicatePopup] = useState<{
    existingMaterial: Material;
    enteredName: string;
    enteredDescription: string;
  } | null>(null);
  const [dismissedDuplicateQcode, setDismissedDuplicateQcode] = useState<string | null>(null);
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

  const isEdit = Boolean(editingMaterial);

  useEffect(() => {
    if (isOpen) {
      if (editingMaterial) {
        setQcode(editingMaterial.qcode);
        setName(editingMaterial.name);
        setDescription((editingMaterial as any).description ?? '');
        setAddedQty(0);
        setEntryDate(
          (editingMaterial as any).entryDate?.slice(0, 10) ||
            editingMaterial.createdAt?.slice(0, 10) ||
            getTodayDateString()
        );
        setUom(editingMaterial.unit);
      } else {
        setQcode('');
        setName('');
        setDescription('');
        setAddedQty(1);
        setEntryDate(getTodayDateString());
        setUom('PCS');
      }
      setErrorMsg('');
      setDuplicatePopup(null);
      setDismissedDuplicateQcode(null);
      setMismatchPopup(null);
      setConfirmOpen(false);
    }
  }, [isOpen, editingMaterial]);

  useEffect(() => {
    if (!isOpen || isEdit) {
      setDuplicatePopup(null);
      return;
    }

    const normalizedQcode = qcode.trim().toUpperCase();
    if (!normalizedQcode) {
      setDuplicatePopup(null);
      return;
    }

    const found = materials.find(
      (m) => m.qcode.trim().toUpperCase() === normalizedQcode
    );

    if (!found) {
      setDuplicatePopup(null);
      return;
    }

    if (dismissedDuplicateQcode === normalizedQcode) {
      return;
    }

    setDuplicatePopup((prev) => ({
      existingMaterial: found,
      enteredName: prev?.enteredName ?? name.trim(),
      enteredDescription: prev?.enteredDescription ?? description.trim(),
    }));
  }, [isOpen, isEdit, qcode, materials, dismissedDuplicateQcode, name, description]);

  if (!isOpen) return null;

  const addedStockValue = Math.max(0, Number(addedQty) || 0);

  const isFormValid =
    qcode.trim().length > 0 &&
    name.trim().length > 0 &&
    description.trim().length > 0 &&
    entryDate.trim().length > 0 &&
    Boolean(uom) &&
    (isEdit ? addedStockValue >= 0 : Number(addedQty) >= 1);

  const adjustAddedQty = (delta: number) => {
    setAddedQty((prev) => {
      const base = Number.isFinite(Number(prev)) ? Number(prev) : 0;
      return Math.max(isEdit ? 0 : 1, base + delta);
    });
  };

  const checkExistingQcodeOnBlur = () => {
    if (isEdit) return;
    const normalizedQcode = qcode.trim().toUpperCase();
    if (!normalizedQcode) return;
    const found = materials.find((m) => m.qcode.trim().toUpperCase() === normalizedQcode);
    if (found) {
      setDuplicatePopup({
        existingMaterial: found,
        enteredName: name.trim(),
        enteredDescription: description.trim(),
      });
    }
  };

  const executeSave = async () => {
    setConfirmOpen(false);
    setErrorMsg('');
    const qtyValue = Math.max(1, Number(addedQty) || 1);

    try {
      setIsSubmitting(true);
      if (editingMaterial) {
        await onUpdate(editingMaterial.id, {
          qcode: qcode.trim().toUpperCase(),
          name: name.trim(),
          category: editingMaterial.category || 'Raw Material',
          unit: uom,
          minStock: editingMaterial.minStock ?? 1,
          location: editingMaterial.location || '-',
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

    if (!isEdit) {
      const existingMaterial = materials.find(
        (m) => m.qcode.trim().toUpperCase() === normalizedQcode
      );

      if (existingMaterial) {
        setDuplicatePopup({
          existingMaterial,
          enteredName: trimmedName,
          enteredDescription: trimmedDesc,
        });
        return;
      }
    }

    const existingOther = materials.find(
      (m) =>
        m.qcode.trim().toUpperCase() === normalizedQcode &&
        (!editingMaterial || m.id !== editingMaterial.id)
    );

    if (existingOther) {
      const existingDesc = (existingOther.description || '').trim();
      const existingName = (existingOther.name || '').trim();
      const nameDiffers = normalizeText(existingName) !== normalizeText(trimmedName);
      const descriptionDiffers = normalizeText(existingDesc) !== normalizeText(trimmedDesc);
      if (nameDiffers || descriptionDiffers) {
        setMismatchPopup({
          qcode: existingOther.qcode,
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

  const handleTriggerAutoEdit = () => {
    if (!duplicatePopup) return;
    const target = duplicatePopup.existingMaterial;
    const draft = {
      addedQty: Number(addedQty) > 0 ? Number(addedQty) : 0,
      description: description.trim() || target.description || '',
      entryDate,
    };
    setDuplicatePopup(null);

    if (onSwitchToEdit) {
      onSwitchToEdit(target, draft);
    } else {
      setQcode(target.qcode);
      setName(target.name);
      setDescription(draft.description);
      setAddedQty(draft.addedQty);
      setUom(target.unit);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mat-modal-title"
    >
      <style>{POPUP_ANIMATION_CSS}</style>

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

        <form onSubmit={handleSubmit} className="scroll-modern flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="mat-qcode"
                className="block text-xs font-bold text-[#334155] dark:text-[#D1D5DB] mb-1"
              >
                QCODE Material *
              </label>
              <input
                id="mat-qcode"
                type="text"
                required
                value={qcode}
                onBlur={checkExistingQcodeOnBlur}
                onChange={(e) => {
                  const nextVal = e.target.value.toUpperCase();
                  setQcode(nextVal);
                  setDismissedDuplicateQcode(null);
                  setErrorMsg('');
                }}
                placeholder="Contoh: QC-001"
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#15803D]"
              />
            </div>

            <div>
              <label
                htmlFor="mat-name"
                className="block text-xs font-bold text-[#334155] dark:text-[#D1D5DB] mb-1"
              >
                Nama Material *
              </label>
              <input
                id="mat-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Contoh: Kabel NYM 3x2.5mm"
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] text-sm focus:outline-none focus:ring-2 focus:ring-[#15803D]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="mat-description"
              className="block text-xs font-bold text-[#334155] dark:text-[#D1D5DB] mb-1"
            >
              Deskripsi Material *
            </label>
            <textarea
              id="mat-description"
              rows={4}
              required
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setErrorMsg('');
              }}
              placeholder="Tuliskan spesifikasi atau deskripsi material..."
              className="scroll-modern w-full min-h-[112px] px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#15803D]"
            />
          </div>

          {isEdit ? (
            <div className="grid grid-cols-3 gap-2">
              <div className="min-w-0">
                <label className="block text-[11px] font-bold text-[#334155] dark:text-[#D1D5DB] mb-1">
                  Stok Saat Ini
                </label>
                <div className="h-9 flex items-center justify-center rounded-lg border border-[#CBD5E1] dark:border-[#374151] bg-[#F1F5F9] dark:bg-[#090D16] font-mono text-xs font-bold tabular-nums">
                  {Number(editingMaterial?.currentStock) || 0} {uom}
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
                    className="min-w-0 w-full h-9 px-1 rounded-lg border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#090D16] text-center font-mono text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#15803D]"
                  />
                  <button type="button" onClick={() => adjustAddedQty(1)} aria-label="Tambah stok" className="w-7 h-9 rounded-lg border border-[#CBD5E1] dark:border-[#374151] text-xs font-bold cursor-pointer">+</button>
                </div>
              </div>
              <div className="min-w-0">
                <label className="block text-[11px] font-bold text-green-700 dark:text-green-400 mb-1">
                  Aktual Stok
                </label>
                <div className="h-9 flex items-center justify-center rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950 font-mono text-xs font-bold text-green-700 dark:text-green-400 tabular-nums">
                  {(Number(editingMaterial?.currentStock) || 0) + addedStockValue} {uom}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="mat-added-qty" className="text-xs font-bold text-[#334155] dark:text-[#D1D5DB]">
                  Jumlah Material *
                </label>
                <button type="button" onClick={() => setAddedQty(1)} className="text-[11px] font-semibold text-[#15803D] dark:text-[#4ADE80] hover:underline cursor-pointer">
                  Reset ke 1
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => adjustAddedQty(-1)} aria-label="Kurangi 1" className="w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] font-mono text-sm font-bold cursor-pointer">-</button>
                <input
                  id="mat-added-qty"
                  type="number"
                  min={1}
                  step="any"
                  required
                  value={addedQty}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setAddedQty(Number.isFinite(val) ? Math.max(1, val) : 1);
                  }}
                  className="flex-1 h-9 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-white dark:bg-[#090D16] text-center font-mono text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#15803D]"
                />
                <button type="button" onClick={() => adjustAddedQty(1)} aria-label="Tambah 1" className="w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] font-mono text-sm font-bold cursor-pointer">+</button>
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
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] text-sm focus:outline-none focus:ring-2 focus:ring-[#15803D]"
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
                required
                value={uom}
                onChange={(e) => setUom(e.target.value as MaterialUnit)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CBD5E1] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090D16] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#15803D]"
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

      {duplicatePopup && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qcode-exists-title"
          onClick={() => {
            setDismissedDuplicateQcode(qcode.trim().toUpperCase());
            setDuplicatePopup(null);
          }}
        >
          <div
            className="animate-duplicate-popup w-full max-w-md rounded-3xl bg-white dark:bg-[#0F172A] border border-amber-300/90 dark:border-amber-500/40 shadow-[0_24px_60px_-15px_rgba(245,158,11,0.28)] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative px-5 pt-5 pb-4 bg-gradient-to-br from-amber-50 via-orange-50/70 to-transparent dark:from-amber-950/40 dark:via-orange-950/20 dark:to-transparent border-b border-amber-200/70 dark:border-amber-800/40">
              <div className="flex items-start gap-3.5">
                <div className="relative shrink-0 mt-0.5">
                  <span className="animate-radar-ping absolute inset-0 rounded-2xl bg-amber-400/40 dark:bg-amber-500/30" />
                  <div className="relative w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-900/60 border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 flex items-center justify-center font-display text-lg font-extrabold">
                    !
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-200/80 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300">
                    Perhatian · QCODE Terdaftar
                  </span>
                  <h3
                    id="qcode-exists-title"
                    className="mt-1 font-display text-base font-extrabold text-slate-900 dark:text-white leading-snug"
                  >
                    Material Sudah Ada di Database
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Kode{' '}
                    <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                      {duplicatePopup.existingMaterial.qcode}
                    </span>{' '}
                    sudah terdaftar. Klik tombol edit di bawah untuk langsung mengubah atau menambah stok material ini tanpa perlu mencari ulang.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
            setDismissedDuplicateQcode(qcode.trim().toUpperCase());
            setDuplicatePopup(null);
          }}
                  aria-label="Tutup peringatan"
                  className="w-8 h-8 -mr-1 -mt-1 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-3.5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#090D16] p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">QCODE</span>
                  <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white">
                    {duplicatePopup.existingMaterial.qcode}
                  </span>
                </div>

                <div className="flex items-start justify-between gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">
                    Nama Tersimpan
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white text-right break-words">
                    {duplicatePopup.existingMaterial.name}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    Stok Saat Ini
                  </span>
                  <span className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {Number(duplicatePopup.existingMaterial.currentStock) || 0}{' '}
                    {duplicatePopup.existingMaterial.unit}
                  </span>
                </div>

                {duplicatePopup.existingMaterial.description && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1">
                    <span className="block text-slate-500 dark:text-slate-400 font-medium">
                      Deskripsi Tersimpan
                    </span>
                    <p className="scroll-modern max-h-24 overflow-y-auto pr-1 text-slate-700 dark:text-slate-300 whitespace-pre-line break-words">
                      {duplicatePopup.existingMaterial.description}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
            setDismissedDuplicateQcode(qcode.trim().toUpperCase());
            setDuplicatePopup(null);
          }}
                  className="min-h-[42px] px-4 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Ubah QCODE
                </button>

                <button
                  type="button"
                  onClick={handleTriggerAutoEdit}
                  className="flex-1 min-h-[42px] px-4 rounded-xl text-xs font-extrabold bg-amber-500 hover:bg-amber-600 active:scale-[0.99] text-slate-950 shadow-md shadow-amber-500/20 inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Edit Material Ini</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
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
            className="scroll-modern w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111827] border border-red-300 dark:border-red-800 p-5 shadow-2xl space-y-4"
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
                <dd className="scroll-modern max-h-28 overflow-y-auto pr-1 text-[#0F172A] dark:text-[#F9FAFB] whitespace-pre-line break-words">{description.trim()}</dd>
              </div>
              <div className="px-3.5 py-2 flex justify-between gap-3">
                <dt className="text-[#475569] dark:text-[#9CA3AF]">Jumlah</dt>
                <dd className="font-mono font-bold text-[#0F172A] dark:text-[#F9FAFB] tabular-nums">
                  +{isEdit ? addedStockValue : Math.max(1, Number(addedQty) || 1)} {uom}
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
