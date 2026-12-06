import { useState, type ReactNode } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  CalendarDays,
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
  onChooseTransaction?: () => void;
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
  isStaffLevel?: boolean;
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

// Pengelompokan menu sidebar (label hanya tampil bila grup punya menu yang terlihat)
const NAV_GROUPS: { label: string; ids: NavTab[] }[] = [
  { label: 'Operasional', ids: ['dashboard', 'materials'] },
  { label: 'Audit & Admin', ids: ['logbook', 'users', 'activity'] },
  { label: 'Akun', ids: ['profile'] },
];

// Submenu Master Material: teks netral, warna hanya pada ikon
const SUB_ITEMS: { tab: NavTab; label: string; Icon: typeof ArrowDownLeft; iconClass: string }[] = [
  { tab: 'incoming', label: 'Material Masuk', Icon: ArrowDownLeft, iconClass: 'text-ok' },
  { tab: 'outgoing', label: 'Material Keluar', Icon: ArrowUpRight, iconClass: 'text-crit' },
];

const MATERIAL_TABS: NavTab[] = ['materials', 'incoming', 'outgoing'];

interface MobileBottomNavProps {
  activeTab: NavTab;
  isStaffLevel: boolean;
  criticalCount: number;
  depletedCount: number;
  onTabChange: (tab: NavTab) => void;
  onCatat: () => void;
  onOpenMenu: () => void;
}

/**
 * Navigasi bawah khusus HP (<768px): 4-5 tujuan utama yang mudah dijangkau satu tangan.
 * Menu lain (Masuk/Keluar, Kelola User, Log Aktivitas, dll.) tetap ada di drawer lewat tombol Menu.
 */
function MobileBottomNav({
  activeTab,
  isStaffLevel,
  criticalCount,
  depletedCount,
  onTabChange,
  onCatat,
  onOpenMenu,
}: MobileBottomNavProps) {
  const itemBase =
    'relative w-full min-h-[56px] flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors active:bg-surface-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand';

  const tabItem = (
    id: NavTab,
    label: string,
    Icon: typeof LayoutDashboard,
    active: boolean,
    badge = 0,
    badgeClass = 'bg-warn'
  ) => (
    <li key={id}>
      <button
        type="button"
        onClick={() => onTabChange(id)}
        aria-current={active ? 'page' : undefined}
        className={`${itemBase} ${active ? 'text-brand font-semibold' : 'text-ink-soft font-medium'}`}
      >
        <span className="relative">
          <Icon className="w-5 h-5" aria-hidden="true" />
          {badge > 0 && (
            <span
              className={`absolute -top-0.5 -right-1 w-2 h-2 rounded-full ring-2 ring-surface ${badgeClass}`}
              aria-label={`${badge} perlu perhatian`}
            />
          )}
        </span>
        <span>{label}</span>
      </button>
    </li>
  );

  const menuItem = (
    <li key="menu">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-haspopup="dialog"
        className={`${itemBase} text-ink-soft font-medium`}
      >
        <Menu className="w-5 h-5" aria-hidden="true" />
        <span>Menu</span>
      </button>
    </li>
  );

  return (
    <nav
      aria-label="Navigasi bawah"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-line pb-[env(safe-area-inset-bottom)]"
    >
      <ul className={`grid ${isStaffLevel ? 'grid-cols-5' : 'grid-cols-4'}`}>
        {isStaffLevel ? (
          <>
            {tabItem('dashboard', 'Beranda', LayoutDashboard, activeTab === 'dashboard')}
            {tabItem(
              'materials',
              'Material',
              Boxes,
              MATERIAL_TABS.includes(activeTab),
              criticalCount
            )}
            <li key="catat">
              <button
                type="button"
                onClick={onCatat}
                className={`${itemBase} text-ink font-semibold`}
              >
                <span className="w-12 h-7 rounded-full bg-brand text-brand-ink flex items-center justify-center">
                  <Plus className="w-5 h-5" aria-hidden="true" />
                </span>
                <span>Catat</span>
              </button>
            </li>
            {tabItem('logbook', 'Logbook', ClipboardList, activeTab === 'logbook')}
            {menuItem}
          </>
        ) : (
          <>
            {tabItem('materials', 'Material', Boxes, activeTab === 'materials')}
            {tabItem('depleted', 'Habis', PackageX, activeTab === 'depleted', depletedCount, 'bg-out')}
            {tabItem('profile', 'Profil', UserRound, activeTab === 'profile')}
            {menuItem}
          </>
        )}
      </ul>
    </nav>
  );
}

