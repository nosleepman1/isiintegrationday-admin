import { useEffect, useState } from 'react';
import {
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  BarChart3,
  Bell,
  CheckSquare,
  Download,
  LogOut,
  MoreHorizontal,
  QrCode,
  Settings,
  Share,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import {
  fetchCurrentStaff,
  fetchDashboardStats,
  fetchNotifications,
  fetchPublicEvent,
  logoutAdmin,
} from '@/shared/api/admin.api';
import { usePWA } from '@/features/pwa/usePWA';
import { formatDateTime, formatRoleLabel } from '@/shared/lib/format';
import type { Role, StaffUser } from '@/shared/schemas/admin.schema';
import { LoginView } from '@/features/auth/LoginView';
import { DashboardView } from '@/features/dashboard/DashboardView';
import { WaveReviewView } from '@/features/wave/WaveReviewView';
import { CashCounterView } from '@/features/cash/CashCounterView';
import { ScannerView } from '@/features/scanner/ScannerView';
import {
  ParticipantsDirectoryView,
  SettingsAndStaffView,
} from '@/features/settings/SettingsAndStaffView';
import { useLiveAlerts } from '@/features/notifications/hooks/useLiveAlerts';
import { useAlertsStore } from '@/features/notifications/stores/alerts.store';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function defaultRouteForRole(role: Role): string {
  return role === 'SCANNER' ? '/scanner' : '/dashboard';
}

export function App() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pwa = usePWA();

  const [userOverride, setUserOverride] = useState<StaffUser | null | undefined>(undefined);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const unreadCount = useAlertsStore((s) => s.unreadCount);
  const liveItems = useAlertsStore((s) => s.liveItems);
  const markAllRead = useAlertsStore((s) => s.markAllRead);

  const meQuery = useQuery({
    queryKey: ['admin-me'],
    queryFn: fetchCurrentStaff,
    retry: false,
    staleTime: 5 * 60_000,
  });

  const user = userOverride !== undefined ? userOverride : (meQuery.data?.user ?? null);

  useLiveAlerts(Boolean(user), user?.id);

  // Lock background scroll whenever drawer or bottom sheet is open + Escape to close
  useEffect(() => {
    const anyOverlay = drawerOpen || moreSheetOpen;
    if (!anyOverlay) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setMoreSheetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen, moreSheetOpen]);

  // Close mobile "Plus" sheet on route change
  useEffect(() => {
    setMoreSheetOpen(false);
  }, [pathname]);

  const eventQuery = useQuery({
    queryKey: ['admin-event'],
    queryFn: fetchPublicEvent,
    enabled: Boolean(user),
    staleTime: 60_000,
  });

  const notifQuery = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: fetchNotifications,
    enabled: Boolean(user),
    staleTime: 30_000,
  });

  const badgeStatsQuery = useQuery({
    queryKey: ['admin-stats'],
    queryFn: fetchDashboardStats,
    enabled: Boolean(user) && user?.role !== 'SCANNER',
    staleTime: 20_000,
  });
  const pendingWaveCount = badgeStatsQuery.data?.pendingWaveCount ?? 0;

  const logoutMut = useMutation({
    mutationFn: logoutAdmin,
    onSuccess: () => {
      setUserOverride(null);
      queryClient.clear();
      toast.info('Déconnecté');
      navigate('/connexion', { replace: true });
    },
  });

  if (meQuery.isLoading && userOverride === undefined) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#F8F9FA] text-xs font-semibold text-[#575A63]">
        Vérification de session...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Toaster position="top-center" richColors />
        <Routes>
          <Route
            path="/connexion"
            element={
              <LoginView
                onSuccess={(u) => {
                  setUserOverride(u);
                  navigate(defaultRouteForRole(u.role), { replace: true });
                }}
              />
            }
          />
          <Route path="*" element={<Navigate to="/connexion" replace />} />
        </Routes>
      </>
    );
  }

  const allNavItems = [
    { to: '/dashboard', label: 'Statistiques', shortLabel: 'Stats', icon: BarChart3, allowed: user.role !== 'SCANNER' },
    { to: '/wave', label: 'Validation Wave', shortLabel: 'Wave', icon: CheckSquare, allowed: user.role !== 'SCANNER' },
    { to: '/guichet', label: 'Guichet Cash', shortLabel: 'Cash', icon: Banknote, allowed: user.role !== 'SCANNER' },
    { to: '/scanner', label: 'Scanner QR', shortLabel: 'Scanner', icon: QrCode, allowed: true },
    { to: '/inscrits', label: 'Inscrits', shortLabel: 'Inscrits', icon: Users, allowed: user.role !== 'SCANNER' },
    { to: '/parametres', label: 'Paramètres', shortLabel: 'Config', icon: Settings, allowed: user.role === 'SUPER_ADMIN' },
  ];

  const visibleNav = allNavItems.filter((item) => item.allowed);

  // Mobile bottom bar: max 5 targets (Jakob's Law) — Super Admin groups Inscrits + Paramètres under "Plus"
  const useMoreOverflow = visibleNav.length > 5;
  const primaryMobileNav = useMoreOverflow ? visibleNav.slice(0, 4) : visibleNav;
  const overflowMobileNav = useMoreOverflow ? visibleNav.slice(4) : [];
  const isOverflowActive = overflowMobileNav.some((item) => pathname === item.to);
  const showMobileBottomBar = visibleNav.length > 1;

  const mergedNotifications = [
    ...liveItems,
    ...(notifQuery.data?.notifications ?? []).filter(
      (persisted) => !liveItems.some((l) => l.id === persisted.id),
    ),
  ].slice(0, 50);

  const fallbackRoute = defaultRouteForRole(user.role);

  return (
    <div
      className={`min-h-[100dvh] bg-[#F8F9FA] text-[#111318] md:pb-8 ${
        showMobileBottomBar ? 'pb-[calc(5.25rem+env(safe-area-inset-bottom))]' : 'pb-8'
      }`}
    >
      <ScrollToTop />
      <Toaster position="top-center" richColors />

      {/* Live Offline Alert Bar (Critical for Jour J Scanner on 4G) */}
      {!pwa.isOnline && (
        <div className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-[#B91C1C] px-4 py-2 text-center text-xs font-bold text-white">
          <WifiOff className="h-4 w-4 shrink-0" />
          Hors connexion — Vérifiez la 4G/Wi-Fi pour scanner ou valider les paiements
        </div>
      )}

      {/* Top Precision Bar with Standalone Safe Area */}
      <header className="sticky top-0 z-30 border-b border-[#E2E5EC] bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 sm:py-3">
          <NavLink to={fallbackRoute} className="flex min-w-0 items-center gap-2.5">
            <img
              src="/isi-logo.png"
              alt="Groupe ISI"
              className="h-9 w-9 shrink-0 rounded-lg object-contain"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-[#041F4E] sm:text-sm">
                ISI Comité 2026
              </p>
              <p className="truncate text-[11px] font-medium text-[#575A63]">
                {user.fullName} · {formatRoleLabel(user.role)}
              </p>
            </div>
          </NavLink>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {pwa.canInstallAndroid && (
              <button
                type="button"
                onClick={() => void pwa.promptInstall()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#041F4E] px-3 text-xs font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#1863DC] active:scale-[0.96]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Installer</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(true);
                markAllRead();
              }}
              aria-label="Alertes temps réel"
              className="relative inline-flex h-10 items-center gap-2 rounded-xl border border-[#D4D8E0] bg-white px-3 text-xs font-semibold text-[#111318] transition-[transform,border-color] duration-150 hover:border-[#041F4E] active:scale-[0.96]"
            >
              <Bell className="h-4 w-4 text-[#041F4E]" strokeWidth={1.85} />
              <span className="hidden sm:inline">Alertes</span>
              {unreadCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1863DC] px-1.5 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => logoutMut.mutate()}
              aria-label="Déconnexion"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#D4D8E0] px-3 text-xs font-semibold text-[#575A63] transition-[transform,border-color,color] duration-150 hover:border-[#111318] hover:text-[#111318] active:scale-[0.96]"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.85} />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>

        {/* Compact iOS Safari "Add to Home Screen" Guide */}
        {pwa.showIOSHint && (
          <div className="flex items-center justify-between gap-2 border-t border-[#E2E5EC] bg-[#EEF4FF] px-4 py-2 text-[11px] font-semibold text-[#041F4E] md:hidden">
            <span className="flex items-center gap-1.5">
              <Share className="h-3.5 w-3.5 shrink-0 text-[#1863DC]" />
              Installer l&apos;app : <strong>Partager</strong> → <strong>Sur l&apos;écran d&apos;accueil</strong>
            </span>
            <button
              type="button"
              onClick={pwa.dismissHint}
              aria-label="Fermer"
              className="p-1 text-[#575A63]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Desktop Router Navigation strip */}
        <div className="hidden border-t border-[#E2E5EC] bg-[#F8F9FA] md:block">
          <nav aria-label="Navigation comité" className="mx-auto flex max-w-7xl overflow-x-auto px-4 sm:px-6">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-[color,border-color] duration-150 ${
                      isActive
                        ? 'border-[#041F4E] text-[#041F4E]'
                        : 'border-transparent text-[#575A63] hover:text-[#111318]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                  {item.label}
                  {item.to === '/wave' && pendingWaveCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B45309] px-1.5 text-[10px] font-bold text-white tabular-nums">
                      {pendingWaveCount}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Routed Content with RBAC Route Guards */}
      <main className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6">
        <Routes>
          <Route path="/connexion" element={<Navigate to={fallbackRoute} replace />} />
          <Route path="/" element={<Navigate to={fallbackRoute} replace />} />
          <Route
            path="/dashboard"
            element={user.role !== 'SCANNER' ? <DashboardView /> : <Navigate to="/scanner" replace />}
          />
          <Route
            path="/wave"
            element={user.role !== 'SCANNER' ? <WaveReviewView /> : <Navigate to="/scanner" replace />}
          />
          <Route
            path="/guichet"
            element={
              user.role !== 'SCANNER' ? (
                eventQuery.data ? (
                  <CashCounterView event={eventQuery.data.event} />
                ) : (
                  <div className="h-64 animate-pulse rounded-xl border border-[#E2E5EC] bg-white" />
                )
              ) : (
                <Navigate to="/scanner" replace />
              )
            }
          />
          <Route path="/scanner" element={<ScannerView />} />
          <Route
            path="/inscrits"
            element={
              user.role !== 'SCANNER' ? (
                <ParticipantsDirectoryView />
              ) : (
                <Navigate to="/scanner" replace />
              )
            }
          />
          <Route
            path="/parametres"
            element={
              user.role === 'SUPER_ADMIN' ? (
                eventQuery.data ? (
                  <SettingsAndStaffView event={eventQuery.data.event} currentStaffId={user.id} />
                ) : (
                  <div className="h-64 animate-pulse rounded-xl border border-[#E2E5EC] bg-white" />
                )
              ) : (
                <Navigate to={fallbackRoute} replace />
              )
            }
          />
          <Route path="*" element={<Navigate to={fallbackRoute} replace />} />
        </Routes>
      </main>

      {/* Mobile Bottom Tab Navigation (Max 5 spacious touch targets) */}
      {showMobileBottomBar && (
        <nav
          aria-label="Navigation comité mobile"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E5EC] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_-12px_rgba(4,31,78,0.16)] backdrop-blur-md md:hidden"
        >
          <div
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${primaryMobileNav.length + (useMoreOverflow ? 1 : 0)}, minmax(0, 1fr))`,
            }}
          >
            {primaryMobileNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `relative flex min-h-15 flex-col items-center justify-center gap-1 px-1 transition-[transform,color] duration-150 active:scale-[0.94] ${
                      isActive ? 'text-[#041F4E]' : 'text-[#6B7280]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[#041F4E]" />
                      )}
                      <span className="relative">
                        <Icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.75} />
                        {item.to === '/wave' && pendingWaveCount > 0 && (
                          <span className="absolute -top-1.5 -right-2.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B45309] px-1 text-[9px] font-extrabold text-white tabular-nums">
                            {pendingWaveCount > 9 ? '9+' : pendingWaveCount}
                          </span>
                        )}
                      </span>
                      <span className={`text-[11px] leading-none ${isActive ? 'font-bold' : 'font-medium'}`}>
                        {item.shortLabel}
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}

            {useMoreOverflow && (
              <button
                type="button"
                onClick={() => setMoreSheetOpen((v) => !v)}
                className={`relative flex min-h-15 flex-col items-center justify-center gap-1 px-1 transition-[color] duration-150 ${
                  isOverflowActive || moreSheetOpen ? 'text-[#041F4E]' : 'text-[#6B7280]'
                }`}
              >
                {(isOverflowActive || moreSheetOpen) && (
                  <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[#041F4E]" />
                )}
                <MoreHorizontal className="h-5 w-5" strokeWidth={isOverflowActive || moreSheetOpen ? 2.2 : 1.75} />
                <span className={`text-[11px] leading-none ${isOverflowActive || moreSheetOpen ? 'font-bold' : 'font-medium'}`}>
                  Plus
                </span>
              </button>
            )}
          </div>
        </nav>
      )}

      {/* Mobile "Plus" Bottom Sheet for Secondary Admin Routes */}
      {moreSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Autres sections"
          onClick={() => setMoreSheetOpen(false)}
          className="fixed inset-0 z-50 flex items-end bg-black/40 md:hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D4D8E0]" />
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-xs font-bold tracking-wider text-[#575A63] uppercase">
                Plus d&apos;outils comité
              </h3>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="rounded-lg p-1.5 text-[#575A63]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {overflowMobileNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex min-h-13 items-center gap-3 rounded-xl border px-4 text-sm font-bold ${
                        isActive
                          ? 'border-[#041F4E] bg-[#041F4E] text-white'
                          : 'border-[#E2E5EC] bg-[#F8F9FA] text-[#111318]'
                      }`
                    }
                  >
                    <Icon className="h-5 w-5" />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Live Alerts Drawer (scroll-locked & dismissible) */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fil d'alertes Comité"
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 z-50 flex justify-end bg-black/40"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[100dvh] w-full max-w-md flex-col border-l border-[#D4D8E0] bg-white"
          >
            <div className="flex items-center justify-between border-b border-[#E2E5EC] px-5 py-4">
              <div>
                <h3 className="text-xs font-bold text-[#041F4E] uppercase">
                  Fil d&apos;alertes Comité (Temps Réel)
                </h3>
                <p className="text-[11px] text-[#575A63]">
                  Encaissements cash, reçus Wave et validations en direct
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fermer les alertes"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E5EC] text-[#575A63] hover:text-[#111318]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 divide-y divide-[#F0F2F5] overflow-y-auto overscroll-contain">
              {mergedNotifications.length === 0 ? (
                <p className="p-6 text-center text-xs text-[#575A63]">
                  Aucune notification pour le moment.
                </p>
              ) : (
                mergedNotifications.map((n) => (
                  <div key={n.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#041F4E]">{n.title}</span>
                      <span className="text-[10px] font-medium text-[#575A63] tabular-nums">
                        {formatDateTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#3A3D45]">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
