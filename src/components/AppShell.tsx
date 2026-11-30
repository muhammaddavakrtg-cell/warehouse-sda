import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageX,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import type { Material, StockLog, TransactionType } from '../types/warehouse';
import { BrandLogo } from './BrandLogo';
import { ClockCalendarCard } from './ClockCalendarCard';
import { NotificationBell, type NotificationItem } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';
import { WarehouseAiAssistant } from './WarehouseAiAssistant';

const SCROLLBAR_CSS = `
.scroll-modern { scrollbar-gutter: auto; }
.scroll-modern::-webkit-scrollbar { width: 10px; height: 10px; }
.scroll-modern::-webkit-scrollbar-track { background: transparent; }
.scroll-modern::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
.scroll-modern::-webkit-scrollbar-thumb {
  background-color: rgba(148, 163, 184, 0.22);
  border: 3px solid transparent;
  background-clip: padding-box;
  border-radius: 999px;
  transition: background-color 0.2s ease;
}
.scroll-modern:hover::-webkit-scrollbar-thumb { background-color: rgba(148, 163, 184, 0.5); }
.scroll-modern::-webkit-scrollbar-thumb:hover { background-color: rgba(148, 163, 184, 0.85); }
@supports not selector(::-webkit-scrollbar) {
  .scroll-modern { scrollbar-width: thin; scrollbar-color: rgba(148, 163, 184, 0.45) transparent; }
}
`;

const TRANSACTION_OPTIONS: {
  type: TransactionType;
  label: string;
  tagline: string;
  description: string;
  example: string;
  cta: string;
  icon: typeof ArrowDownLeft;
  iconClass: string;
  accentClass: string;
  cardClass: string;
}[] = [
  {
    type: 'MASUK',
    label: 'Material Masuk',
    tagline: 'Barang DATANG ke gudang',
    description:
      'Pilih ini jika ada material yang baru diterima dan disimpan di gudang. Stok material akan BERTAMBAH.',
    example: 'Contoh: kiriman dari supplier, material kembali dari produksi.',
    cta: 'Isi Material Masuk',
    icon: ArrowDownLeft,
    iconClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400',
    accentClass: 'text-emerald-700 dark:text-emerald-400',
    cardClass:
      'border-emerald-200 bg-emerald-50/50 hover:border-emerald-500 hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/20 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/40',
  },
  {
    type: 'KELUAR',
    label: 'Material Keluar',
    tagline: 'Barang DIAMBIL dari gudang',
    description:
      'Pilih ini jika ada material yang diambil dari gudang untuk dipakai atau dikirim keluar. Stok material akan BERKURANG.',
    example: 'Contoh: pemakaian untuk produksi, pengambilan untuk perbaikan.',
    cta: 'Isi Material Keluar',
    icon: ArrowUpRight,
    iconClass: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-400',
    accentClass: 'text-orange-700 dark:text-orange-400',
    cardClass:
      'border-orange-200 bg-orange-50/50 hover:border-orange-500 hover:bg-orange-50 dark:border-orange-900/60 dark:bg-orange-950/20 dark:hover:border-orange-500 dark:hover:bg-orange-950/40',
  },
];

