import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Search,
  X,
} from 'lucide-react';
import type {
  Material,
  StockTransactionInput,
  TransactionType,
} from '../types/warehouse';
import { formatNumber } from '../utils/warehouse';

interface TransactionModalProps {
  isOpen: boolean;
  initialType: TransactionType;
  initialMaterialId?: string;
  materials: Material[];
  onClose: () => void;
  onSubmit: (payload: StockTransactionInput & { description?: string }) => Promise<void>;
}

const MAX_SUGGESTIONS = 8;

export function TransactionModal({
  isOpen,
  initialType,
  initialMaterialId,
  materials,
  onClose,
  onSubmit,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>(initialType);
  const [materialId, setMaterialId] = useState<string>('');
  const [materialSearch, setMaterialSearch] = useState<string>('');
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const [quantity, setQuantity] = useState<string>('1');
  const [party, setParty] = useState<string>('');
  const [pic, setPic] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setType(initialType);
      const preselected =
        (initialMaterialId && materials.find((m) => m.id === initialMaterialId)) ||
        null;
      setMaterialId(preselected?.id ?? '');
      setMaterialSearch(preselected ? `${preselected.qcode} — ${preselected.name}` : '');
      setDropdownOpen(false);
      setQuantity('1');
      setParty('');
      setPic('');
      setNotes('');
      setErrorMsg('');
      setConfirmOpen(false);
    }
  }, [isOpen, initialType, initialMaterialId, materials]);

  const selectedMaterial = useMemo(
    () => materials.find((m) => m.id === materialId) ?? null,
    [materials, materialId]
  );

  const filteredMaterials = useMemo(() => {
    const q = materialSearch.trim().toLowerCase();
    if (!q) return materials.slice(0, MAX_SUGGESTIONS);
    return materials
      .filter(
        (m) =>
          m.qcode.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q) ||
          (m.description || '').toLowerCase().includes(q)
      )
      .slice(0, MAX_SUGGESTIONS);
  }, [materials, materialSearch]);

  if (!isOpen) return null;

  const parsedQty = Number(quantity);
  const currentStock = selectedMaterial?.currentStock ?? 0;
  const projectedStock =
    selectedMaterial && Number.isFinite(parsedQty) && parsedQty > 0
      ? type === 'MASUK'
        ? currentStock + parsedQty
        : currentStock - parsedQty
      : currentStock;

  const isInsufficient = type === 'KELUAR' && projectedStock < 0;

  const isFormValid =
    Boolean(selectedMaterial) &&
    Number.isFinite(parsedQty) &&
    parsedQty > 0 &&
    !isInsufficient &&
    party.trim().length > 0 &&
    (type === 'MASUK' || pic.trim().length > 0);

  const adjustQuantity = (delta: number) => {
    const base = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 0;
    const next = Math.max(1, base + delta);
    setQuantity(String(next));
    setErrorMsg('');
  };

  const executeSubmit = async () => {
    if (!selectedMaterial) return;
    setConfirmOpen(false);
    setErrorMsg('');

    try {
      setIsSubmitting(true);
      await onSubmit({
        materialId: selectedMaterial.id,
        type,
        quantity: parsedQty,
        party: party.trim(),
        pic: pic.trim(),
        notes: notes.trim(),
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan transaksi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedMaterial) {
      setErrorMsg('Silakan pilih material dari daftar pencarian terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setErrorMsg('Jumlah harus lebih dari 0.');
      return;
    }
    if (isInsufficient) {
      setErrorMsg(
        `Stok tidak cukup! Stok tersedia hanya ${formatNumber(currentStock)} ${selectedMaterial.unit}.`
      );
      return;
    }
    if (!party.trim()) {
      setErrorMsg(
        type === 'MASUK' ? 'Pemasok / Asal wajib diisi.' : 'Penerima / Divisi wajib diisi.'
      );
      return;
    }
    if (type === 'KELUAR' && !pic.trim()) {
      setErrorMsg('Nama PIC / Pengambil wajib diisi.');
      return;
    }

    setConfirmOpen(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-surface border border-line shadow-2xl overflow-hidden">
        <div className="sm:hidden pt-2 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full bg-ink-soft/30" />
        </div>

        <div className="px-5 py-3 border-b border-line flex items-center justify-between gap-3">
          <h2 id="tx-modal-title" className="font-display text-base font-bold">
            Catat Transaksi Stok
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="w-9 h-9 flex items-center justify-center rounded-xl text-ink-soft hover:bg-surface-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-2 border border-line">
            <button
              type="button"
              onClick={() => {
                setType('MASUK');
                setErrorMsg('');
              }}
              className={`min-h-[38px] inline-flex items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                type === 'MASUK'
                  ? 'bg-in text-white shadow-xs'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Material Masuk</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setType('KELUAR');
                setErrorMsg('');
              }}
              className={`min-h-[38px] inline-flex items-center justify-center gap-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                type === 'KELUAR'
                  ? 'bg-out text-white shadow-xs'
                  : 'text-ink-soft hover:text-ink'
              }`}
            >
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Material Keluar</span>
            </button>
          </div>

          <div className="relative">
            <label
              htmlFor="tx-material-search"
              className="block text-xs font-bold text-ink-soft mb-1"
            >
              Pilih Material (Ketik Qcode atau Nama) *
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-ink-soft absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="tx-material-search"
                type="text"
                autoComplete="off"
                value={materialSearch}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setMaterialSearch(e.target.value);
                  setMaterialId('');
                  setDropdownOpen(true);
                }}
                placeholder="Cari Qcode atau nama material..."
                className="w-full min-h-[40px] pl-9 pr-9 py-1.5 rounded-xl border border-line bg-surface-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand"
              />
              {materialSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setMaterialSearch('');
                    setMaterialId('');
                    setDropdownOpen(true);
                  }}
                  aria-label="Hapus pilihan material"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-ink-soft hover:bg-surface cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {dropdownOpen && (
              <div className="mt-1 rounded-xl border border-line bg-surface shadow-lg max-h-48 overflow-y-auto divide-y divide-line">
                {filteredMaterials.length === 0 ? (
                  <p className="px-3.5 py-2.5 text-xs text-ink-soft">
                    Material tidak ditemukan.
                  </p>
                ) : (
                  filteredMaterials.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMaterialId(m.id);
                        setMaterialSearch(`${m.qcode} — ${m.name}`);
                        setDropdownOpen(false);
                        setErrorMsg('');
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-surface-2 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-ink truncate">
                          {m.qcode}
                        </p>
                        <p className="text-xs text-ink-soft truncate">{m.name}</p>
                      </div>
                      <span className="font-mono text-xs font-bold tabular-nums text-ink shrink-0">
                        {formatNumber(m.currentStock)} {m.unit}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {selectedMaterial && (
            <div className="p-3 rounded-xl bg-surface-2 border border-line flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink truncate">{selectedMaterial.name}</p>
                <p className="text-[11px] text-ink-soft truncate">
                  {selectedMaterial.description || 'Tidak ada deskripsi'}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[11px] text-ink-soft block">Proyeksi Stok</span>
                <span
                  className={`font-mono text-sm font-extrabold tabular-nums ${
                    isInsufficient ? 'text-out' : 'text-ink'
                  }`}
                >
                  {formatNumber(projectedStock)} {selectedMaterial.unit}
                </span>
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="tx-qty"
              className="block text-xs font-bold text-ink-soft mb-1"
            >
              Jumlah {selectedMaterial ? `(${selectedMaterial.unit})` : ''} *
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustQuantity(-1)}
                aria-label="Kurangi jumlah"
                className="w-9 h-9 rounded-xl border border-line bg-surface-2 font-mono text-sm font-bold cursor-pointer"
              >
                -
              </button>
              <input
                id="tx-qty"
                type="number"
                min="0.01"
                step="any"
                required
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  setErrorMsg('');
                }}
                className="flex-1 h-9 px-3 rounded-xl border border-line bg-surface-2 text-center font-mono text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-brand"
              />
              <button
                type="button"
                onClick={() => adjustQuantity(1)}
                aria-label="Tambah jumlah"
                className="w-9 h-9 rounded-xl border border-line bg-surface-2 font-mono text-sm font-bold cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-party"
                className="block text-xs font-bold text-ink-soft mb-1"
              >
                {type === 'MASUK' ? 'Pemasok / Asal *' : 'Penerima / Divisi *'}
              </label>
              <input
                id="tx-party"
                type="text"
                required
                value={party}
                onChange={(e) => {
                  setParty(e.target.value);
                  setErrorMsg('');
                }}
                placeholder={
                  type === 'MASUK' ? 'Contoh: PT Sumber Jaya' : 'Contoh: Divisi Maintenance'
                }
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-line bg-surface-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>

            <div>
              <label
                htmlFor="tx-pic"
                className="block text-xs font-bold text-ink-soft mb-1"
              >
                {type === 'MASUK' ? 'PIC / Penerima' : 'PIC / Pengambil *'}
              </label>
              <input
                id="tx-pic"
                type="text"
                required={type === 'KELUAR'}
                value={pic}
                onChange={(e) => {
                  setPic(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Nama petugas / pengambil"
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-line bg-surface-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-notes"
              className="block text-xs font-bold text-ink-soft mb-1"
            >
              Catatan / Keterangan
            </label>
            <input
              id="tx-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Opsional (nomor surat jalan, keperluan, dll.)"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-line bg-surface-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-2.5 rounded-xl text-xs font-bold bg-out-soft text-out border border-out/40"
            >
              {errorMsg}
            </div>
          )}

          <div className="pt-1 flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl text-sm font-bold border border-line hover:bg-surface-2 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isFormValid}
              className={`flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-xl text-sm font-bold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                type === 'MASUK'
                  ? 'bg-in hover:brightness-110'
                  : 'bg-out hover:brightness-110'
              }`}
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isSubmitting
                  ? 'Menyimpan...'
                  : type === 'MASUK'
                    ? 'Input Material Masuk'
                    : 'Keluar Material'}
              </span>
            </button>
          </div>
        </form>
      </div>

      {confirmOpen && selectedMaterial && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-confirm-title"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-surface border border-line p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h3 id="tx-confirm-title" className="font-display text-base font-bold text-ink">
                Konfirmasi {type === 'MASUK' ? 'Material Masuk' : 'Material Keluar'}
              </h3>
              <p className="text-sm text-ink-soft">
                Apakah data {type === 'MASUK' ? 'material masuk' : 'material keluar'} ini sudah sesuai?
              </p>
            </div>

            <dl className="rounded-xl border border-line bg-surface-2 divide-y divide-line text-xs">
              <div className="flex justify-between gap-3 px-3.5 py-2">
                <dt className="text-ink-soft">Qcode</dt>
                <dd className="font-mono font-bold text-ink">{selectedMaterial.qcode}</dd>
              </div>
              <div className="flex justify-between gap-3 px-3.5 py-2">
                <dt className="text-ink-soft">Nama Material</dt>
                <dd className="font-semibold text-ink text-right">{selectedMaterial.name}</dd>
              </div>
              <div className="flex justify-between gap-3 px-3.5 py-2">
                <dt className="text-ink-soft">Jumlah</dt>
                <dd className="font-mono font-bold text-ink tabular-nums">
                  {type === 'MASUK' ? '+' : '-'}
                  {formatNumber(parsedQty)} {selectedMaterial.unit}
                </dd>
              </div>
              <div className="flex justify-between gap-3 px-3.5 py-2">
                <dt className="text-ink-soft">
                  {type === 'MASUK' ? 'Pemasok / Asal' : 'Penerima / Divisi'}
                </dt>
                <dd className="font-semibold text-ink text-right">{party.trim()}</dd>
              </div>
              {pic.trim() && (
                <div className="flex justify-between gap-3 px-3.5 py-2">
                  <dt className="text-ink-soft">PIC</dt>
                  <dd className="font-semibold text-ink text-right">{pic.trim()}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3 px-3.5 py-2">
                <dt className="text-ink-soft">Stok Setelah Transaksi</dt>
                <dd className="font-mono font-extrabold text-ink tabular-nums">
                  {formatNumber(projectedStock)} {selectedMaterial.unit}
                </dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-[40px] px-4 rounded-xl text-xs font-bold border border-line hover:bg-surface-2 cursor-pointer"
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                onClick={executeSubmit}
                disabled={isSubmitting}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-50 cursor-pointer ${
                  type === 'MASUK'
                    ? 'bg-in hover:brightness-110'
                    : 'bg-out hover:brightness-110'
                }`}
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
