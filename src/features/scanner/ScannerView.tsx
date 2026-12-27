import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Search,
  ShieldAlert,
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

export function ScannerView() {
  const queryClient = useQueryClient();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScannedRef = useRef<{ value: string; at: number }>({ value: '', at: 0 });

  const [cameraActive, setCameraActive] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastResult, setLastResult] = useState<ScanResultState | null>(null);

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
      setLastResult({
        verdict: res.verdict,
        message: res.message,
        ticket: res.ticket,
      });
      if (res.verdict === 'ALLOW') {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
      void queryClient.invalidateQueries({ queryKey: ['scanner-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        void scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  async function toggleCamera() {
    if (cameraActive) {
      if (scannerRef.current?.isScanning) {
        await scannerRef.current.stop().catch(() => {});
      }
      setCameraActive(false);
      return;
    }

    try {
      const qr = new Html5Qrcode('isi-qr-reader');
      scannerRef.current = qr;
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          const now = Date.now();
          if (
            decodedText === lastScannedRef.current.value &&
            now - lastScannedRef.current.at < 3500
          ) {
            return;
          }
          lastScannedRef.current = { value: decodedText, at: now };
          if (decodedText.startsWith('ISI26:')) {
            scanMut.mutate({ qrPayload: decodedText });
          } else {
            scanMut.mutate({ ticketCode: decodedText });
          }
        },
        () => {
          // Frame without QR code: ignore quietly
        },
      );
      setCameraActive(true);
    } catch {
      toast.error('Impossible d\'accéder à la caméra. Vérifiez les permissions HTTPS/navigateur.');
    }
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const raw = manualInput.trim();
    if (!raw) return;
    if (raw.toUpperCase().startsWith('ISI26:')) {
      scanMut.mutate({ qrPayload: raw });
    } else {
      scanMut.mutate({ ticketCode: raw.toUpperCase() });
    }
    setManualInput('');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E5EC] pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.12em] text-[#575A63] uppercase">
            Contrôle d&apos;Accès Jour J · Anti-Doublon Atomique
          </p>
          <h2 className="mt-0.5 text-2xl font-semibold text-[#111318]">
            Scanner E-Billets QR Code
          </h2>
        </div>

        <div className="border border-[#13294B] bg-[#13294B] px-4 py-2 text-right text-white">
          <span className="block font-mono text-[10px] text-[#B6C5DC] uppercase">Présents scannés</span>
          <span className="font-mono text-xl font-semibold tabular-nums">
            {stats?.checkedInTickets ?? 0} / {stats?.confirmedTickets ?? 0}
          </span>
        </div>
      </div>

      {/* Verdict Banner */}
      {lastResult && (
        <div
          className={`border-2 p-6 ${
            lastResult.verdict === 'ALLOW'
              ? 'border-[#047857] bg-[#ECFDF5]'
              : 'border-[#B91C1C] bg-[#FEF2F2]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-5">
            {lastResult.ticket?.participantPhotoUrl && (
              <img
                src={resolveMediaUrl(lastResult.ticket.participantPhotoUrl)}
                alt={lastResult.ticket.participantName}
                className="h-24 w-24 shrink-0 border-2 border-[#111318] object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-mono text-sm font-bold uppercase">
                {lastResult.verdict === 'ALLOW' ? (
                  <>
                    <CheckCircle2 className="h-6 w-6 text-[#047857]" strokeWidth={2} />
                    <span className="text-[#047857]">ACCÈS AUTORISÉ</span>
                  </>
                ) : lastResult.verdict === 'ALREADY_USED' ? (
                  <>
                    <ShieldAlert className="h-6 w-6 text-[#B91C1C]" strokeWidth={2} />
                    <span className="text-[#B91C1C]">DÉJÀ SCANNÉ — ACCÈS REFUSÉ</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-6 w-6 text-[#B91C1C]" strokeWidth={2} />
                    <span className="text-[#B91C1C]">BILLET INVALIDE</span>
                  </>
                )}
              </div>
              <p className="mt-1 text-base font-semibold text-[#111318]">{lastResult.message}</p>
              {lastResult.ticket && (
                <p className="mt-1 font-mono text-xs text-[#3A3D45]">
                  {lastResult.ticket.participantName} · {lastResult.ticket.participantClass} ·{' '}
                  {lastResult.ticket.ticketCode} ({lastResult.ticket.paymentMethod})
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Camera + Manual Code */}
        <div className="space-y-4 border border-[#E2E5EC] bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-semibold text-[#111318] uppercase">
              Caméra Scanner
            </h3>
            <button
              type="button"
              onClick={() => void toggleCamera()}
              className={`inline-flex h-10 items-center gap-2 px-4 text-xs font-semibold text-white transition-[transform,background-color] duration-150 active:scale-[0.97] ${
                cameraActive ? 'bg-[#B91C1C] hover:bg-[#991B1B]' : 'bg-[#13294B] hover:bg-[#1C3B6B]'
              }`}
            >
              {cameraActive ? (
                <>
                  <CameraOff className="h-4 w-4" strokeWidth={1.75} />
                  Arrêter la caméra
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" strokeWidth={1.75} />
                  Activer la caméra QR
                </>
              )}
            </button>
          </div>

          <div
            id="isi-qr-reader"
            className="min-h-64 w-full overflow-hidden border border-dashed border-[#CBD5E1] bg-[#F8FAFC]"
          />

          <form onSubmit={handleManualSubmit} className="flex gap-2 border-t border-[#E2E5EC] pt-4">
            <input
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="Ou saisir le code billet (ex. TKT-XXXXXX ou QR)"
              className="h-10 flex-1 border border-[#D4D8E0] px-3 font-mono text-xs uppercase outline-none focus:border-[#13294B]"
            />
            <button
              type="submit"
              disabled={scanMut.isPending}
              className="h-10 bg-[#13294B] px-4 text-xs font-semibold text-white"
            >
              Valider entrée
            </button>
          </form>
        </div>

        {/* Fallback Search + Recent Check-ins */}
        <div className="space-y-5 lg:col-span-6">
          <div className="border border-[#E2E5EC] bg-white p-5">
            <h3 className="font-mono text-xs font-semibold text-[#111318] uppercase">
              Recherche de secours (écran cassé / sans batterie)
            </h3>
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#575A63]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nom, téléphone ou code billet..."
                className="h-10 w-full border border-[#D4D8E0] pr-3 pl-9 text-sm outline-none focus:border-[#13294B]"
              />
            </div>

            {searchResults && searchResults.tickets.length > 0 && (
              <ul className="mt-3 divide-y divide-[#E2E5EC] border border-[#E2E5EC]">
                {searchResults.tickets.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 p-3 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#111318]">{t.participantName}</p>
                      <p className="font-mono text-[11px] text-[#575A63]">
                        {t.participantClass} · {t.ticketCode}
                      </p>
                    </div>
                    {t.status === 'VALID' ? (
                      <button
                        type="button"
                        onClick={() => scanMut.mutate({ ticketCode: t.ticketCode })}
                        className="shrink-0 bg-[#047857] px-3 py-1.5 font-mono text-[11px] font-semibold text-white"
                      >
                        Pointer présent
                      </button>
                    ) : (
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-[#B91C1C]">
                        Déjà scanné
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="border border-[#E2E5EC] bg-white p-5">
            <h3 className="font-mono text-xs font-semibold text-[#111318] uppercase">
              Dernières entrées validées
            </h3>
            <div className="mt-3 max-h-64 overflow-y-auto">
              {(stats?.recentCheckIns.length ?? 0) === 0 ? (
                <p className="text-xs text-[#575A63]">Aucune entrée scannée pour l&apos;instant.</p>
              ) : (
                <ul className="divide-y divide-[#F0F2F5] text-xs">
                  {stats?.recentCheckIns.map((t) => (
                    <li key={t.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <span className="font-medium text-[#111318]">{t.participantName}</span>
                        <span className="ml-2 font-mono text-[10px] text-[#575A63]">
                          {t.participantClass}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#047857] tabular-nums">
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
    </div>
  );
}
