import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Plus, QrCode, RefreshCw, Save, Search, UserCheck, UserX } from 'lucide-react';
import { toast } from 'sonner';
import {
  connectWhatsAppQR,
  createStaffMember,
  fetchParticipants,
  fetchStaffList,
  fetchWhatsAppStatus,
  toggleStaffActive,
  updateEventSettings,
} from '@/shared/api/admin.api';
import { formatDateTime, formatFCFA, formatRoleLabel } from '@/shared/lib/format';
import type { EventSettings, Role } from '@/shared/schemas/admin.schema';

export function ParticipantsDirectoryView() {
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-participants', search, level, status],
    queryFn: () => fetchParticipants({ search, level, status }),
    staleTime: 15_000,
  });

  const rows = data?.participants ?? [];

  return (
    <div className="space-y-5">
      <div className="border-b border-[#E2E5EC] pb-4">
        <p className="font-mono text-[11px] tracking-[0.12em] text-[#575A63] uppercase">
          Base Étudiants ISI Keur Massar
        </p>
        <h2 className="mt-0.5 text-2xl font-semibold text-[#111318]">
          Annuaire des inscrits & billets ({rows.length})
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:gap-3">
        <div className="relative sm:min-w-60 sm:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#575A63]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nom, téléphone, code inscription ou code billet..."
            className="h-12 w-full rounded-xl border border-[#D4D8E0] bg-white pr-3 pl-9 text-base outline-none focus:border-[#041F4E] sm:h-10 sm:text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
          <select
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="h-12 rounded-xl border border-[#D4D8E0] bg-white px-3 text-base outline-none sm:h-10 sm:text-xs"
          >
            <option value="">Tous niveaux</option>
            <option value="L1">L1</option>
            <option value="L2">L2</option>
            <option value="L3">L3</option>
            <option value="Master">Master</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-12 rounded-xl border border-[#D4D8E0] bg-white px-3 text-base outline-none sm:h-10 sm:text-xs"
          >
            <option value="">Tous statuts</option>
            <option value="CONFIRMED">Billet confirmé</option>
            <option value="PENDING_WAVE">Wave en attente</option>
            <option value="INTERESTED_ONLY">J&apos;y serai seul</option>
            <option value="CHECKED_IN">Déjà scanné</option>
          </select>
        </div>
      </div>

      {/* Mobile Cards — Zero horizontal scroll on phones */}
      <div className="space-y-3 md:hidden">
        {isLoading ? (
          <div className="rounded-xl border border-[#E2E5EC] bg-white p-6 text-center text-xs text-[#575A63]">
            Chargement...
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-[#E2E5EC] bg-white p-6 text-center text-xs text-[#575A63]">
            Aucun étudiant ne correspond aux filtres.
          </div>
        ) : (
          rows.map((p) => (
            <div key={p.id} className="rounded-xl border border-[#E2E5EC] bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#111318]">
                    {p.firstName} {p.lastName}
                  </p>
                  <p className="text-xs font-medium text-[#575A63]">
                    {p.classLabel} · {p.phone}
                  </p>
                </div>
                {p.ticketCode ? (
                  <span
                    className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold ${
                      p.ticketStatus === 'USED'
                        ? 'bg-[#FFFBEB] text-[#B45309]'
                        : 'bg-[#ECFDF5] text-[#047857]'
                    }`}
                  >
                    {p.ticketCode}
                  </span>
                ) : (
                  <span className="shrink-0 rounded-lg bg-[#F4F4F1] px-2 py-1 text-[10px] font-semibold text-[#575A63]">
                    Sans billet
                  </span>
                )}
              </div>
              <div className="mt-2.5 flex items-center justify-between border-t border-[#F0F2F5] pt-2 text-[11px]">
                <span className="font-semibold text-[#047857] tabular-nums">
                  {p.amountPaid > 0
                    ? `${p.paymentMethod} · ${formatFCFA(p.amountPaid)}`
                    : p.paymentStatus === 'PENDING'
                      ? 'Wave en attente'
                      : 'Non payé'}
                </span>
                <span className="text-[#575A63] tabular-nums">{formatDateTime(p.createdAt)}</span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Data Table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-[#E2E5EC] bg-white md:block">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E5EC] bg-[#F8F9FA] font-mono text-[10px] text-[#575A63] uppercase">
              <th className="px-4 py-3">Étudiant</th>
              <th className="px-4 py-3">Classe</th>
              <th className="px-4 py-3">Affiche</th>
              <th className="px-4 py-3">Paiement</th>
              <th className="px-4 py-3">Billet</th>
              <th className="px-4 py-3 text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F5]">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#575A63]">
                  Chargement...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#575A63]">
                  Aucun étudiant ne correspond aux filtres.
                </td>
              </tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3">
                    <span className="block font-semibold text-[#111318]">
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="font-mono text-[11px] text-[#575A63]">{p.phone}</span>
                  </td>
                  <td className="px-4 py-3">{p.classLabel}</td>
                  <td className="px-4 py-3 font-mono">
                    {p.posterGenerated ? `Oui (${p.posterCount})` : 'Non'}
                  </td>
                  <td className="px-4 py-3">
                    {p.amountPaid > 0 ? (
                      <span className="font-mono font-semibold text-[#047857] tabular-nums">
                        {p.paymentMethod} · {formatFCFA(p.amountPaid)}
                      </span>
                    ) : p.paymentStatus === 'PENDING' ? (
                      <span className="font-mono font-semibold text-[#B45309]">Wave en attente</span>
                    ) : (
                      <span className="text-[#575A63]">Non payé</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {p.ticketCode ? (
                      <span
                        className={
                          p.ticketStatus === 'USED'
                            ? 'font-semibold text-[#B45309]'
                            : 'font-semibold text-[#13294B]'
                        }
                      >
                        {p.ticketCode} ({p.ticketStatus})
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[11px] text-[#575A63]">
                    {formatDateTime(p.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

interface SettingsAndStaffViewProps {
  event: EventSettings;
  currentStaffId: string;
}

export function SettingsAndStaffView({ event, currentStaffId }: SettingsAndStaffViewProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EventSettings>(event);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<Role>('TREASURER');
  const [newPass, setNewPass] = useState('');
  const [waQR, setWaQR] = useState<{ qrBase64?: string; pairingCode?: string } | null>(null);

  const { data: staffData } = useQuery({
    queryKey: ['admin-staff'],
    queryFn: fetchStaffList,
    staleTime: 30_000,
  });

  const waStatusQuery = useQuery({
    queryKey: ['admin-whatsapp-status'],
    queryFn: fetchWhatsAppStatus,
    staleTime: 15_000,
  });

  const waConnectMut = useMutation({
    mutationFn: connectWhatsAppQR,
    onSuccess: (res) => {
      if (res.connected) {
        setWaQR(null);
        toast.success('WhatsApp déjà connecté !');
      } else {
        setWaQR({ qrBase64: res.qrBase64, pairingCode: res.pairingCode });
        toast.info('Scannez le QR Code depuis WhatsApp > Appareils connectés');
      }
      void queryClient.invalidateQueries({ queryKey: ['admin-whatsapp-status'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveSettingsMut = useMutation({
    mutationFn: () => updateEventSettings(form),
    onSuccess: () => {
      toast.success('Paramètres de l\'événement enregistrés');
      void queryClient.invalidateQueries({ queryKey: ['admin-event'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addStaffMut = useMutation({
    mutationFn: () =>
      createStaffMember({
        fullName: newName.trim(),
        email: newEmail.trim(),
        phone: newPhone.trim(),
        role: newRole,
        password: newPass,
      }),
    onSuccess: () => {
      toast.success('Membre du comité ajouté');
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewPass('');
      void queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleStaffMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => toggleStaffActive(id, active),
    onSuccess: () => {
      toast.success('Statut du compte mis à jour');
      void queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E5EC] pb-4">
        <p className="font-mono text-[11px] tracking-[0.12em] text-[#575A63] uppercase">
          Administration Super Admin
        </p>
        <h2 className="mt-0.5 text-2xl font-semibold text-[#111318]">
          Paramètres de l&apos;événement & Équipe Comité
        </h2>
      </div>

      {/* WhatsApp OTP Gateway (Evolution API) */}
      <div className="rounded-2xl border border-[#E2E5EC] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-bold text-[#041F4E] uppercase">
              <MessageCircle className="h-4 w-4 text-[#047857]" />
              Passerelle WhatsApp OTP (Evolution API)
            </h3>
            <p className="mt-1 text-xs text-[#575A63]">
              Envoi des codes de vérification à 6 chiffres et confirmations automatiques de billets.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                waStatusQuery.data?.connected
                  ? 'bg-[#ECFDF5] text-[#047857]'
                  : 'bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              {waStatusQuery.data?.connected
                ? `Connecté (${waStatusQuery.data.instance})`
                : waStatusQuery.data?.configured
                  ? `Déconnecté (${waStatusQuery.data.state})`
                  : 'Non configuré'}
            </span>
            <button
              type="button"
              onClick={() => void waStatusQuery.refetch()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4D8E0] px-3 text-xs font-semibold text-[#111318] hover:border-[#041F4E]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualiser
            </button>
          </div>
        </div>

        {waStatusQuery.data?.configured && !waStatusQuery.data.connected && (
          <div className="mt-4 border-t border-[#E2E5EC] pt-4">
            <button
              type="button"
              disabled={waConnectMut.isPending}
              onClick={() => waConnectMut.mutate()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#041F4E] px-4 text-xs font-bold text-white hover:bg-[#1863DC] disabled:opacity-60"
            >
              <QrCode className="h-4 w-4" />
              {waConnectMut.isPending ? 'Génération du QR...' : 'Afficher le QR Code WhatsApp'}
            </button>

            {waQR?.qrBase64 && (
              <div className="mt-4 flex flex-col items-center gap-2 rounded-xl border border-[#E2E5EC] bg-[#F8FAFC] p-4">
                <img
                  src={waQR.qrBase64}
                  alt="QR Code WhatsApp"
                  className="h-56 w-56 rounded-lg border border-[#D4D8E0] bg-white p-2"
                />
                {waQR.pairingCode && (
                  <p className="text-xs font-bold text-[#041F4E]">
                    Code de jumelage : <span className="tracking-widest">{waQR.pairingCode}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Event Config */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveSettingsMut.mutate();
        }}
        className="space-y-5 border border-[#E2E5EC] bg-white p-6"
      >
        <h3 className="font-mono text-xs font-semibold text-[#13294B] uppercase">
          Configuration Événement, Tarif & Lien Wave
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">Titre</label>
            <input
              type="text"
              required
              value={form.eventName}
              onChange={(e) => setForm({ ...form, eventName: e.target.value })}
              className="h-10 w-full border border-[#D4D8E0] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">Sous-titre</label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="h-10 w-full border border-[#D4D8E0] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">Date & heure</label>
            <input
              type="text"
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              className="h-10 w-full border border-[#D4D8E0] px-3 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">Lieu</label>
            <input
              type="text"
              value={form.eventLocation}
              onChange={(e) => setForm({ ...form, eventLocation: e.target.value })}
              className="h-10 w-full border border-[#D4D8E0] px-3 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[10px] font-bold text-[#575A63] uppercase">
              Cotisation L1 (FCFA)
            </label>
            <input
              type="number"
              required
              min={500}
              value={form.l1TicketPrice}
              onChange={(e) => setForm({ ...form, l1TicketPrice: Number(e.target.value) })}
              className="h-11 w-full rounded-xl border border-[#D4D8E0] px-3 text-base font-bold tabular-nums sm:h-10 sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold text-[#575A63] uppercase">
              Cotisation L2 → Master 2 (FCFA)
            </label>
            <input
              type="number"
              required
              min={500}
              value={form.ticketPrice}
              onChange={(e) => setForm({ ...form, ticketPrice: Number(e.target.value) })}
              className="h-11 w-full rounded-xl border border-[#D4D8E0] px-3 text-base font-bold tabular-nums sm:h-10 sm:text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] font-bold text-[#575A63] uppercase">
              Objectif participants
            </label>
            <input
              type="number"
              required
              min={10}
              value={form.targetParticipants}
              onChange={(e) => setForm({ ...form, targetParticipants: Number(e.target.value) })}
              className="h-11 w-full rounded-xl border border-[#D4D8E0] px-3 text-base tabular-nums sm:h-10 sm:text-sm"
            />
          </div>
          <div className="flex items-end">
            <label className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#D4D8E0] px-3 text-xs font-semibold sm:h-10">
              <input
                type="checkbox"
                checked={form.ticketingEnabled}
                onChange={(e) => setForm({ ...form, ticketingEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#041F4E]"
              />
              Billetterie Wave ouverte
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">Nom Marchand Wave</label>
            <input
              type="text"
              value={form.waveMerchantName}
              onChange={(e) => setForm({ ...form, waveMerchantName: e.target.value })}
              className="h-10 w-full border border-[#D4D8E0] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">Téléphone Wave</label>
            <input
              type="text"
              value={form.wavePhone}
              onChange={(e) => setForm({ ...form, wavePhone: e.target.value })}
              className="h-10 w-full border border-[#D4D8E0] px-3 font-mono text-sm"
            />
          </div>
          <div className="sm:col-span-1">
            <label className="mb-1 block font-mono text-[10px] text-[#575A63] uppercase">Lien de paiement Wave</label>
            <input
              type="url"
              value={form.wavePaymentLink}
              onChange={(e) => setForm({ ...form, wavePaymentLink: e.target.value })}
              className="h-10 w-full border border-[#D4D8E0] px-3 font-mono text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saveSettingsMut.isPending}
          className="inline-flex h-10 items-center gap-2 bg-[#13294B] px-5 text-xs font-semibold text-white hover:bg-[#1C3B6B]"
        >
          <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
          {saveSettingsMut.isPending ? 'Enregistrement...' : 'Enregistrer les paramètres'}
        </button>
      </form>

      {/* Staff Accounts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addStaffMut.mutate();
          }}
          className="space-y-3 border border-[#E2E5EC] bg-white p-5 lg:col-span-5"
        >
          <h3 className="font-mono text-xs font-semibold text-[#13294B] uppercase">
            Ajouter un membre du comité
          </h3>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nom complet (ex. Awa Sarr)"
            className="h-10 w-full border border-[#D4D8E0] px-3 text-sm"
          />
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Email de connexion"
            className="h-10 w-full border border-[#D4D8E0] px-3 text-sm"
          />
          <input
            type="tel"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="Téléphone (optionnel)"
            className="h-10 w-full border border-[#D4D8E0] px-3 font-mono text-sm"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as Role)}
            className="h-10 w-full border border-[#D4D8E0] bg-white px-3 text-sm"
          >
            <option value="TREASURER">Trésorier / Guichetier (Wave + Cash + Scanner)</option>
            <option value="SCANNER">Contrôleur Jour J (Scanner uniquement)</option>
            <option value="SUPER_ADMIN">Super Admin (Accès complet)</option>
          </select>
          <input
            type="password"
            required
            minLength={8}
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="Mot de passe initial (min 8 caractères)"
            className="h-10 w-full border border-[#D4D8E0] px-3 text-sm"
          />
          <button
            type="submit"
            disabled={addStaffMut.isPending}
            className="flex h-10 w-full items-center justify-center gap-1.5 bg-[#13294B] text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            Créer l&apos;accès comité
          </button>
        </form>

        <div className="border border-[#E2E5EC] bg-white p-5 lg:col-span-7">
          <h3 className="font-mono text-xs font-semibold text-[#13294B] uppercase">
            Comptes du comité actifs
          </h3>
          <ul className="mt-3 divide-y divide-[#F0F2F5] text-xs">
            {staffData?.staff.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold text-[#111318]">{u.fullName}</p>
                  <p className="font-mono text-[11px] text-[#575A63]">
                    {u.email} · {formatRoleLabel(u.role)}
                  </p>
                </div>
                {u.id !== currentStaffId && (
                  <button
                    type="button"
                    onClick={() => toggleStaffMut.mutate({ id: u.id, active: !u.active })}
                    className={`inline-flex items-center gap-1 border px-2.5 py-1 font-mono text-[11px] ${
                      u.active
                        ? 'border-[#B91C1C]/40 text-[#B91C1C] hover:bg-[#FEF2F2]'
                        : 'border-[#047857]/40 text-[#047857] hover:bg-[#ECFDF5]'
                    }`}
                  >
                    {u.active ? (
                      <>
                        <UserX className="h-3.5 w-3.5" /> Désactiver
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5" /> Réactiver
                      </>
                    )}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
