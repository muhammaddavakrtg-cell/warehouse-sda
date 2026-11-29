import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PackageCheck,
  XOctagon,
} from 'lucide-react';
import type { Material, StockLog, StockStatus, TransactionType } from '../types/warehouse';
import {
  formatNumber,
  formatShortTime,
  getStockStatus,
  isToday,
  sortMaterialsByUrgency,
} from '../utils/warehouse';
import { StockStatusBadge, TransactionBadge } from './StatusBadge';

interface DashboardViewProps {
  materials: Material[];
  logs: StockLog[];
  isLoading: boolean;
  canEdit?: boolean;
  onQuickTransaction: (type: TransactionType, materialId?: string) => void;
  onNavigateMaterials: (statusFilter?: StockStatus | 'ALL') => void;
  onNavigateLogbook: () => void;
}

type Tone = 'brand' | 'warn' | 'out' | 'ok';

const TONES: Record<Tone, { tile: string; value: string; hover: string }> = {
  brand: { tile: 'bg-brand-soft text-brand', value: 'text-ink', hover: 'hover:border-brand' },
  warn: { tile: 'bg-warn-soft text-warn', value: 'text-warn', hover: 'hover:border-warn' },
  out: { tile: 'bg-out-soft text-out', value: 'text-out', hover: 'hover:border-out' },
  ok: { tile: 'bg-ok-soft text-ok', value: 'text-ink', hover: 'hover:border-ok' },
};

interface KpiCardProps {
  label: string;
  value: number;
  hint: string;
  icon: typeof Boxes;
  tone: Tone;
  highlight?: boolean;
  onClick: () => void;
}

function KpiCard({ label, value, hint, icon: Icon, tone, highlight = false, onClick }: KpiCardProps) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left p-4 sm:p-5 rounded-2xl bg-surface border border-line ${t.hover} transition-colors cursor-pointer`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm sm:text-base font-semibold text-ink-soft">{label}</span>
        <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${t.tile}`}>
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
      </div>
      <p
        className={`mt-3 text-3xl sm:text-4xl font-display font-extrabold tabular-nums tracking-tight ${
          highlight && value > 0 ? t.value : 'text-ink'
        }`}
      >
        {formatNumber(value)}
      </p>
      <p className="mt-1 text-sm text-ink-soft">{hint}</p>
    </button>
  );
}

