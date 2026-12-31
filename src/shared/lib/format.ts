export function formatFCFA(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} FCFA`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatRoleLabel(role: string): string {
  switch (role) {
    case 'SUPER_ADMIN':
      return 'Super Admin';
    case 'TREASURER':
      return 'Trésorier / Guichet';
    case 'SCANNER':
      return 'Contrôleur Scanner';
    default:
      return role;
  }
}

export function buildWhatsAppTicketLink(
  phone: string,
  studentName: string,
  ticketCode: string,
  studentPortalUrl: string,
): string {
  const digits = phone.replace(/\D/g, '');
  const base = studentPortalUrl.replace(/\/$/, '');
  const directUrl = `${base}/mon-billet?phone=${encodeURIComponent(phone)}&code=${encodeURIComponent(ticketCode)}`;
  const msg = `Bonjour ${studentName}, votre paiement pour la Journée d'Intégration ISI Keur Massar 2026 est confirmé ! Code billet : ${ticketCode}. Ouvrez votre E-Billet QR ici : ${directUrl}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}