function TransactionMenu({
  onSelect,
  variant,
}: {
  onSelect: (type: TransactionType) => void;
  variant: 'desktop' | 'mobile';
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Dirender lewat portal ke <body> supaya benar-benar di tengah layar
  // (header memakai backdrop-blur sehingga elemen fixed di dalamnya ikut terpotong).
  const dialog =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tx-choice-title"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-[#374151] shadow-2xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="tx-choice-title"
                    className="font-display text-base font-bold leading-tight text-[#0F172A] dark:text-[#F9FAFB]"
                  >
                    Catat Transaksi
                  </h2>
                  <p className="mt-0.5 text-xs text-[#475569] dark:text-[#9CA3AF]">
                    Apa yang terjadi pada material? Pilih salah satu di bawah ini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup"
                  className="w-8 h-8 -mr-1.5 -mt-1 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3">
                {TRANSACTION_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onSelect(opt.type);
                      }}
                      className={`group w-full text-left p-4 rounded-2xl border-2 transition-colors cursor-pointer ${opt.cardClass}`}
                    >
                      <span className="flex items-start gap-3.5">
                        <span
                          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${opt.iconClass}`}
                        >
                          <Icon className="w-6 h-6" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-base font-bold leading-tight text-[#0F172A] dark:text-[#F9FAFB]">
                            {opt.label}
                          </span>
                          <span className={`block mt-0.5 text-xs font-semibold ${opt.accentClass}`}>
                            {opt.tagline}
                          </span>
                        </span>
                      </span>
                      <span className="block mt-3 text-sm leading-relaxed text-[#334155] dark:text-[#D1D5DB]">
                        {opt.description}
                      </span>
                      <span className="block mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-[#9CA3AF]">
                        {opt.example}
                      </span>
                      <span className={`mt-3 inline-flex items-center gap-1.5 text-sm font-bold ${opt.accentClass}`}>
                        {opt.cta}
                        <ArrowRight
                          className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-4 text-center text-xs text-[#475569] dark:text-[#9CA3AF]">
                Anda akan langsung diarahkan ke halaman dan formulir pengisian.
              </p>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={
          variant === 'desktop'
            ? 'inline-flex items-center gap-2 px-4 h-10 rounded-xl text-sm font-bold bg-[#1D4ED8] text-white hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] dark:hover:bg-blue-400 transition-colors cursor-pointer whitespace-nowrap shrink-0'
            : 'w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-[#1D4ED8] text-white hover:bg-blue-800 dark:bg-[#3B82F6] dark:text-[#090D16] transition-colors cursor-pointer'
        }
      >
        <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Catat Transaksi</span>
      </button>
      {dialog}
    </>
  );
}

export type NavTab =
  | 'dashboard'
  | 'materials'
  | 'incoming'
  | 'outgoing'
  | 'depleted'
  | 'logbook'
  | 'users'
  | 'activity'
  | 'profile';

interface AppShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenTransaction: (defaultType: TransactionType) => void;
  isStaffLevel?: boolean;
  criticalCount: number;
  canEdit?: boolean;
  canManageUsers?: boolean;
  userName?: string;
  roleLabel?: string;
  onLogout?: () => void;
  notifications?: NotificationItem[];
  onOpenNotifications?: () => void;
  onDismissNotification?: (id: string) => void;
  onClearAllNotifications?: () => void;
  materials?: Material[];
  logs?: StockLog[];
  onQuickRestock?: (materialId: string) => void;
  children: ReactNode;
  avatarUrl?: string;
}

const NAV_ITEMS: { id: NavTab; label: string; mobileLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'materials', label: 'Master Material', mobileLabel: 'Material', icon: Boxes },
  { id: 'incoming', label: 'Material Masuk', mobileLabel: 'Masuk', icon: ArrowDownLeft },
  { id: 'outgoing', label: 'Material Keluar', mobileLabel: 'Keluar', icon: ArrowUpRight },
  { id: 'depleted', label: 'Material Habis', mobileLabel: 'Habis', icon: PackageX },
  { id: 'logbook', label: 'Logbook Audit', mobileLabel: 'Logbook', icon: ClipboardList },
  { id: 'users', label: 'Kelola User', mobileLabel: 'User', icon: Users },
  { id: 'activity', label: 'Log Aktivitas', mobileLabel: 'Log', icon: History },
  { id: 'profile', label: 'Profil Saya', mobileLabel: 'Profil', icon: UserRound },
];

export function AppShell({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  onOpenTransaction,
  isStaffLevel = true,
  criticalCount,
  canManageUsers = false,
  userName,
  avatarUrl,
  roleLabel,
  onLogout,
  notifications = [],
  onOpenNotifications,
  onDismissNotification,
  onClearAllNotifications,
  materials = [],
  logs = [],
  onQuickRestock,
  children,
}: AppShellProps) {
  const visibleNavItems = NAV_ITEMS.filter(
    (n) =>
      n.id !== 'depleted' &&
      n.id !== 'incoming' &&
      n.id !== 'outgoing' &&
      ((n.id !== 'users' && n.id !== 'activity') || canManageUsers)
  );
  const depletedCount = materials.filter((m) => Number(m.currentStock) <= 0).length;
  const currentTitle = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Main Dashboard';
  const userInitial = (userName || 'U').charAt(0).toUpperCase();
  const avatarNode = avatarUrl ? (
    <img
      src={avatarUrl}
      alt={userName}
      className="w-9 h-9 rounded-full object-cover border border-[#CBD5E1] dark:border-[#374151] shrink-0"
    />
  ) : (
    <div className="w-9 h-9 rounded-full bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/60 dark:text-[#3B82F6] flex items-center justify-center text-sm font-bold shrink-0">
      {userInitial}
    </div>
  );
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileCalendarOpen, setMobileCalendarOpen] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar-collapsed', next ? '1' : '0');
      } catch {
        /* abaikan jika penyimpanan browser tidak tersedia */
      }
      return next;
    });
  };

  const handleLogoutClick = () => {
    if (!onLogout) return;
    setMobileMenuOpen(false);
    onLogout();
  };

  const handleSelectTab = (tab: NavTab) => {
    onTabChange(tab);
    setMobileMenuOpen(false);
  };

  // Pilih jenis transaksi -> langsung pindah ke halaman masing-masing,
  // lalu langsung buka formulir isian (dikerjakan oleh onOpenTransaction).
  const handleStartTransaction = (type: TransactionType) => {
    onTabChange(type === 'MASUK' ? 'incoming' : 'outgoing');
    onOpenTransaction(type);
  };

  const renderMaterialsGroup = (mobile: boolean) => {
    const collapsed = !mobile && sidebarCollapsed;
    const expanded = collapsed || materialsOpen;
    const parentActive = activeTab === 'materials';
    const iconSize = collapsed ? 'w-5 h-5 shrink-0' : 'w-4 h-4 shrink-0';
    const goTab = (tab: NavTab) => (mobile ? handleSelectTab(tab) : onTabChange(tab));

    const subItems = [
      {
        key: 'masuk',
        label: 'Material Masuk',
        icon: ArrowDownLeft,
        accent: 'text-emerald-600 dark:text-emerald-400',
        active: activeTab === 'incoming',
        onClick: () => goTab('incoming'),
      },
      {
        key: 'keluar',
        label: 'Material Keluar',
        icon: ArrowUpRight,
        accent: 'text-orange-600 dark:text-orange-400',
        active: activeTab === 'outgoing',
        onClick: () => goTab('outgoing'),
      },
      {
        key: 'habis',
        label: 'Material Habis',
        icon: PackageX,
        accent: 'text-red-600 dark:text-red-400',
        active: activeTab === 'depleted',
        onClick: () => goTab('depleted'),
      },
    ];

    return (
      <div className="space-y-1">
        <div
          className={`relative flex items-center rounded-xl transition-colors duration-150 ${
            parentActive
              ? 'bg-[#1D4ED8] text-white dark:bg-[#3B82F6] dark:text-[#090D16]'
              : 'text-[#334155] dark:text-[#D1D5DB] hover:bg-slate-100 dark:hover:bg-gray-800 hover:text-[#0F172A] dark:hover:text-[#F9FAFB]'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setMaterialsOpen(true);
              goTab('materials');
            }}
            title={collapsed ? 'Master Material' : undefined}
            aria-label="Master Material"
            className={`flex-1 min-w-0 flex items-center py-2.5 text-sm font-semibold cursor-pointer ${
              collapsed ? 'justify-center px-0' : 'justify-between pl-3.5 pr-1'
            }`}
          >
            <span className="flex items-center gap-3 whitespace-nowrap">
              <Boxes className={iconSize} aria-hidden="true" />
              {!collapsed && <span>Master Material</span>}
            </span>
            {!collapsed && criticalCount > 0 && (
              <span
                className={`font-mono tabular-nums text-xs font-bold px-1.5 py-0.5 rounded ${
                  parentActive
                    ? 'bg-white/20 text-white dark:bg-[#090D16]/20 dark:text-[#090D16]'
                    : 'bg-[#FEF3C7] text-[#B45309] dark:bg-[#78350F] dark:text-[#FBBF24]'
                }`}
              >
                {criticalCount}
              </span>
            )}
          </button>

          {collapsed && criticalCount > 0 && (
            <span className="absolute top-1.5 right-2 w-2.5 h-2.5 rounded-full bg-[#F59E0B] ring-2 ring-white dark:ring-[#111827]" />
          )}

          {!collapsed && (
            <button
              type="button"
              onClick={() => setMaterialsOpen((open) => !open)}
              aria-expanded={expanded}
              aria-label={expanded ? 'Tutup sub-menu Master Material' : 'Buka sub-menu Master Material'}
              className="w-8 h-8 mr-1.5 rounded-lg flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${expanded ? '' : '-rotate-90'}`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        {expanded && (
          <div
            className={
              collapsed
                ? 'space-y-1'
                : 'ml-[1.375rem] pl-3 border-l border-slate-200 dark:border-gray-700 space-y-0.5'
            }
          >
            {subItems
              .filter((sub) => isStaffLevel || sub.key === 'habis')
              .map((sub) => {
                const SubIcon = sub.icon;
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={sub.onClick}
                    title={collapsed ? sub.label : undefined}
                    aria-label={sub.label}
                    aria-current={sub.active ? 'page' : undefined}
                    className={`relative w-full flex items-center rounded-lg py-2 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                      collapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                    } ${
                      sub.active
                        ? 'bg-slate-100 text-[#0F172A] dark:bg-gray-800 dark:text-white'
                        : 'text-[#475569] dark:text-[#9CA3AF] hover:bg-slate-50 dark:hover:bg-gray-800/60 hover:text-[#0F172A] dark:hover:text-[#F9FAFB]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <SubIcon className={`${iconSize} ${sub.accent}`} aria-hidden="true" />
                      {!collapsed && <span>{sub.label}</span>}
                    </span>
                    {sub.key === 'habis' &&
                      depletedCount > 0 &&
                      (collapsed ? (
                        <span className="absolute top-1 right-2 w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-white dark:ring-[#111827]" />
                      ) : (
                        <span className="font-mono tabular-nums text-xs font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
                          {depletedCount}
                        </span>
                      ))}
                  </button>
                );
              })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F9FAFB] flex flex-col">
      <style>{SCROLLBAR_CSS}</style>
      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-[#CBD5E1] dark:border-[#374151] flex items-center">
        <div
          className={`h-full px-3 ${
            sidebarCollapsed ? 'lg:px-4 lg:w-[4.5rem]' : 'lg:px-5 lg:w-64'
          } lg:border-r lg:border-[#CBD5E1] lg:dark:border-[#374151] flex items-center gap-2.5 lg:gap-3 shrink-0 overflow-hidden transition-[width] duration-200`}
        >
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka Menu"
            className="lg:hidden w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] flex items-center justify-center text-[#0F172A] dark:text-[#F9FAFB] active:scale-95 transition-transform cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>

          <BrandLogo className="w-8 h-8 lg:w-10 lg:h-10" />

          <div
            className={`font-display text-xs lg:text-[15px] font-extrabold tracking-tight leading-tight ${
              sidebarCollapsed ? 'lg:hidden' : ''
            }`}
          >
            <span className="block">Inventory Material</span>
            <span className="block">SD Plant</span>
          </div>
        </div>

        <div className="flex-1 h-full px-3 lg:px-8 flex items-center justify-end lg:justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 lg:gap-3 min-w-0">
            <h1 className="hidden lg:block font-display text-xl font-bold tracking-tight truncate">
              {currentTitle}
            </h1>

            <div className="relative flex items-center gap-1.5 shrink-0">
              <NotificationBell
                items={notifications}
                onViewAll={onOpenNotifications}
                onDismissNotification={onDismissNotification}
                onClearAllNotifications={onClearAllNotifications}
              />

              {activeTab === 'dashboard' && (
                <>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen((prev) => !prev)}
                    aria-label="Buka Kalender"
                    title="Jam & Kalender"
                    className="hidden lg:flex w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] items-center justify-center text-[#334155] dark:text-[#D1D5DB] hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                  >
                    <CalendarDays className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {calendarOpen && (
                    <div className="hidden lg:block absolute left-0 top-11 z-50 w-72 shadow-2xl">
                      <ClockCalendarCard />
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <TransactionMenu variant="desktop" onSelect={handleStartTransaction} />
          </div>
        </div>
      </header>

      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:top-16 lg:bottom-0 lg:left-0 bg-white dark:bg-[#111827] border-r border-[#CBD5E1] dark:border-[#374151] z-20 transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[4.5rem]' : 'lg:w-64'
        }`}
      >
        <div className={`pt-3 flex ${sidebarCollapsed ? 'px-2 justify-center' : 'px-3'}`}>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Perluas menu' : 'Perkecil menu'}
            title={sidebarCollapsed ? 'Perluas menu' : 'Perkecil menu'}
            className={`h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] flex items-center text-[#334155] dark:text-[#D1D5DB] hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors cursor-pointer whitespace-nowrap ${
              sidebarCollapsed
                ? 'w-9 justify-center'
                : 'w-full px-3.5 gap-3 justify-start text-sm font-semibold'
            }`}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Perkecil Menu</span>
              </>
            )}
          </button>
        </div>

        <nav
          className={`scroll-modern flex-1 py-3 space-y-1.5 overflow-y-auto overflow-x-hidden ${
            sidebarCollapsed ? 'px-2' : 'px-3'
          }`}
          aria-label="Navigasi Utama"
        >
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            if (item.id === 'materials') {
              return <div key={item.id}>{renderMaterialsGroup(false)}</div>;
            }
            return (
              <div key={item.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  aria-label={item.label}
                  className={`relative w-full flex items-center py-2.5 rounded-xl text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                    sidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3.5'
                  } ${
                    isActive
                      ? 'bg-[#1D4ED8] text-white dark:bg-[#3B82F6] dark:text-[#090D16]'
                      : 'text-[#334155] dark:text-[#D1D5DB] hover:bg-slate-100 dark:hover:bg-gray-800 hover:text-[#0F172A] dark:hover:text-[#F9FAFB]'
                  }`}
                >
                  <span className="flex items-center gap-3 whitespace-nowrap">
                    <Icon
                      className={sidebarCollapsed ? 'w-5 h-5 shrink-0' : 'w-4 h-4 shrink-0'}
                      aria-hidden="true"
                    />
                    {!sidebarCollapsed && <span>{item.label}</span>}
                  </span>
                </button>

                {item.id === 'profile' && !sidebarCollapsed && (
                  <div className="pt-1">
                    <WarehouseAiAssistant
                      materials={materials}
                      logs={logs}
                      onQuickRestock={onQuickRestock}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div
          className={`border-t border-[#CBD5E1] dark:border-[#374151] ${
            sidebarCollapsed ? 'p-2' : 'p-4 space-y-3'
          }`}
        >
          {userName &&
            (sidebarCollapsed ? (
              <div className="flex flex-col items-center gap-2">
                {avatarNode}
                {onLogout && (
                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    aria-label="Keluar"
                    title="Keluar"
                    className="w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] flex items-center justify-center text-[#B91C1C] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                {avatarNode}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold truncate">{userName}</p>
                  <p className="text-xs font-semibold text-[#1D4ED8] dark:text-[#3B82F6] truncate">
                    Level: {roleLabel}
                  </p>
                </div>
                {onLogout && (
                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    aria-label="Keluar"
                    title="Keluar"
                    className="w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] flex items-center justify-center text-[#B91C1C] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          {!sidebarCollapsed && <ThemeToggle theme={theme} onToggle={onToggleTheme} />}
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-80 max-w-[85vw] h-full bg-white dark:bg-[#111827] border-r border-[#CBD5E1] dark:border-[#374151] flex flex-col z-10 shadow-2xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-[#CBD5E1] dark:border-[#374151] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo className="w-9 h-9" />
                <div className="font-display text-sm font-extrabold tracking-tight leading-tight">
                  <span className="block">Inventory Material</span>
                  <span className="block">SD Plant</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup Menu"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-gray-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="px-3 pt-3 pb-2 space-y-2 border-b border-[#CBD5E1] dark:border-[#374151] shrink-0">
              <TransactionMenu
                variant="mobile"
                onSelect={(type) => {
                  setMobileMenuOpen(false);
                  handleStartTransaction(type);
                }}
              />

              <button
                type="button"
                onClick={() => setMobileCalendarOpen((prev) => !prev)}
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl border border-[#CBD5E1] dark:border-[#374151] text-xs font-semibold text-[#334155] dark:text-[#D1D5DB] hover:bg-slate-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-[#1D4ED8] dark:text-[#3B82F6]" aria-hidden="true" />
                  <span>Jam & Kalender</span>
                </span>
                <span className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#3B82F6]">
                  {mobileCalendarOpen ? 'Tutup' : 'Lihat'}
                </span>
              </button>

              {mobileCalendarOpen && (
                <div className="pt-1">
                  <ClockCalendarCard />
                </div>
              )}
            </div>

            <nav className="scroll-modern flex-1 px-3 py-3 space-y-1.5 overflow-y-auto" aria-label="Menu Mobile">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                if (item.id === 'materials') {
                  return <div key={item.id}>{renderMaterialsGroup(true)}</div>;
                }
                return (
                  <div key={item.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#1D4ED8] text-white dark:bg-[#3B82F6] dark:text-[#090D16]'
                          : 'text-[#334155] dark:text-[#D1D5DB] hover:bg-slate-100 dark:hover:bg-gray-800'
                      }`}
                    >
                      <span className="flex items-center gap-3 whitespace-nowrap">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                    </button>

                    {item.id === 'profile' && (
                      <div className="pt-1">
                        <WarehouseAiAssistant
                          materials={materials}
                          logs={logs}
                          onQuickRestock={onQuickRestock}
                          onBeforeOpen={() => setMobileMenuOpen(false)}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[#CBD5E1] dark:border-[#374151] space-y-3 shrink-0">
              {userName && (
                <div className="flex items-center gap-3">
                  {avatarNode}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">{userName}</p>
                    <p className="text-xs font-semibold text-[#1D4ED8] dark:text-[#3B82F6] truncate">
                      Level: {roleLabel}
                    </p>
                  </div>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={handleLogoutClick}
                      aria-label="Keluar"
                      title="Keluar"
                      className="w-9 h-9 rounded-xl border border-[#CBD5E1] dark:border-[#374151] flex items-center justify-center text-[#B91C1C] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer shrink-0"
                    >
                      <LogOut className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
              <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            </div>
          </aside>
        </div>
      )}

      <div
        className={`flex-1 ${
          sidebarCollapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-64'
        } flex flex-col min-w-0 transition-[padding] duration-200`}
      >
        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7 pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}