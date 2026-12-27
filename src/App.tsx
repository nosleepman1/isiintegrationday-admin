import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  BarChart3,
  Bell,
  CheckSquare,
  LogOut,
  QrCode,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import {
  fetchCurrentStaff,
  fetchNotifications,
  fetchPublicEvent,
  logoutAdmin,
} from '@/shared/api/admin.api';
import { formatDateTime, formatRoleLabel } from '@/shared/lib/format';
import type { StaffUser } from '@/shared/schemas/admin.schema';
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

type AdminTab = 'dashboard' | 'wave' | 'cash' | 'scanner' | 'participants' | 'settings';

export function App() {
  const queryClient = useQueryClient();
  const [userOverride, setUserOverride] = useState<StaffUser | null | undefined>(undefined);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);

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

  const logoutMut = useMutation({
    mutationFn: logoutAdmin,
    onSuccess: () => {
      setUserOverride(null);
      queryClient.clear();
      toast.info('Déconnecté');
    },
  });

  if (meQuery.isLoading && userOverride === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] font-mono text-xs text-[#575A63]">
        Vérification de session...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Toaster position="bottom-right" richColors />
        <LoginView
          onSuccess={(u) => {
            setUserOverride(u);
            setActiveTab(u.role === 'SCANNER' ? 'scanner' : 'dashboard');
          }}
        />
      </>
    );
  }

  const effectiveTab: AdminTab = user.role === 'SCANNER' ? 'scanner' : activeTab;

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3; allowed: boolean }> = [
    { id: 'dashboard', label: 'Statistiques', icon: BarChart3, allowed: user.role !== 'SCANNER' },
    { id: 'wave', label: 'Validation Wave', icon: CheckSquare, allowed: user.role !== 'SCANNER' },
    { id: 'cash', label: 'Guichet Cash', icon: Banknote, allowed: user.role !== 'SCANNER' },
    { id: 'scanner', label: 'Scanner QR', icon: QrCode, allowed: true },
    { id: 'participants', label: 'Inscrits', icon: Users, allowed: user.role !== 'SCANNER' },
    { id: 'settings', label: 'Paramètres', icon: Settings, allowed: user.role === 'SUPER_ADMIN' },
  ];

  // Merge live SSE alerts with persisted notification history (deduplicated by id)
  const mergedNotifications = [
    ...liveItems,
    ...(notifQuery.data?.notifications ?? []).filter(
      (persisted) => !liveItems.some((l) => l.id === persisted.id),
    ),
  ].slice(0, 50);

  const visibleNav = navItems.filter((item) => item.allowed);

  return (
    <div className="min-h-screen bg-[#F8F9FA] pb-24 text-[#111318] md:pb-8">
      <Toaster position="bottom-right" richColors />

      {/* Top Precision Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E5EC] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="bg-[#13294B] px-2 py-1 font-mono text-[11px] font-semibold tracking-wider text-white uppercase">
              ISI-KM
            </span>
            <div className="hidden sm:block">
              <p className="text-xs font-semibold text-[#111318]">Console Comité 2026</p>
              <p className="font-mono text-[10px] text-[#575A63]">
                {user.fullName} · {formatRoleLabel(user.role)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(true);
                markAllRead();
              }}
              aria-label="Alertes temps réel"
              className="relative inline-flex h-9 items-center gap-2 border border-[#D4D8E0] bg-white px-3 font-mono text-xs text-[#111318] hover:border-[#13294B]"
            >
              <Bell className="h-4 w-4 text-[#13294B]" strokeWidth={1.75} />
              <span className="hidden sm:inline">Alertes</span>
              {unreadCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center bg-[#1D4ED8] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => logoutMut.mutate()}
              className="inline-flex h-9 items-center gap-1.5 border border-[#D4D8E0] px-3 font-mono text-xs text-[#575A63] hover:border-[#111318] hover:text-[#111318]"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>

        {/* Desktop Navigation strip */}
        <div className="hidden border-t border-[#E2E5EC] bg-[#F8F9FA] md:block">
          <nav className="mx-auto flex max-w-7xl overflow-x-auto px-4 sm:px-6">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = effectiveTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition-[color,border-color] duration-150 ${
                    active
                      ? 'border-[#13294B] text-[#13294B]'
                      : 'border-transparent text-[#575A63] hover:text-[#111318]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.75} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {effectiveTab === 'dashboard' && <DashboardView />}
        {effectiveTab === 'wave' && <WaveReviewView />}
        {effectiveTab === 'cash' && eventQuery.data && (
          <CashCounterView event={eventQuery.data.event} />
        )}
        {effectiveTab === 'scanner' && <ScannerView />}
        {effectiveTab === 'participants' && <ParticipantsDirectoryView />}
        {effectiveTab === 'settings' && eventQuery.data && (
          <SettingsAndStaffView event={eventQuery.data.event} currentStaffId={user.id} />
        )}
      </main>

      {/* Mobile-First Bottom Tab Navigation */}
      <nav
        aria-label="Navigation comité mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E5EC] bg-white/98 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${visibleNav.length}, minmax(0, 1fr))` }}
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = effectiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 ${
                  active ? 'text-[#13294B]' : 'text-[#6B7280]'
                }`}
              >
                {active && <span className="absolute top-0 inset-x-2 h-0.5 bg-[#13294B]" />}
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.75} />
                <span className={`truncate text-[10px] ${active ? 'font-bold' : 'font-medium'}`}>
                  {item.label.split(' ')[0]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Live Alerts Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#D4D8E0] bg-white">
            <div className="flex items-center justify-between border-b border-[#E2E5EC] px-5 py-4">
              <div>
                <h3 className="font-mono text-xs font-semibold text-[#13294B] uppercase">
                  Fil d&apos;alertes Comité (Temps Réel)
                </h3>
                <p className="text-[11px] text-[#575A63]">
                  Encaissements cash, reçus Wave et validations en direct
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 text-[#575A63] hover:text-[#111318]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#F0F2F5]">
              {mergedNotifications.length === 0 ? (
                <p className="p-6 text-center text-xs text-[#575A63]">
                  Aucune notification pour le moment.
                </p>
              ) : (
                mergedNotifications.map((n) => (
                  <div key={n.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#13294B]">
                        {n.title}
                      </span>
                      <span className="font-mono text-[10px] text-[#575A63]">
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
