import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Copy, ExternalLink, Phone, Search, X } from 'lucide-react';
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
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [adminTxNote, setAdminTxNote] = useState('');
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

  useEffect(() => {
    setAdminTxNote(selected?.waveTransactionId ?? '');
  }, [selected?.id, selected?.waveTransactionId]);

  const approveMut = useMutation({
    mutationFn: ({ id, txId }: { id: string; txId?: string }) => approveWavePayment(id, txId),
    onSuccess: (res) => {
      toast.success(`Paiement validé · Billet ${res.ticket.ticketCode} généré`);
      setLastApprovedTicket({
        name: res.ticket.participantName,
        phone: res.ticket.participantPhone,
        code: res.ticket.ticketCode,
      });
      setAdminTxNote('');
      setMobileDetailOpen(false);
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
      setMobileDetailOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E2E5EC] pb-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.12em] text-[#575A63] uppercase">
            Contrôle des reçus Wave
          </p>
          <h2 className="mt-0.5 text-xl font-bold text-[#111318] sm:text-2xl">
            Validation par capture & numéro payeur
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['PENDING', 'APPROVED', 'REJECTED', ''] as const).map((st) => (
            <button
              key={st || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-10 rounded-xl border px-3.5 text-xs font-bold transition-[transform,background-color,color] duration-150 active:scale-[0.96] ${
                statusFilter === st
                  ? 'border-[#041F4E] bg-[#041F4E] text-white'
                  : 'border-[#D4D8E0] bg-white text-[#3A3D45] hover:border-[#041F4E]'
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
            Billet <strong>{lastApprovedTicket.code}</strong> doté pour <strong>{lastApprovedTicket.name}</strong>.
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
            className="inline-flex min-h-9 items-center gap-1.5 bg-[#047857] px-3 py-1.5 font-semibold text-white"
          >
            Prévenir sur WhatsApp
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#575A63]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par numéro payeur, nom ou ID Wave..."
          className="h-12 w-full rounded-xl border border-[#D4D8E0] bg-white pr-3 pl-9 text-base outline-none focus:border-[#041F4E] sm:h-11 sm:text-sm"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Queue list — hidden on mobile when inspecting a specific receipt */}
        <div
          className={`overflow-hidden rounded-2xl border border-[#E2E5EC] bg-white lg:col-span-5 ${
            mobileDetailOpen ? 'hidden lg:block' : 'block'
          }`}
        >
          {isLoading ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-[#F1F3F6]" />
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
                      onClick={() => {
                        setSelectedId(p.id);
                        setMobileDetailOpen(true);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`flex w-full items-start justify-between gap-3 p-4 text-left transition-[background-color] duration-150 ${
                        active ? 'bg-[#EEF2F7]' : 'hover:bg-[#F8F9FA]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#111318]">
                          {p.participantName}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-[#13294B] tabular-nums">
                          Payeur Wave : {p.wavePayerPhone || p.participantPhone}
                        </p>
                        <p className="mt-0.5 text-xs text-[#575A63]">
                          {p.participantClass}
                          {p.waveTransactionId ? ` · TX ${p.waveTransactionId}` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="block text-xs font-bold tabular-nums">
                          {formatFCFA(p.amount)}
                        </span>
                        <span
                          className={`mt-1 inline-block text-[10px] font-bold uppercase ${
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

        {/* Inspection pane — full-width on mobile with Back button */}
        <div
          className={`rounded-2xl border border-[#E2E5EC] bg-white p-5 sm:p-6 lg:col-span-7 ${
            mobileDetailOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileDetailOpen(false)}
            className="mb-4 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#D4D8E0] bg-[#F8F9FA] px-3.5 text-xs font-bold text-[#041F4E] lg:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour à la liste des reçus
          </button>
          {!selected ? (
            <div className="flex h-64 items-center justify-center text-sm text-[#575A63]">
              Sélectionnez une preuve Wave pour l&apos;inspecter.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E5EC] pb-4">
                <div>
                  <h3 className="text-lg font-bold text-[#111318]">{selected.participantName}</h3>
                  <p className="text-xs text-[#575A63]">
                    {selected.participantClass} · WhatsApp {selected.participantPhone} ·{' '}
                    {formatDateTime(selected.createdAt)}
                  </p>
                </div>
                <span className="text-lg font-extrabold text-[#13294B] tabular-nums">
                  {formatFCFA(selected.amount)}
                </span>
              </div>

              {/* Highlighted Wave Payer Phone */}
              <div className="flex flex-wrap items-center justify-between gap-3 border border-[#13294B]/30 bg-[#F8FAFC] px-4 py-3">
                <div>
                  <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#575A63] uppercase">
                    <Phone className="h-3.5 w-3.5 text-[#13294B]" />
                    Numéro ayant payé sur Wave
                  </span>
                  <span className="mt-0.5 block text-lg font-extrabold text-[#13294B] tabular-nums">
                    {selected.wavePayerPhone || selected.participantPhone}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(
                      selected.wavePayerPhone || selected.participantPhone || '',
                    );
                    toast.success('Numéro payeur copié');
                  }}
                  className="inline-flex h-9 items-center gap-1.5 border border-[#D4D8E0] bg-white px-3 text-xs font-semibold text-[#111318] hover:border-[#13294B]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copier
                </button>
              </div>

              {/* Authenticated Screenshot Preview */}
              {selected.proofUrl && (
                <div>
                  <p className="mb-2 text-[11px] font-bold text-[#575A63] uppercase">
                    Capture du reçu Wave (cliquez pour agrandir)
                  </p>
                  <a
                    href={resolveMediaUrl(selected.proofUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden border border-[#E2E5EC] bg-[#F1F3F6]"
                  >
                    <img
                      src={resolveMediaUrl(selected.proofUrl)}
                      alt="Capture Wave"
                      className="mx-auto max-h-[420px] object-contain"
                    />
                  </a>
                </div>
              )}

              {selected.status === 'PENDING' ? (
                <div className="space-y-3 border-t border-[#E2E5EC] pt-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#575A63]">
                      Noter l&apos;ID de transaction lu sur la capture (optionnel, anti-doublon)
                    </label>
                    <input
                      type="text"
                      value={adminTxNote}
                      onChange={(e) => setAdminTxNote(e.target.value.toUpperCase())}
                      placeholder="Ex. T2026... (facultatif)"
                      className="h-12 w-full rounded-xl border border-[#D4D8E0] px-3 text-base uppercase outline-none focus:border-[#041F4E] sm:h-11 sm:text-sm"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={approveMut.isPending}
                    onClick={() =>
                      approveMut.mutate({ id: selected.id, txId: adminTxNote.trim() || undefined })
                    }
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#047857] text-sm font-bold text-white transition-[transform,background-color] duration-150 hover:bg-[#065F46] active:scale-[0.98] disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" strokeWidth={2.2} />
                    {approveMut.isPending
                      ? 'Validation et génération du pass...'
                      : 'Confirmer le paiement & Doter le E-Billet'}
                  </button>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Motif de rejet (ex. capture illisible ou paiement non reçu)"
                      className="h-12 flex-1 rounded-xl border border-[#D4D8E0] px-3 text-base outline-none focus:border-[#B91C1C] sm:h-11 sm:text-xs"
                    />
                    <button
                      type="button"
                      disabled={rejectMut.isPending}
                      onClick={() =>
                        rejectMut.mutate({
                          id: selected.id,
                          reason: rejectReason || 'Capture non vérifiée dans l\'historique Wave',
                        })
                      }
                      className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[#B91C1C] px-4 text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2] sm:h-11"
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
                  {selected.waveTransactionId && (
                    <span className="ml-2 font-semibold text-[#13294B]">
                      · TX {selected.waveTransactionId}
                    </span>
                  )}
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
