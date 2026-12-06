import { useState, type ComponentType, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ChevronDown,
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

/* ------------------------------------------------------------------ */
/* Pola kelas bersama (satu sumber agar tampilan konsisten)           */
/* ------------------------------------------------------------------ */
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';
const PANEL = 'rounded-xl bg-surface border border-line overflow-hidden';
const ROW = 'px-4 py-2.5 hover:bg-surface-2 transition-colors';
const TEXT_LINK = `inline-flex items-center gap-1 h-9 sm:h-8 px-1 text-xs font-semibold text-brand hover:underline whitespace-nowrap shrink-0 cursor-pointer rounded ${FOCUS_RING}`;

/* ------------------------------------------------------------------ */
/* Komponen kecil yang dipakai ulang                                  */
/* ------------------------------------------------------------------ */
type Tone = 'neutral' | 'warn' | 'danger';

function KpiCard({
  label,
  value,
  caption,
  icon: Icon,
  tone = 'neutral',
  onClick,
}: {
  label: string;
  value: number;
  caption: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  tone?: Tone;
  onClick: () => void;
}) {
  // Warna hanya muncul saat ada hal yang perlu perhatian
  const valueTone = tone === 'warn' ? 'text-warn' : tone === 'danger' ? 'text-out' : 'text-ink';
  const iconTone = tone === 'warn' ? 'text-warn' : tone === 'danger' ? 'text-out' : 'text-ink-soft';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left p-4 rounded-xl bg-surface border border-line hover:bg-surface-2 transition-colors cursor-pointer ${FOCUS_RING}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink-soft">{label}</span>
        <Icon className={`w-4 h-4 shrink-0 ${iconTone}`} aria-hidden="true" />
      </div>
      <p
        className={`mt-2 font-display text-2xl font-bold leading-none tabular-nums ${valueTone}`}
      >
        {formatNumber(value)}
      </p>
      <p className="mt-1.5 text-xs text-ink-soft truncate">{caption}</p>
    </button>
  );
}