// Perbaikan umum untuk layar sentuh:
// - font input 16px di HP agar iOS tidak otomatis zoom saat kolom diketik
// - touch-action: menghilangkan jeda ketuk dan zoom ganda pada tombol
const MOBILE_BASE_CSS = `
html { -webkit-text-size-adjust: 100%; }
button, a, [role="button"], summary, label { touch-action: manipulation; }
@media (max-width: 767px) {
  input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]),
  select,
  textarea { font-size: 16px !important; }
}
`;

const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

export function AppShell({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  onOpenTransaction,
  onChooseTransaction,
  criticalCount,
  canManageUsers = false,
  isStaffLevel = true,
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
      (isStaffLevel || (n.id !== 'dashboard' && n.id !== 'logbook')) &&
      ((n.id !== 'users' && n.id !== 'activity') || canManageUsers)
  );
  const depletedCount = materials.filter((m) => Number(m.currentStock) <= 0).length;
  const currentTitle = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Dashboard';
  const userInitial = (userName || 'U').charAt(0).toUpperCase();
  const avatarNode = avatarUrl ? (
    <img
      src={avatarUrl}
      alt={userName}
      className="w-9 h-9 rounded-full object-cover border border-line shrink-0"
    />
  ) : (
    <div className="w-9 h-9 rounded-full bg-brand-soft text-brand flex items-center justify-center text-sm font-bold shrink-0">
      {userInitial}
    </div>
  );
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileCalendarOpen, setMobileCalendarOpen] = useState(false);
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

  // Satu sumber untuk navigasi desktop dan drawer HP, supaya tampilan dan perilakunya selalu sama.
  const renderNav = (mobile: boolean) => {
    const collapsed = !mobile && sidebarCollapsed;
    const go = (tab: NavTab) => (mobile ? handleSelectTab(tab) : onTabChange(tab));
    const icon = collapsed ? 'w-5 h-5 shrink-0' : 'w-4 h-4 shrink-0';
    const rowH = mobile ? 'h-10' : 'h-9';
    const subH = mobile ? 'h-9' : 'h-8';
    const rowBase = `relative w-full flex items-center rounded-lg text-sm transition-colors duration-150 cursor-pointer whitespace-nowrap ${FOCUS_RING}`;
    const idleTone = 'font-medium text-ink-soft hover:bg-surface-2 hover:text-ink';
    const subItems = isStaffLevel ? SUB_ITEMS : [];
    let lastGroup = '';

    return visibleNavItems.map((item) => {
      const Icon = item.icon;
      const isActive = activeTab === item.id;
      const group = NAV_GROUPS.find((g) => g.ids.includes(item.id))?.label ?? '';
      const showGroup = group !== lastGroup;
      const isFirstGroup = lastGroup === '';
      lastGroup = group;

      return (
        <div key={item.id}>
          {showGroup &&
            (collapsed ? (
              isFirstGroup ? null : <div className="mx-2 my-2 border-t border-line" aria-hidden="true" />
            ) : (
              <p
                className={`px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-soft opacity-70 ${
                  isFirstGroup ? 'pt-1' : 'pt-4'
                }`}
              >
                {group}
              </p>
            ))}

          <button
            type="button"
            onClick={() => go(item.id)}
            title={collapsed ? item.label : undefined}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            className={`${rowBase} ${rowH} ${collapsed ? 'justify-center px-0' : 'justify-between px-3'} ${
              isActive ? 'bg-brand-soft text-brand font-semibold' : idleTone
            }`}
          >
            <span className="flex items-center gap-3">
              <Icon className={icon} aria-hidden="true" />
              {!collapsed && <span>{item.label}</span>}
            </span>
            {item.id === 'materials' &&
              criticalCount > 0 &&
              (collapsed ? (
                <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-warn ring-2 ring-surface" />
              ) : (
                <span
                  className={`font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                    isActive ? 'bg-brand text-brand-ink' : 'bg-warn-soft text-warn'
                  }`}
                >
                  {criticalCount}
                </span>
              ))}
          </button>

          {item.id === 'materials' && (
            <div
              className={
                collapsed
                  ? 'mt-0.5 space-y-0.5'
                  : 'mt-0.5 ml-5 pl-2 border-l border-line space-y-0.5'
              }
            >
              {subItems.map((sub) => {
                const active = activeTab === sub.tab;
                return (
                  <button
                    key={sub.tab}
                    type="button"
                    onClick={() => go(sub.tab)}
                    title={collapsed ? sub.label : undefined}
                    aria-label={sub.label}
                    aria-current={active ? 'page' : undefined}
                    className={`${rowBase} ${subH} gap-2.5 ${collapsed ? 'justify-center px-0' : 'px-2.5'} ${
                      active ? 'bg-surface-2 text-ink font-semibold' : idleTone
                    }`}
                  >
                    <sub.Icon className={`${icon} ${sub.iconClass}`} aria-hidden="true" />
                    {!collapsed && <span>{sub.label}</span>}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => go('depleted')}
                title={collapsed ? 'Material Habis' : undefined}
                aria-label="Material Habis"
                aria-current={activeTab === 'depleted' ? 'page' : undefined}
                className={`${rowBase} ${subH} ${
                  collapsed ? 'justify-center px-0' : 'justify-between px-2.5'
                } ${activeTab === 'depleted' ? 'bg-surface-2 text-ink font-semibold' : idleTone}`}
              >
                <span className="flex items-center gap-2.5">
                  <PackageX className={`${icon} text-out`} aria-hidden="true" />
                  {!collapsed && <span>Material Habis</span>}
                </span>
                {depletedCount > 0 &&
                  (collapsed ? (
                    <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-out ring-2 ring-surface" />
                  ) : (
                    <span className="font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded bg-out-soft text-out">
                      {depletedCount}
                    </span>
                  ))}
              </button>
            </div>
          )}

          {item.id === 'profile' && !collapsed && (
            <div className="pt-1">
              <WarehouseAiAssistant
                materials={materials}
                logs={logs}
                onQuickRestock={onQuickRestock}
                {...(mobile ? { onBeforeOpen: () => setMobileMenuOpen(false) } : {})}
              />
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <style>{MOBILE_BASE_CSS}</style>
      {/* Unified Top Header Bar */}
      <header className="sticky top-0 z-30 h-16 bg-surface/95 backdrop-blur-md border-b border-line flex items-center">
        {/* Bagian Kiri Header (Garis 3 Mobile + Logo & Nama Perusahaan) */}
        <div
          className={`h-full px-3 ${
            sidebarCollapsed ? 'lg:px-4 lg:w-[4.5rem]' : 'lg:px-5 lg:w-64'
          } lg:border-r lg:border-line flex items-center gap-2.5 lg:gap-3 shrink-0 overflow-hidden transition-[width] duration-200`}
        >
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka Menu"
            className="hidden md:flex lg:hidden w-9 h-9 -ml-1 rounded-xl items-center justify-center text-ink-soft hover:bg-surface-2 cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <BrandLogo className="w-8 h-8 lg:w-10 lg:h-10" />

          <div
            className={`font-display text-sm font-bold tracking-tight leading-tight ${
              sidebarCollapsed ? 'hidden' : 'hidden lg:block'
            }`}
          >
            <span className="block">Inventory Material</span>
            <span className="block">SD Plant</span>
          </div>
          <h1 className="lg:hidden font-display text-base font-semibold tracking-tight truncate">
            {currentTitle}
          </h1>
        </div>

        {/* Bagian Kanan Header */}
        <div className="flex-1 h-full px-3 lg:px-8 flex items-center justify-end lg:justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 lg:gap-3 min-w-0">
            <h1 className="hidden lg:block font-display text-lg font-semibold tracking-tight truncate">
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
                    className="hidden lg:flex w-9 h-9 rounded-xl border border-line items-center justify-center text-ink-soft hover:bg-surface-2 transition-colors cursor-pointer"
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

          {isStaffLevel && (
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (onChooseTransaction ? onChooseTransaction() : onOpenTransaction('MASUK'))}
              className="inline-flex items-center gap-2 px-3.5 h-9 rounded-lg text-[13px] font-semibold bg-brand text-brand-ink hover:brightness-110 transition cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Catat Transaksi</span>
            </button>
          </div>
          )}
        </div>
      </header>

      {/* Desktop Sidebar (bisa dilipat jadi ikon saja) */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:top-16 lg:bottom-0 lg:left-0 bg-surface border-r border-line z-20 transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[4.5rem]' : 'lg:w-64'
        }`}
      >
        <div className={`pt-3 flex ${sidebarCollapsed ? 'px-2 justify-center' : 'px-3'}`}>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Perluas menu' : 'Perkecil menu'}
            title={sidebarCollapsed ? 'Perluas menu' : 'Perkecil menu'}
            className={`h-8 rounded-lg flex items-center text-ink-soft hover:bg-surface-2 hover:text-ink transition-colors cursor-pointer whitespace-nowrap ${FOCUS_RING} ${
              sidebarCollapsed
                ? 'w-9 justify-center'
                : 'w-full px-3 gap-3 justify-start text-xs font-medium'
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
          className={`flex-1 py-2 space-y-0.5 overflow-y-auto overflow-x-hidden ${
            sidebarCollapsed ? 'px-2' : 'px-3'
          }`}
          aria-label="Navigasi Utama"
        >
          {renderNav(false)}
        </nav>

        <div
          className={`border-t border-line ${
            sidebarCollapsed ? 'p-2' : 'p-3 space-y-2'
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
                    className="w-9 h-9 rounded-xl border border-line flex items-center justify-center text-out hover:bg-out-soft transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                {avatarNode}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold truncate">{userName}</p>
                  <p className="text-xs text-ink-soft truncate">
                    Level: {roleLabel}
                  </p>
                </div>
                {onLogout && (
                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    aria-label="Keluar"
                    title="Keluar"
                    className="w-9 h-9 rounded-xl border border-line flex items-center justify-center text-out hover:bg-out-soft transition-colors cursor-pointer shrink-0"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          {!sidebarCollapsed && <ThemeToggle theme={theme} onToggle={onToggleTheme} />}
        </div>
      </aside>

      {/* Mobile Left Drawer (Menu Garis 3) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-80 max-w-[85vw] h-full bg-surface border-r border-line flex flex-col z-10 shadow-2xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-line shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo className="w-9 h-9" />
                <div className="font-display text-sm font-bold tracking-tight leading-tight">
                  <span className="block">Inventory Material</span>
                  <span className="block">SD Plant</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup Menu"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-ink-soft hover:bg-surface-2 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="px-3 pt-3 pb-2 space-y-2 border-b border-line shrink-0">
              {isStaffLevel && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onChooseTransaction) onChooseTransaction();
                  else onOpenTransaction('MASUK');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-brand text-brand-ink hover:brightness-110 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Catat Transaksi</span>
              </button>
              )}

              <button
                type="button"
                onClick={() => setMobileCalendarOpen((prev) => !prev)}
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl border border-line text-xs font-semibold text-ink-soft hover:bg-surface-2 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-brand" aria-hidden="true" />
                  <span>Jam & Kalender</span>
                </span>
                <span className="text-[11px] font-bold text-brand">
                  {mobileCalendarOpen ? 'Tutup' : 'Lihat'}
                </span>
              </button>

              {mobileCalendarOpen && (
                <div className="pt-1">
                  <ClockCalendarCard />
                </div>
              )}
            </div>

            <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto" aria-label="Menu Mobile">
              {renderNav(true)}
            </nav>

            <div className="p-4 border-t border-line space-y-3 shrink-0">
              {userName && (
                <div className="flex items-center gap-3">
                  {avatarNode}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{userName}</p>
                    <p className="text-xs text-ink-soft truncate">
                      Level: {roleLabel}
                    </p>
                  </div>
                  {onLogout && (
                    <button
                      type="button"
                      onClick={handleLogoutClick}
                      aria-label="Keluar"
                      title="Keluar"
                      className="w-9 h-9 rounded-xl border border-line flex items-center justify-center text-out hover:bg-out-soft transition-colors cursor-pointer shrink-0"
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

      {/* Navigasi bawah (HP) */}
      <MobileBottomNav
        activeTab={activeTab}
        isStaffLevel={isStaffLevel}
        criticalCount={criticalCount}
        depletedCount={depletedCount}
        onTabChange={onTabChange}
        onCatat={() => (onChooseTransaction ? onChooseTransaction() : onOpenTransaction('MASUK'))}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 ${
          sidebarCollapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-64'
        } flex flex-col min-w-0 transition-[padding] duration-200`}
      >
        <main className="flex-1 px-3.5 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-5 md:pb-8 lg:px-8 lg:pt-7 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}