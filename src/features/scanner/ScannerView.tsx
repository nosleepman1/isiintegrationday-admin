import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  ScanLine,
  Search,
  ShieldAlert,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchScannerStats,
  scanTicket,
  searchScannerTickets,
} from '@/shared/api/admin.api';
import { resolveMediaUrl } from '@/shared/api/client';
import { formatDateTime } from '@/shared/lib/format';
import type { Ticket } from '@/shared/schemas/admin.schema';

interface ScanResultState {
  verdict: 'ALLOW' | 'ALREADY_USED' | 'INVALID';
  message: string;
  ticket?: Ticket | null;
}

function playScanFeedback(verdict: 'ALLOW' | 'ALREADY_USED' | 'INVALID') {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(verdict === 'ALLOW' ? [70] : [140, 60, 140]);
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = verdict === 'ALLOW' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };
    if (verdict === 'ALLOW') {
      playTone(880, now, 0.11);
      playTone(1320, now + 0.12, 0.16);
    } else {
      playTone(300, now, 0.18);
      playTone(220, now + 0.2, 0.22);
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 700);
  } catch {
    // Ignore audio/haptic restrictions on silent devices
  }
}

export function ScannerView() {
  const queryClient = useQueryClient();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanLockedRef = useRef(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [wakeLocked, setWakeLocked] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeVerdict, setActiveVerdict] = useState<ScanResultState | null>(null);
  const [lastSummary, setLastSummary] = useState<ScanResultState | null>(null);

  const { data: stats } = useQuery({
    queryKey: ['scanner-stats'],
    queryFn: fetchScannerStats,
    staleTime: 10_000,
  });

  const { data: searchResults } = useQuery({
    queryKey: ['scanner-search', searchQuery],
    queryFn: () => searchScannerTickets(searchQuery),
    enabled: searchQuery.trim().length >= 2,
    staleTime: 5_000,
  });

  const scanMut = useMutation({
    mutationFn: scanTicket,
    onSuccess: (res) => {
      const result: ScanResultState = {
        verdict: res.verdict,
        message: res.message,
        ticket: res.ticket,
      };
      setActiveVerdict(result);
      setLastSummary(result);
      playScanFeedback(res.verdict);
      void queryClient.invalidateQueries({ queryKey: ['scanner-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['scanner-search'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
      resumeScanning();
    },
  });

  // Lock background page scroll while full-screen verdict modal is displayed
  useEffect(() => {
    if (!activeVerdict) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [activeVerdict]);

  // Keep controller screen awake while camera is actively scanning tickets at the gate
  useEffect(() => {
    if (!cameraActive) {
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      setWakeLocked(false);
      return;
    }

    let cancelled = false;
    const acquireWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (!nav.wakeLock || cancelled) return;
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLocked(true);
      } catch {
        setWakeLocked(false);
      }
    };

    void acquireWakeLock();
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      if (wakeLockRef.current) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      setWakeLocked(false);
    };
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        void scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  function pauseCameraForReview() {
    scanLockedRef.current = true;
    try {
      if (scannerRef.current?.isScanning) {
        scannerRef.current.pause(true);
      }
    } catch {
      // Some browsers don't support pause; scanLockedRef still blocks duplicate callbacks.
    }
  }

  function resumeScanning() {
    setActiveVerdict(null);
    // Small cooldown so the previous ticket moves out of frame before unlocking
    window.setTimeout(() => {
      try {
        if (scannerRef.current) {
          scannerRef.current.resume();
        }
      } catch {
        // Ignore if camera is stopped or already running
      }
      scanLockedRef.current = false;
    }, 350);
  }

  async function stopCamera() {
    setActiveVerdict(null);
    scanLockedRef.current = false;
    if (scannerRef.current?.isScanning) {
      await scannerRef.current.stop().catch(() => {});
    }
    setCameraActive(false);
  }

  async function toggleCamera() {
    if (cameraActive) {
      await stopCamera();
      return;
    }

    try {
      scanLockedRef.current = false;
      const qr = new Html5Qrcode('isi-qr-reader');
      scannerRef.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 230, height: 230 } },
        (decodedText) => {
          if (scanLockedRef.current || scanMut.isPending) return;
          const clean = decodedText.trim();
          if (!clean) return;
          pauseCameraForReview();
          if (clean.toUpperCase().startsWith('ISI26:')) {
            scanMut.mutate({ qrPayload: clean });
          } else {
            scanMut.mutate({ ticketCode: clean.toUpperCase() });
          }
        },
        () => {
          // Frame without QR code: ignore quietly
        },
      );
      setCameraActive(true);
    } catch {
      toast.error('Impossible d\'accéder à la caméra. Vérifiez les permissions navigateur.');
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = manualInput.trim();
    if (!raw || scanMut.isPending) return;
    pauseCameraForReview();
    if (raw.toUpperCase().startsWith('ISI26:')) {
      scanMut.mutate({ qrPayload: raw });
    } else {
      scanMut.mutate({ ticketCode: raw.toUpperCase() });
    }
    setManualInput('');
  }

  function handleFallbackCheckIn(ticketCode: string) {
    if (scanMut.isPending) return;
    pauseCameraForReview();
    scanMut.mutate({ ticketCode });
  }

  return (
    <div className="space-y-5">
      {/* Header + Live Entry Counter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E5EC] pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.1em] text-[#575A63] uppercase">
            Contrôle d&apos;Accès Jour J · Anti-Doublon
          </p>
          <h2 className="mt-0.5 text-xl font-bold text-[#111318] sm:text-2xl">
            Scanner E-Billets QR
          </h2>
        </div>

        <div className="rounded-xl bg-[#041F4E] px-4 py-2 text-right text-white">
          <span className="block text-[10px] font-semibold text-[#B6C5DC] uppercase">
            Entrées validées
          </span>
          <span className="text-lg font-extrabold tabular-nums">
            {stats?.checkedInTickets ?? 0} / {stats?.confirmedTickets ?? 0}
          </span>
        </div>
      </div>

      {/* Compact Last Scan Summary Strip (visible after closing modal) */}
      {lastSummary && !activeVerdict && (
        <button
          type="button"
          onClick={() => setActiveVerdict(lastSummary)}
          className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-xs transition-[opacity] duration-150 ${
            lastSummary.verdict === 'ALLOW'
              ? 'border-[#047857]/40 bg-[#ECFDF5] text-[#065F46]'
              : 'border-[#B91C1C]/40 bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {lastSummary.verdict === 'ALLOW' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate font-bold">
              Dernier scan : {lastSummary.ticket?.participantName || lastSummary.message}
            </span>
          </div>
          <span className="shrink-0 font-bold underline">Détails</span>
        </button>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Camera + Manual Code */}
        <div className="space-y-4 rounded-2xl border border-[#E2E5EC] bg-white p-4 sm:p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-[#041F4E] uppercase">Caméra QR Code</h3>
              {wakeLocked && (
                <span className="mt-0.5 inline-block text-[10px] font-semibold text-[#047857]">
                  Écran maintenu allumé
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void toggleCamera()}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition-[transform,background-color] duration-150 active:scale-[0.97] ${
                cameraActive ? 'bg-[#B91C1C] hover:bg-[#991B1B]' : 'bg-[#041F4E] hover:bg-[#1863DC]'
              }`}
            >
              {cameraActive ? (
                <>
                  <CameraOff className="h-4 w-4" strokeWidth={1.9} />
                  Arrêter
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" strokeWidth={1.9} />
                  Activer la caméra
                </>
              )}
            </button>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]">
            <div id="isi-qr-reader" className="min-h-64 w-full" />
            {!cameraActive && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-xs text-[#64748B]">
                <ScanLine className="h-8 w-8 text-[#041F4E]/40" />
                <p className="font-semibold text-[#334155]">
                  Appuyez sur « Activer la caméra » pour scanner les billets
                </p>
                <p className="text-[11px]">
                  La caméra se met en pause automatiquement après chaque scan
                </p>
              </div>
            )}
            {scanMut.isPending && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#041F4E]/80 text-white backdrop-blur-xs">
                <Loader2 className="h-8 w-8 animate-spin" />
                <p className="text-xs font-bold">Vérification du billet...</p>
              </div>
            )}
          </div>

          <form onSubmit={handleManualSubmit} className="flex flex-col gap-2 border-t border-[#E2E5EC] pt-4 sm:flex-row">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Code billet manuel (ex. TKT-XXXXXX)"
              className="h-12 flex-1 rounded-xl border border-[#D4D8E0] bg-[#FAF9F6] px-3.5 text-base font-medium uppercase outline-none focus:border-[#041F4E] focus:bg-white sm:h-11 sm:text-sm"
            />
            <button
              type="submit"
              disabled={scanMut.isPending}
              className="h-12 shrink-0 rounded-xl bg-[#041F4E] px-5 text-xs font-bold text-white transition-[background-color] duration-150 hover:bg-[#1863DC] disabled:opacity-60 sm:h-11"
            >
              Valider entrée
            </button>
          </form>
        </div>

        {/* Fallback Search + Recent Check-ins */}
        <div className="space-y-5 lg:col-span-6">
          <div className="rounded-2xl border border-[#E2E5EC] bg-white p-4 sm:p-5">
            <h3 className="text-xs font-bold text-[#041F4E] uppercase">
              Recherche de secours (sans batterie / écran cassé)
            </h3>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#575A63]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nom, téléphone ou code billet..."
                className="h-12 w-full rounded-xl border border-[#D4D8E0] bg-[#FAF9F6] pr-3.5 pl-10 text-base outline-none focus:border-[#041F4E] focus:bg-white sm:h-11 sm:text-sm"
              />
            </div>

            {searchResults && searchResults.tickets.length > 0 && (
              <ul className="mt-3 divide-y divide-[#E2E5EC] overflow-hidden rounded-xl border border-[#E2E5EC]">
                {searchResults.tickets.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 p-3.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#111318]">{t.participantName}</p>
                      <p className="text-[11px] font-medium text-[#575A63]">
                        {t.participantClass} · {t.ticketCode}
                      </p>
                    </div>
                    {t.status === 'VALID' ? (
                      <button
                        type="button"
                        onClick={() => handleFallbackCheckIn(t.ticketCode)}
                        className="min-h-10 shrink-0 rounded-lg bg-[#047857] px-3.5 text-xs font-bold text-white"
                      >
                        Pointer
                      </button>
                    ) : (
                      <span className="shrink-0 rounded-lg bg-[#FEF2F2] px-2.5 py-1.5 text-[11px] font-bold text-[#B91C1C]">
                        Déjà scanné
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-[#E2E5EC] bg-white p-4 sm:p-5">
            <h3 className="text-xs font-bold text-[#041F4E] uppercase">
              Dernières entrées validées
            </h3>
            <div className="mt-3 lg:max-h-72 lg:overflow-y-auto">
              {(stats?.recentCheckIns.length ?? 0) === 0 ? (
                <p className="text-xs text-[#575A63]">Aucune entrée scannée pour l&apos;instant.</p>
              ) : (
                <ul className="divide-y divide-[#F0F2F5] text-xs">
                  {stats?.recentCheckIns.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <span className="block truncate font-bold text-[#111318]">{t.participantName}</span>
                        <span className="text-[11px] text-[#575A63]">{t.participantClass}</span>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-[#047857] tabular-nums">
                        {formatDateTime(t.checkedInAt)} · {t.checkedInByName}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FULL-SCREEN POST-SCAN VERDICT MODAL — Camera is paused until operator taps "Scanner le billet suivant" */}
      {activeVerdict && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Résultat du scan"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#041F4E]/70 p-3 backdrop-blur-xs sm:items-center sm:p-6"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            {/* High-Contrast Status Header */}
            <div
              className={`flex flex-col items-center px-6 py-6 text-center text-white ${
                activeVerdict.verdict === 'ALLOW'
                  ? 'bg-[#047857]'
                  : activeVerdict.verdict === 'ALREADY_USED'
                    ? 'bg-[#D97706]'
                    : 'bg-[#B91C1C]'
              }`}
            >
              {activeVerdict.verdict === 'ALLOW' ? (
                <CheckCircle2 className="h-14 w-14" strokeWidth={2.2} />
              ) : activeVerdict.verdict === 'ALREADY_USED' ? (
                <ShieldAlert className="h-14 w-14" strokeWidth={2.2} />
              ) : (
                <XCircle className="h-14 w-14" strokeWidth={2.2} />
              )}
              <h3 className="mt-2.5 text-xl font-extrabold tracking-tight uppercase">
                {activeVerdict.verdict === 'ALLOW'
                  ? 'ACCÈS AUTORISÉ'
                  : activeVerdict.verdict === 'ALREADY_USED'
                    ? 'DÉJÀ SCANNÉ'
                    : 'BILLET INVALIDE'}
              </h3>
              <p className="mt-1 text-xs font-semibold text-white/90">{activeVerdict.message}</p>
            </div>

            {/* Ticket Identity Body */}
            <div className="space-y-4 p-5 sm:p-6">
              {activeVerdict.ticket && (
                <div className="flex items-center gap-4 rounded-2xl border border-[#E2E5EC] bg-[#F8FAFC] p-3.5">
                  {activeVerdict.ticket.participantPhotoUrl ? (
                    <img
                      src={resolveMediaUrl(activeVerdict.ticket.participantPhotoUrl)}
                      alt={activeVerdict.ticket.participantName}
                      className="h-20 w-20 shrink-0 rounded-xl border-2 border-[#041F4E] object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-[#041F4E] text-white">
                      <User className="h-8 w-8" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-extrabold text-[#111318]">
                      {activeVerdict.ticket.participantName}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#1863DC]">
                      {activeVerdict.ticket.participantClass}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-[#575A63] tabular-nums">
                      {activeVerdict.ticket.ticketCode} · {activeVerdict.ticket.paymentMethod}
                    </p>
                  </div>
                </div>
              )}

              {activeVerdict.verdict === 'ALREADY_USED' && activeVerdict.ticket && (
                <div className="rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                  Premier passage validé le{' '}
                  <strong>{formatDateTime(activeVerdict.ticket.checkedInAt)}</strong> par{' '}
                  <strong>{activeVerdict.ticket.checkedInByName || 'Comité'}</strong>.
                </div>
              )}

              {/* Primary Next-Scan CTA */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={resumeScanning}
                  className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-[#041F4E] px-5 text-sm font-extrabold text-white transition-[transform,background-color] duration-150 hover:bg-[#1863DC] active:scale-[0.98]"
                >
                  <ScanLine className="h-4.5 w-4.5" />
                  {cameraActive ? 'Scanner le billet suivant' : 'Continuer'}
                </button>
                {cameraActive && (
                  <button
                    type="button"
                    onClick={() => void stopCamera()}
                    className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-[#D4D8E0] text-xs font-bold text-[#575A63]"
                  >
                    <X className="h-4 w-4" />
                    Fermer et arrêter la caméra
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
