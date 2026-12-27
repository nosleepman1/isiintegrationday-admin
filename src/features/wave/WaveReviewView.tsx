import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, ExternalLink, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  approveWavePayment,
  fetchPayments,
  rejectWavePayment,
} from '@/shared/api/admin.api';
import { resolveMediaUrl, STUDENT_APP_URL } from '@/shared/api/client';
import {
  buildWhatsAppTicketLink,
  formatDateTime,
  formatFCFA,
} from '@/shared/lib/format';
import type { Payment } from '@/shared/schemas/admin.schema';

export function WaveReviewView() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | ''>('PENDING');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [lastApprovedTicket, setLastApprovedTicket] = useState<{
    name: string;
    phone: string;
    code: string;
  } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-payments', 'WAVE', statusFilter, search],
    queryFn: () => fetchPayments({ method: 'WAVE', status: statusFilter, search }),
    staleTime: 10_000,
  });

  const payments = data?.payments ?? [];
  const selected: Payment | undefined =
    payments.find((p) => p.id === selectedId) ?? payments[0];

  const approveMut = useMutation({
    mutationFn: (id: string) => approveWavePayment(id),
    onSuccess: (res) => {
      toast.success(`Paiement validé · Billet ${res.ticket.ticketCode} généré`);
      setLastApprovedTicket({
        name: res.ticket.participantName,
        phone: res.ticket.participantPhone,
        code: res.ticket.ticketCode,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-participants'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const rejectMut = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => rejectWavePayment(id, reason),
    onSuccess: () => {
      toast.info('Preuve Wave rejetée');
      setRejectReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E5EC] pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-[0.12em] text-[#575A63] uppercase">
            Contrôle des reçus Wave
          </p>
          <h2 className="mt-0.5 text-2xl font-semibold text-[#111318]">
            Validation par ID de transaction & capture
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['PENDING', 'APPROVED', 'REJECTED', ''] as const).map((st) => (
            <button
              key={st || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-9 border px-3 font-mono text-xs transition-[background-color,color] duration-150 ${
                statusFilter === st
                  ? 'border-[#13294B] bg-[#13294B] text-white'
                  : 'border-[#D4D8E0] bg-white text-[#3A3D45] hover:border-[#13294B]'
              }`}
            >
              {st === 'PENDING'
                ? 'En attente'
                : st === 'APPROVED'
                  ? 'Validés'
                  : st === 'REJECTED'
                    ? 'Rejetés'
                    : 'Tous'}
            </button>
          ))}
        </div>
      </div>

      {lastApprovedTicket && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#047857] bg-[#ECFDF5] px-4 py-3 text-xs">
          <span className="text-[#065F46]">
            Billet <strong className="font-mono">{lastApprovedTicket.code}</strong> doté pour <strong>{lastApprovedTicket.name}</strong>.
          </span>
          <a
            href={buildWhatsAppTicketLink(
              lastApprovedTicket.phone,
              lastApprovedTicket.name,
              lastApprovedTicket.code,
              STUDENT_APP_URL,
            )}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-[#047857] px-3 py-1.5 font-medium text-white"
          >
            Prévenir l&apos;étudiant sur WhatsApp
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
          </a>
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#575A63]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par ID Wave, nom ou téléphone..."
          className="h-10 w-full border border-[#D4D8E0] bg-white pr-3 pl-9 text-sm outline-none focus:border-[#13294B]"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Queue list */}
        <div className="border border-[#E2E5EC] bg-white lg:col-span-5">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 animate-pulse bg-[#F1F3F6]" />
              ))}
            </div>
          ) : payments.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#575A63]">
              Aucune soumission Wave dans cette catégorie.
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E5EC]">
              {payments.map((p) => {
                const active = selected?.id === p.id;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(p.id)}
                      className={`flex w-full items-start justify-between gap-3 p-4 text-left transition-[background-color] duration-150 ${
                        active ? 'bg-[#EEF2F7]' : 'hover:bg-[#F8F9FA]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#111318]">
                          {p.participantName}
                        </p>
                        <p className="font-mono text-xs text-[#13294B]">
                          TX: {p.waveTransactionId}
                        </p>
                        <p className="mt-0.5 text-xs text-[#575A63]">
                          {p.participantClass} · {p.participantPhone}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="block font-mono text-xs font-semibold tabular-nums">
                          {formatFCFA(p.amount)}
                        </span>
                        <span
                          className={`mt-1 inline-block font-mono text-[10px] font-semibold uppercase ${
                            p.status === 'PENDING'
                              ? 'text-[#B45309]'
                              : p.status === 'APPROVED'
                                ? 'text-[#047857]'
                                : 'text-[#B91C1C]'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Inspection pane */}
        <div className="border border-[#E2E5EC] bg-white p-6 lg:col-span-7">
          {!selected ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#575A63]">
              Sélectionnez une preuve Wave pour l&apos;inspecter.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E5EC] pb-4">
                <div>
                  <h3 className="text-lg font-semibold text-[#111318]">{selected.participantName}</h3>
                  <p className="text-xs text-[#575A63]">
                    {selected.participantClass} · {selected.participantPhone} · Soumis le {formatDateTime(selected.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="block font-mono text-lg font-semibold text-[#13294B] tabular-nums">
                    {formatFCFA(selected.amount)}
                  </span>
                </div>
              </div>

              {/* Highlighted Wave Transaction ID */}
              <div className="flex items-center justify-between border border-[#13294B]/30 bg-[#F8FAFC] px-4 py-3">
                <div>
                  <span className="block font-mono text-[10px] text-[#575A63] uppercase">
                    ID de transaction Wave à comparer
                  </span>
                  <span className="font-mono text-lg font-semibold tracking-wider text-[#13294B]">
                    {selected.waveTransactionId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(selected.waveTransactionId ?? '');
                    toast.success('ID Wave copié');
                  }}
                  className="inline-flex h-9 items-center gap-1.5 border border-[#D4D8E0] bg-white px-3 font-mono text-xs text-[#111318] hover:border-[#13294B]"
                >
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Copier
                </button>
              </div>

              {/* Authenticated Screenshot Preview */}
              {selected.proofUrl && (
                <div>
                  <p className="mb-2 font-mono text-[11px] text-[#575A63] uppercase">
                    Capture d&apos;écran du reçu Wave (accès privé admin)
                  </p>
                  <a
                    href={resolveMediaUrl(selected.proofUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden border border-[#E2E5EC] bg-[#F1F3F6]"
                  >
                    <img
                      src={resolveMediaUrl(selected.proofUrl)}
                      alt={`Capture Wave ${selected.waveTransactionId}`}
                      className="mx-auto max-h-[420px] object-contain"
                    />
                  </a>
                </div>
              )}

              {selected.status === 'PENDING' ? (
                <div className="space-y-3 border-t border-[#E2E5EC] pt-4">
                  <button
                    type="button"
                    disabled={approveMut.isPending}
                    onClick={() => approveMut.mutate(selected.id)}
                    className="flex h-11 w-full items-center justify-center gap-2 bg-[#047857] text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#065F46] active:scale-[0.98] disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" strokeWidth={2} />
                    {approveMut.isPending
                      ? 'Validation et génération du billet...'
                      : 'Confirmer le paiement & Doter le E-Billet QR'}
                  </button>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Motif de rejet (ex. ID introuvable dans l'historique Wave)"
                      className="h-10 flex-1 border border-[#D4D8E0] px-3 text-xs outline-none focus:border-[#B91C1C]"
                    />
                    <button
                      type="button"
                      disabled={rejectMut.isPending}
                      onClick={() =>
                        rejectMut.mutate({
                          id: selected.id,
                          reason: rejectReason || 'ID de transaction non vérifié sur Wave',
                        })
                      }
                      className="inline-flex h-10 items-center gap-1.5 border border-[#B91C1C] px-4 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2} />
                      Rejeter
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border-t border-[#E2E5EC] pt-4 text-xs text-[#575A63]">
                  Traité par <strong>{selected.reviewedByName || 'Comité'}</strong> le{' '}
                  {formatDateTime(selected.reviewedAt)}
                  {selected.rejectionReason && (
                    <p className="mt-1 text-[#B91C1C]">Motif : {selected.rejectionReason}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