function Panel({
  label,
  title,
  count,
  subtitle,
  open,
  onToggle,
  actionLabel,
  onAction,
  children,
}: {
  label: string;
  title: string;
  count: number;
  subtitle: string;
  open: boolean;
  onToggle: () => void;
  actionLabel: string;
  onAction: () => void;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} className={PANEL}>
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 ${
          open ? 'border-b border-line' : ''
        }`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className={`flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer rounded-lg ${FOCUS_RING}`}
        >
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-ink-soft transition-transform duration-150 ${
              open ? '' : '-rotate-90'
            }`}
            aria-hidden="true"
          />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-ink truncate">{title}</h2>
              <span className="px-1.5 py-0.5 rounded-md bg-surface-2 text-[11px] font-semibold text-ink-soft tabular-nums">
                {formatNumber(count)}
              </span>
            </span>
            <span className="block mt-0.5 text-xs text-ink-soft truncate">{subtitle}</span>
          </span>
        </button>

        <button type="button" onClick={onAction} className={TEXT_LINK}>
          <span>{actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
      {open && children}
    </section>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  title: string;
  description: string;
}) {
  return (
    <div className="px-4 py-8 text-center">
      <span className="mx-auto w-10 h-10 rounded-full bg-surface-2 text-ink-soft flex items-center justify-center">
        <Icon className="w-5 h-5" aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      <p className="mt-1 text-xs text-ink-soft max-w-xs mx-auto">{description}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Halaman Dashboard                                                  */
/* ------------------------------------------------------------------ */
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
  const todayLogs = logs.filter((l) => isToday(l.createdAt));

  const criticalItems = sortMaterialsByUrgency(
    materials.filter((m) => getStockStatus(m.currentStock, m.minStock) !== 'AMAN')
  );

  const recentLogs = logs.slice(0, 6);

  if (isLoading) {
    return (
      <div className="space-y-5 animate-pulse" role="status" aria-label="Memuat dashboard">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[92px] rounded-xl bg-surface border border-line" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
          <div className="xl:col-span-3 h-64 rounded-xl bg-surface border border-line" />
          <div className="xl:col-span-2 h-64 rounded-xl bg-surface border border-line" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section
        aria-label="Ringkasan KPI Gudang"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <KpiCard
          label="Total Material"
          value={totalMaterials}
          caption="QCODE aktif terdaftar"
          icon={Boxes}
          onClick={() => onNavigateMaterials('ALL')}
        />
        <KpiCard
          label="Perlu Restock"
          value={lowStockItems.length}
          caption="Di bawah batas minimum"
          icon={AlertTriangle}
          tone={lowStockItems.length > 0 ? 'warn' : 'neutral'}
          onClick={() => onNavigateMaterials('MENIPIS')}
        />
        <KpiCard
          label="Stok Habis"
          value={outOfStockItems.length}
          caption="Stok 0 tersedia"
          icon={XOctagon}
          tone={outOfStockItems.length > 0 ? 'danger' : 'neutral'}
          onClick={() => onNavigateMaterials('HABIS')}
        />
        <KpiCard
          label="Aktivitas Hari Ini"
          value={todayLogs.length}
          caption="Transaksi masuk & keluar"
          icon={Activity}
          onClick={onNavigateLogbook}
        />
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 items-start">
        <div className="xl:col-span-3">
          <Panel
            label="Material Kritis"
            title="Material Kritis"
            count={criticalItems.length}
            subtitle="Prioritas restock: stok habis dan di bawah batas minimum"
            open={criticalOpen}
            onToggle={() => setCriticalOpen((prev) => !prev)}
            actionLabel="Lihat semua"
            onAction={() => onNavigateMaterials('MENIPIS')}
          >
            {criticalItems.length === 0 ? (
              <EmptyState
                icon={PackageCheck}
                title="Semua stok dalam kondisi aman"
                description="Tidak ada material yang habis atau di bawah batas minimum saat ini."
              />
            ) : (
              <ul className="divide-y divide-line">
                {criticalItems.map((item) => {
                  const status = getStockStatus(item.currentStock, item.minStock);
                  return (
                    <li key={item.id} className={`${ROW} flex flex-wrap items-center gap-x-3 gap-y-2`}>
                      <div className="basis-full sm:basis-0 sm:flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{item.name}</p>
                        <p className="mt-0.5 text-xs text-ink-soft truncate">
                          <span className="font-mono">{item.qcode}</span>
                          {item.location && item.location !== '-' && <> · {item.location}</>}
                          {item.category && <> · {item.category}</>}
                        </p>
                      </div>

                      <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-3">
                        <StockStatusBadge status={status} />
                        <div className="text-right">
                          <p className="font-mono text-sm font-semibold tabular-nums text-ink leading-tight">
                            {formatNumber(item.currentStock)}{' '}
                            <span className="text-xs font-normal text-ink-soft">{item.unit}</span>
                          </p>
                          <p className="text-[11px] text-ink-soft tabular-nums leading-tight">
                            Min. {formatNumber(item.minStock)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onQuickTransaction('MASUK', item.id)}
                          aria-label={`Restock ${item.name}`}
                          className={`inline-flex items-center justify-center gap-1.5 h-9 sm:h-8 px-3 rounded-lg text-xs font-semibold border border-line text-brand hover:bg-brand-soft transition-colors whitespace-nowrap shrink-0 cursor-pointer ${FOCUS_RING}`}
                        >
                          <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Restock</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        <div className="xl:col-span-2">
          <Panel
            label="Aktivitas Terbaru"
            title="Aktivitas Terbaru"
            count={recentLogs.length}
            subtitle="Pergerakan stok terakhir di gudang"
            open={recentLogsOpen}
            onToggle={() => setRecentLogsOpen((prev) => !prev)}
            actionLabel="Logbook"
            onAction={onNavigateLogbook}
          >
            {recentLogs.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Belum ada aktivitas"
                description="Transaksi masuk dan keluar yang tercatat akan tampil di sini."
              />
            ) : (
              <ul className="divide-y divide-line">
                {recentLogs.map((log) => {
                  const meta = [formatShortTime(log.createdAt), log.party, log.pic]
                    .filter((v) => v && v !== '-')
                    .join(' · ');
                  return (
                    <li key={log.id} className={`${ROW} flex items-start justify-between gap-3`}>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <TransactionBadge type={log.type} />
                          <p className="text-sm font-medium text-ink truncate">{log.materialName}</p>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-soft truncate">{meta}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`font-mono text-sm font-semibold tabular-nums leading-tight ${
                            log.type === 'MASUK' ? 'text-ok' : 'text-crit'
                          }`}
                        >
                          {log.type === 'MASUK' ? '+' : '-'}
                          {formatNumber(log.quantity)} {log.materialUnit}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-ink-soft leading-tight">
                          {formatNumber(log.stockBefore)} → {formatNumber(log.stockAfter)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
