import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { Banknote, CheckCircle2, ExternalLink, Search, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import {
  fetchParticipants,
  fetchPayments,
  recordCashSale,
} from '@/shared/api/admin.api';
import { STUDENT_APP_URL } from '@/shared/api/client';
import {
  buildWhatsAppTicketLink,
  formatDateTime,
  formatFCFA,
} from '@/shared/lib/format';
import {
  getPriceForLevel,
  type EventSettings,
  type ParticipantOverview,
  type Ticket,
} from '@/shared/schemas/admin.schema';

interface CashCounterViewProps {
  event: EventSettings;
}

export function CashCounterView({ event }: CashCounterViewProps) {
  const queryClient = useQueryClient();
  const [searchExisting, setSearchExisting] = useState('');
  const [selectedExisting, setSelectedExisting] = useState<ParticipantOverview | null>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [classCode, setClassCode] = useState(event.classes[0]?.code ?? '');
  const [amount, setAmount] = useState(
    String(getPriceForLevel(event, event.classes[0]?.level)),
  );
  const [note, setNote] = useState('');

  const [issuedTicket, setIssuedTicket] = useState<Ticket | null>(null);
  const [issuedQR, setIssuedQR] = useState('');

  useEffect(() => {
    const activeLevel = selectedExisting
      ? selectedExisting.level
      : event.classes.find((c) => c.code === classCode)?.level;
    setAmount(String(getPriceForLevel(event, activeLevel)));
  }, [event, classCode, selectedExisting]);

  useEffect(() => {
    if (!issuedTicket) {
      setIssuedQR('');
      return;
    }
    void QRCode.toDataURL(issuedTicket.qrPayload, { width: 220, margin: 1 }).then(setIssuedQR);
  }, [issuedTicket]);

  const { data: candidates } = useQuery({
    queryKey: ['admin-participants', 'cash-lookup', searchExisting],
    queryFn: () => fetchParticipants({ search: searchExisting, status: 'INTERESTED_ONLY' }),
    enabled: searchExisting.trim().length >= 2,
    staleTime: 10_000,
  });

  const { data: recentCash } = useQuery({
    queryKey: ['admin-payments', 'CASH'],
    queryFn: () => fetchPayments({ method: 'CASH' }),
    staleTime: 10_000,
  });

  const mutation = useMutation({
    mutationFn: recordCashSale,
    onSuccess: (res) => {
      setIssuedTicket(res.ticket);
      setSelectedExisting(null);
      setFirstName('');
      setLastName('');
      setPhone('');
      setNote('');
      setSearchExisting('');
      toast.success(
        `Encaissement enregistré (${formatFCFA(res.payment.amount)}) — Billet ${res.ticket.ticketCode} doté & comité alerté !`,
      );
      void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-participants'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function pickCandidate(p: ParticipantOverview) {
    setSelectedExisting(p);
    setFirstName(p.firstName);
    setLastName(p.lastName);
    setPhone(p.phone);
    setClassCode(p.classCode);
    setSearchExisting('');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Montant invalide');
      return;
    }
    if (selectedExisting) {
      mutation.mutate({
        participantId: selectedExisting.id,
        amount: parsedAmount,
        note: note.trim(),
      });
    } else {
      mutation.mutate({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        classCode,
        amount: parsedAmount,
        note: note.trim(),
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E2E5EC] pb-4">
        <p className="font-mono text-[11px] tracking-[0.12em] text-[#575A63] uppercase">
          Guichet Présentiel & Dotation Immédiate
        </p>
        <h2 className="mt-0.5 text-2xl font-semibold text-[#111318]">
          Encaissement Espèces (Cash) sans Wave
        </h2>
        <p className="mt-1 text-xs text-[#575A63]">
          Chaque encaissement présentiel génère immédiatement le billet QR Code de l&apos;étudiant et notifie automatiquement tous les autres membres du comité.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <div className="border border-[#E2E5EC] bg-white p-6 lg:col-span-6">
          {/* Quick search existing J'y serai student */}
          <div className="mb-5 border-b border-[#E2E5EC] pb-5">
            <label className="mb-1.5 block font-mono text-[11px] text-[#575A63] uppercase">
              Retrouver un étudiant déjà inscrit (« J&apos;y serai ! »)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#575A63]" />
              <input
                type="text"
                value={searchExisting}
                onChange={(e) => setSearchExisting(e.target.value)}
                placeholder="Tapez son nom ou numéro WhatsApp..."
                className="h-12 w-full rounded-xl border border-[#D4D8E0] pr-3 pl-9 text-base outline-none focus:border-[#041F4E] sm:h-10 sm:text-sm"
              />
            </div>

            {candidates && candidates.participants.length > 0 && (
              <ul className="mt-2 max-h-44 divide-y divide-[#E2E5EC] overflow-y-auto border border-[#D4D8E0] bg-[#F8FAFC]">
                {candidates.participants.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => pickCandidate(p)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[#EEF2F7]"
                    >
                      <span>
                        <strong>{p.firstName} {p.lastName}</strong> · {p.classLabel}
                      </span>
                      <span className="font-mono text-[#13294B]">{p.phone}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {selectedExisting && (
              <div className="mt-3 flex items-center justify-between border border-[#13294B] bg-[#EEF2F7] px-3 py-2 text-xs">
                <span>
                  Profil lié : <strong>{selectedExisting.firstName} {selectedExisting.lastName}</strong> ({selectedExisting.classLabel})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExisting(null);
                    setFirstName('');
                    setLastName('');
                    setPhone('');
                  }}
                  className="font-mono text-[#13294B] underline"
                >
                  Changer
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#13294B] uppercase">
              <UserPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {selectedExisting ? 'Montant encaissé' : 'Ou enregistrer un nouvel étudiant en présentiel'}
            </div>

            {!selectedExisting && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#575A63] uppercase">Prénom</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="h-12 w-full rounded-xl border border-[#D4D8E0] px-3 text-base outline-none focus:border-[#041F4E] sm:h-10 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#575A63] uppercase">Nom</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="h-12 w-full rounded-xl border border-[#D4D8E0] px-3 text-base outline-none focus:border-[#041F4E] sm:h-10 sm:text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#575A63] uppercase">WhatsApp</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="77 123 45 67"
                      className="h-12 w-full rounded-xl border border-[#D4D8E0] px-3 text-base outline-none focus:border-[#041F4E] sm:h-10 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold text-[#575A63] uppercase">Classe</label>
                    <select
                      value={classCode}
                      onChange={(e) => setClassCode(e.target.value)}
                      className="h-12 w-full rounded-xl border border-[#D4D8E0] bg-white px-2.5 text-base outline-none focus:border-[#041F4E] sm:h-10 sm:text-sm"
                    >
                      {event.classes.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">
                  Montant reçu (FCFA)
                </label>
                <input
                  type="number"
                  required
                  min={500}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-10 w-full border border-[#D4D8E0] px-3 font-mono text-sm font-semibold tabular-nums outline-none focus:border-[#13294B]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">
                  Note (optionnel)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ex. Reçu en salle L3"
                  className="h-10 w-full border border-[#D4D8E0] px-3 text-sm outline-none focus:border-[#13294B]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex h-11 w-full items-center justify-center gap-2 bg-[#13294B] text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#1C3B6B] active:scale-[0.98] disabled:opacity-60"
            >
              <Banknote className="h-4 w-4" strokeWidth={1.75} />
              {mutation.isPending
                ? 'Enregistrement...'
                : 'Encaisser, doter le billet & alerter le comité'}
            </button>
          </form>
        </div>

        {/* Right: Issued Ticket Result + Recent Cash History */}
        <div className="space-y-6 lg:col-span-6">
          {issuedTicket && (
            <div className="border border-[#047857] bg-[#ECFDF5] p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#047857] uppercase">
                  <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
                  Billet Doté · {issuedTicket.ticketCode}
                </span>
                <span className="font-mono text-xs font-semibold text-[#065F46] tabular-nums">
                  {formatFCFA(issuedTicket.amount)}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                {issuedQR && (
                  <img
                    src={issuedQR}
                    alt={issuedTicket.ticketCode}
                    className="h-28 w-28 border border-[#047857]/30 bg-white p-1"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1 text-sm">
                  <p className="font-semibold text-[#111318]">{issuedTicket.participantName}</p>
                  <p className="font-mono text-xs text-[#575A63]">{issuedTicket.participantClass}</p>
                  <p className="font-mono text-xs text-[#575A63]">{issuedTicket.participantPhone}</p>
                  <a
                    href={buildWhatsAppTicketLink(
                      issuedTicket.participantPhone,
                      issuedTicket.participantName,
                      issuedTicket.ticketCode,
                      STUDENT_APP_URL,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 bg-[#047857] px-3 py-2 text-xs font-medium text-white"
                  >
                    Envoyer le lien E-Billet sur WhatsApp
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </a>
                </div>
              </div>
            </div>
          )}

          <div className="border border-[#E2E5EC] bg-white p-5">
            <h3 className="font-mono text-xs font-semibold tracking-[0.1em] text-[#111318] uppercase">
              Derniers encaissements présentiels (Cash)
            </h3>
            <div className="mt-3 lg:max-h-80 lg:overflow-y-auto">
              {(recentCash?.payments.length ?? 0) === 0 ? (
                <p className="py-4 text-xs text-[#575A63]">Aucun encaissement cash enregistré.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E5EC] font-mono text-[10px] text-[#575A63] uppercase">
                      <th className="py-2">Étudiant</th>
                      <th className="py-2">Encaissé par</th>
                      <th className="py-2 text-right">Montant</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F5]">
                    {recentCash?.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5">
                          <span className="block font-medium text-[#111318]">{p.participantName}</span>
                          <span className="font-mono text-[10px] text-[#575A63]">{p.participantClass}</span>
                        </td>
                        <td className="py-2.5 text-[#3A3D45]">
                          <span className="block">{p.recordedByName}</span>
                          <span className="font-mono text-[10px] text-[#575A63]">{formatDateTime(p.createdAt)}</span>
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold text-[#047857] tabular-nums">
                          {formatFCFA(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
