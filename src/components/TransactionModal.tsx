import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Minus, Plus, Search, X } from 'lucide-react';
import type {
  Material,
  StockTransactionInput,
  TransactionType,
} from '../types/warehouse';

interface TransactionModalProps {
  isOpen: boolean;
  initialType: TransactionType;
  initialMaterialId?: string;
  materials: Material[];
  onClose: () => void;
  onSubmit: (payload: StockTransactionInput & { description?: string }) => Promise<void>;
}

function getTodayDateInput(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const LABEL_CLASS = 'block text-[13px] font-medium text-slate-500 dark:text-slate-400 mb-1.5';

const INPUT_CLASS =
  'w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-orange-400 dark:focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10';

const STEPPER_BTN_CLASS =
  'w-11 h-11 shrink-0 rounded-xl border border-slate-200 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer';

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  initialMaterialId,
  materials,
  onClose,
  onSubmit,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [takerName, setTakerName] = useState('');
  const [usageArea, setUsageArea] = useState('');
  const [exitDate, setExitDate] = useState(getTodayDateInput);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setQuantity(1);
    setTakerName('');
    setUsageArea('');
    setExitDate(getTodayDateInput());

    if (initialMaterialId) {
      const found = materials.find((m) => m.id === initialMaterialId);
      setSelectedMaterialId(found ? found.id : '');
      setSearchQuery(found ? found.qcode : '');
    } else {
      setSelectedMaterialId('');
      setSearchQuery('');
    }
  }, [isOpen, initialMaterialId, materials]);

  // Tekan Esc untuk menutup modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return materials.slice(0, 8);
    return materials.filter(
      (m) =>
        m.qcode.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q)
    );
  }, [materials, searchQuery]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    const q = value.trim().toLowerCase();
    if (!q) {
      setSelectedMaterialId('');
      return;
    }
    const exactMatch = materials.find(
      (m) => m.qcode.toLowerCase() === q || m.name.toLowerCase() === q
    );
    if (exactMatch) {
      setSelectedMaterialId(exactMatch.id);
    } else if (filteredMaterials.length === 1) {
      setSelectedMaterialId(filteredMaterials[0].id);
    } else {
      setSelectedMaterialId('');
    }
  };

  const selectedMaterial = useMemo(
    () => materials.find((m) => m.id === selectedMaterialId) ?? null,
    [materials, selectedMaterialId]
  );

  if (!isOpen) return null;

  const currentStock = selectedMaterial?.currentStock ?? 0;
  const remainingAfter = selectedMaterial ? Math.max(0, currentStock - quantity) : 0;
  const unit = selectedMaterial?.unit ?? '';

  const clearSelection = () => {
    setSelectedMaterialId('');
    setSearchQuery('');
    setQuantity(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedMaterial) {
      setErrorMsg('Silakan cari dan pilih material terlebih dahulu.');
      return;
    }
    if (quantity <= 0) {
      setErrorMsg('Jumlah material keluar harus minimal 1.');
      return;
    }
    if (quantity > currentStock) {
      setErrorMsg(
        `Stok tidak mencukupi (tersedia ${currentStock} ${selectedMaterial.unit}).`
      );
      return;
    }
    if (!takerName.trim()) {
      setErrorMsg('Nama pengambil wajib diisi.');
      return;
    }
    if (!usageArea.trim()) {
      setErrorMsg('Area penggunaan wajib diisi.');
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit({
        materialId: selectedMaterial.id,
        type: 'KELUAR',
        quantity,
        party: takerName.trim(),
        pic: usageArea.trim(),
        notes: exitDate ? `Tanggal Keluar: ${exitDate}` : '',
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal mencatat material keluar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-[18px] h-[18px]" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="tx-modal-title"
                className="font-display text-[17px] font-bold leading-tight text-slate-900 dark:text-white"
              >
                Input Material Keluar
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Catat pengambilan material dari gudang
              </p>
            </div>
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

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
          <div className="px-6 pb-5 space-y-5 overflow-y-auto">
            {/* Cari material */}
            <div>
              <label htmlFor="tx-search" className={LABEL_CLASS}>
                Material
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="tx-search"
                  type="text"
                  autoComplete="off"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Cari QCODE atau nama material"
                  className={`${INPUT_CLASS} pl-10`}
                />
              </div>

              {searchQuery.trim() !== '' && !selectedMaterial && (
                <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-lg divide-y divide-slate-100 dark:divide-slate-700/70">
                  {filteredMaterials.length > 0 ? (
                    filteredMaterials.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedMaterialId(item.id);
                          setSearchQuery(item.qcode);
                          setQuantity(1);
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-[13px] hover:bg-slate-50 dark:hover:bg-slate-700/60 flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-semibold font-mono text-slate-900 dark:text-white">
                            {item.qcode}
                          </span>
                          <span className="mx-1.5 text-slate-300 dark:text-slate-600">·</span>
                          <span className="text-slate-600 dark:text-slate-300">{item.name}</span>
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {item.currentStock} {item.unit}
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className="px-3.5 py-3 text-[13px] text-slate-500 dark:text-slate-400">
                      Tidak ada material yang cocok
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Ringkasan material terpilih (QCODE, nama, deskripsi, stok) */}
            {selectedMaterial ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-mono font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                      {selectedMaterial.qcode}
                    </p>
                    <p className="mt-0.5 text-[15px] font-semibold leading-snug text-slate-900 dark:text-white">
                      {selectedMaterial.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="shrink-0 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  >
                    Ganti
                  </button>
                </div>

                {selectedMaterial.description && (
                  <p className="mt-2 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400 line-clamp-2">
                    {selectedMaterial.description}
                  </p>
                )}

                <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-700/50 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Stok tersedia</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      currentStock <= 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {currentStock} {unit}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 px-4 py-5 text-center text-[13px] text-slate-400 dark:text-slate-500">
                Detail material akan tampil di sini setelah dipilih
              </div>
            )}

            {/* Jumlah & tanggal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="tx-qty" className="text-[13px] font-medium text-slate-500 dark:text-slate-400">
                    Jumlah{unit ? ` (${unit})` : ''}
                  </label>
                  {quantity !== 1 && (
                    <button
                      type="button"
                      onClick={() => setQuantity(1)}
                      className="text-xs font-medium text-orange-600 hover:text-orange-700 dark:text-orange-400 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                    disabled={quantity <= 1}
                    aria-label="Kurangi 1"
                    className={STEPPER_BTN_CLASS}
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <input
                    id="tx-qty"
                    type="number"
                    min={1}
                    max={selectedMaterial ? selectedMaterial.currentStock : undefined}
                    value={quantity}
                    onChange={(e) => {
                      const val = Math.max(1, Number(e.target.value) || 1);
                      setQuantity(
                        selectedMaterial ? Math.min(selectedMaterial.currentStock, val) : val
                      );
                    }}
                    className={`${INPUT_CLASS} min-w-0 text-center font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((prev) =>
                        selectedMaterial
                          ? Math.min(selectedMaterial.currentStock, prev + 1)
                          : prev + 1
                      )
                    }
                    disabled={selectedMaterial ? quantity >= selectedMaterial.currentStock : false}
                    aria-label="Tambah 1"
                    className={STEPPER_BTN_CLASS}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
                {selectedMaterial && (
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    Sisa setelah keluar:{' '}
                    <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                      {remainingAfter} {unit}
                    </span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="tx-date" className={LABEL_CLASS}>
                  Tanggal keluar
                </label>
                <input
                  id="tx-date"
                  type="date"
                  value={exitDate}
                  onChange={(e) => setExitDate(e.target.value)}
                  className={`${INPUT_CLASS} [color-scheme:light] dark:[color-scheme:dark]`}
                />
              </div>
            </div>

            {/* Pengambil & area */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tx-taker" className={LABEL_CLASS}>
                  Nama pengambil
                </label>
                <input
                  id="tx-taker"
                  type="text"
                  required
                  value={takerName}
                  onChange={(e) => setTakerName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="tx-area" className={LABEL_CLASS}>
                  Area penggunaan
                </label>
                <input
                  id="tx-area"
                  type="text"
                  required
                  value={usageArea}
                  onChange={(e) => setUsageArea(e.target.value)}
                  placeholder="Contoh: Jalur Produksi A"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-xl text-[13px] font-medium bg-red-50 text-red-700 border border-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60"
              >
                {errorMsg}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedMaterial || currentStock <= 0}
              className="h-11 px-6 rounded-xl text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] shadow-sm transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : 'Catat Material Keluar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};