export function DashboardView({
  materials,
  logs,
  isLoading,
  onQuickTransaction,
  onNavigateMaterials,
  onNavigateLogbook,
}: DashboardViewProps) {
  const [criticalOpen, setCriticalOpen] = useState(true);
  const [recentLogsOpen, setRecentLogsOpen] = useState(true);

  const totalMaterials = materials.length;
  const lowStockItems = materials.filter(
    (m) => getStockStatus(m.currentStock, m.minStock) === 'MENIPIS'
  );
  const outOfStockItems = materials.filter(
    (m) => getStockStatus(m.currentStock, m.minStock) === 'HABIS'
  );
  const safeCount = totalMaterials - lowStockItems.length - outOfStockItems.length;
  const todayLogs = logs.filter((l) => isToday(l.createdAt));

  const criticalItems = sortMaterialsByUrgency(
    materials.filter((m) => getStockStatus(m.currentStock, m.minStock) !== 'AMAN')
  );

  const recentLogs = logs.slice(0, 6);

  const pct = (n: number) => (totalMaterials > 0 ? (n / totalMaterials) * 100 : 0);
  const healthParts = [
    { key: 'aman', label: 'Aman', count: safeCount, bar: 'bg-ok', dot: 'bg-ok' },
    { key: 'menipis', label: 'Perlu restock', count: lowStockItems.length, bar: 'bg-warn', dot: 'bg-warn' },
    { key: 'habis', label: 'Habis', count: outOfStockItems.length, bar: 'bg-out', dot: 'bg-out' },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-surface border border-line" />
          ))}
        </div>
        <div className="h-24 rounded-2xl bg-surface border border-line" />
        <div className="h-72 rounded-2xl bg-surface border border-line" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section aria-label="Ringkasan KPI Gudang" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          label="Total Material"
          value={totalMaterials}
          hint="QCODE aktif terdaftar"
          icon={Boxes}
          tone="brand"
          onClick={() => onNavigateMaterials('ALL')}
        />
        <KpiCard
          label="Perlu Restock"
          value={lowStockItems.length}
          hint="Di bawah batas minimum"
          icon={AlertTriangle}
          tone="warn"
          highlight
          onClick={() => onNavigateMaterials('MENIPIS')}
        />
        <KpiCard
          label="Stok Habis"
          value={outOfStockItems.length}
          hint="Stok 0 tersedia"
          icon={XOctagon}
          tone="out"
          highlight
          onClick={() => onNavigateMaterials('HABIS')}
        />
        <KpiCard
          label="Aktivitas Hari Ini"
          value={todayLogs.length}
          hint="Transaksi masuk & keluar"
          icon={Activity}
          tone="ok"
          onClick={onNavigateLogbook}
        />
      </section>

      <section aria-label="Kondisi stok" className="rounded-2xl bg-surface border border-line p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <h2 className="font-display text-lg font-bold">Kondisi stok</h2>
          <p className="text-sm sm:text-base text-ink-soft tabular-nums">
            <strong className="text-ink">{formatNumber(safeCount)}</strong> dari{' '}
            {formatNumber(totalMaterials)} material dalam kondisi aman
          </p>
        </div>

        {totalMaterials > 0 && (
          <div
            role="img"
            aria-label={`Aman ${safeCount}, perlu restock ${lowStockItems.length}, habis ${outOfStockItems.length}`}
            className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-surface-2"
          >
            {healthParts.map((p) =>
              p.count > 0 ? (
                <span key={p.key} className={p.bar} style={{ width: `${pct(p.count)}%` }} />
              ) : null
            )}
          </div>
        )}

        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm sm:text-base">
          {healthParts.map((p) => (
            <li key={p.key} className="inline-flex items-center gap-2 text-ink-soft">
              <span className={`w-3 h-3 rounded-full ${p.dot}`} aria-hidden="true" />
              {p.label}
              <strong className="text-ink tabular-nums">{formatNumber(p.count)}</strong>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-5 items-start">
        <section
          aria-label="Material Kritis"
          className="lg:col-span-3 rounded-2xl bg-surface border border-line overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-4 border-b border-line flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCriticalOpen((prev) => !prev)}
              aria-expanded={criticalOpen}
              className="flex-1 flex items-center justify-between gap-3 text-left cursor-pointer group min-w-0"
            >
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold group-hover:text-brand transition-colors">
                  Perlu tindakan ({formatNumber(criticalItems.length)})
                </h2>
                <p className="text-sm text-ink-soft mt-0.5">
                  Prioritas restock: item habis dan di bawah batas minimum
                </p>
              </div>
              <span className="w-9 h-9 rounded-lg border border-line flex items-center justify-center shrink-0">
                {criticalOpen ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateMaterials('MENIPIS')}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-bold text-brand hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <span>Lihat semua</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {criticalOpen &&
            (criticalItems.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-ok-soft text-ok flex items-center justify-center">
                  <PackageCheck className="w-7 h-7" aria-hidden="true" />
                </div>
                <p className="mt-3 font-display font-bold text-lg">Semua stok dalam kondisi aman</p>
                <p className="mt-1 text-base text-ink-soft">
                  Tidak ada material yang habis atau di bawah batas minimum saat ini.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line max-h-[640px] overflow-y-auto">
                {criticalItems.map((item) => {
                  const status = getStockStatus(item.currentStock, item.minStock);
                  return (
                    <li
                      key={item.id}
                      className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-2 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-base font-bold text-ink">{item.qcode}</p>
                        <p className="mt-0.5 font-normal text-base sm:text-lg leading-snug">{item.name}</p>
                        <div className="mt-2 flex items-center gap-3 flex-wrap">
                          <StockStatusBadge status={status} />
                          <span className="text-sm sm:text-base tabular-nums text-ink-soft">
                            Tersedia:{' '}
                            <strong className="text-ink">
                              {formatNumber(item.currentStock)} {item.unit}
                            </strong>{' '}
                            / Min. {formatNumber(item.minStock)} {item.unit}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onQuickTransaction('MASUK', item.id)}
                        className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl text-base font-bold bg-brand text-brand-ink hover:brightness-110 transition whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ArrowDownLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
                        <span>Restock</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ))}
        </section>

        <section
          aria-label="Aktivitas Terbaru"
          className="lg:col-span-2 rounded-2xl bg-surface border border-line overflow-hidden"
        >
          <div className="px-4 sm:px-5 py-4 border-b border-line flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setRecentLogsOpen((prev) => !prev)}
              aria-expanded={recentLogsOpen}
              className="flex-1 flex items-center justify-between gap-3 text-left cursor-pointer group min-w-0"
            >
              <div className="min-w-0">
                <h2 className="font-display text-lg sm:text-xl font-bold group-hover:text-brand transition-colors">
                  Aktivitas terbaru
                </h2>
                <p className="text-sm text-ink-soft mt-0.5">
                  {formatNumber(recentLogs.length)} pergerakan stok terakhir
                </p>
              </div>
              <span className="w-9 h-9 rounded-lg border border-line flex items-center justify-center shrink-0">
                {recentLogsOpen ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={onNavigateLogbook}
              className="hidden sm:inline-flex items-center gap-1.5 text-sm font-bold text-brand hover:underline whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <span>Logbook</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {recentLogsOpen &&
            (recentLogs.length === 0 ? (
              <div className="p-8 text-center text-base text-ink-soft">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-60" aria-hidden="true" />
                Belum ada aktivitas transaksi tercatat.
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {recentLogs.map((log) => (
                  <li
                    key={log.id}
                    className="p-4 sm:px-5 flex items-start justify-between gap-3 hover:bg-surface-2 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <TransactionBadge type={log.type} />
                        <span className="font-mono text-sm tabular-nums text-ink-soft">
                          {formatShortTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1.5 font-normal text-base leading-snug">{log.materialName}</p>
                      <p className="mt-0.5 text-sm text-ink-soft truncate">
                        {log.party} · {log.pic}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-base font-bold tabular-nums ${
                          log.type === 'MASUK' ? 'text-ok' : 'text-crit'
                        }`}
                      >
                        {log.type === 'MASUK' ? '+' : '-'}
                        {formatNumber(log.quantity)} {log.materialUnit}
                      </p>
                      <p className="mt-0.5 font-mono text-sm tabular-nums text-ink-soft">
                        {formatNumber(log.stockBefore)} → {formatNumber(log.stockAfter)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ))}
        </section>
      </div>
    </div>
  );
}