import { z } from 'zod';
import { apiRequest } from '@/shared/api/client';
import {
  DashboardStatsSchema,
  EventSettingsSchema,
  NotificationSchema,
  ParticipantOverviewSchema,
  PaymentSchema,
  StaffUserSchema,
  TicketSchema,
  type EventSettings,
  type Role,
} from '@/shared/schemas/admin.schema';

export function loginAdmin(email: string, password: string) {
  return apiRequest('/api/v1/admin/auth/login', z.object({ user: StaffUserSchema }), {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function logoutAdmin() {
  return apiRequest('/api/v1/admin/auth/logout', z.object({ loggedOut: z.boolean() }), {
    method: 'POST',
  });
}

export function fetchCurrentStaff() {
  return apiRequest('/api/v1/admin/auth/me', z.object({ user: StaffUserSchema }));
}

export function fetchPublicEvent() {
  return apiRequest(
    '/api/v1/public/event',
    z.object({
      event: EventSettingsSchema,
      interestedCount: z.number(),
      confirmedCount: z.number(),
    }),
  );
}

export function fetchDashboardStats() {
  return apiRequest('/api/v1/admin/stats', DashboardStatsSchema);
}

export function fetchNotifications() {
  return apiRequest('/api/v1/admin/notifications', z.object({ notifications: z.array(NotificationSchema) }));
}

export function fetchPayments(params: { method?: string; status?: string; search?: string }) {
  const qs = new URLSearchParams();
  if (params.method) qs.set('method', params.method);
  if (params.status) qs.set('status', params.status);
  if (params.search) qs.set('search', params.search);
  return apiRequest(`/api/v1/admin/payments?${qs.toString()}`, z.object({ payments: z.array(PaymentSchema) }));
}

export function approveWavePayment(id: string, waveTransactionId?: string) {
  return apiRequest(
    `/api/v1/admin/payments/${id}/approve`,
    z.object({ payment: PaymentSchema, ticket: TicketSchema }),
    {
      method: 'POST',
      body: JSON.stringify({ waveTransactionId: waveTransactionId?.trim() ?? '' }),
    },
  );
}

export function rejectWavePayment(id: string, reason: string) {
  return apiRequest(
    `/api/v1/admin/payments/${id}/reject`,
    z.object({ payment: PaymentSchema }),
    { method: 'POST', body: JSON.stringify({ reason }) },
  );
}

export function recordCashSale(body: FormData | Record<string, unknown>) {
  const isFormData = body instanceof FormData;
  return apiRequest(
    '/api/v1/admin/cash/sell',
    z.object({ payment: PaymentSchema, ticket: TicketSchema }),
    {
      method: 'POST',
      body: isFormData ? body : JSON.stringify(body),
    },
  );
}

export function fetchParticipants(params: { search?: string; level?: string; status?: string }) {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.level) qs.set('level', params.level);
  if (params.status) qs.set('status', params.status);
  return apiRequest(
    `/api/v1/admin/participants?${qs.toString()}`,
    z.object({ participants: z.array(ParticipantOverviewSchema) }),
  );
}

export function fetchParticipantTicket(participantId: string) {
  return apiRequest(`/api/v1/admin/participants/${participantId}/ticket`, z.object({ ticket: TicketSchema }));
}

export function scanTicket(body: { qrPayload?: string; ticketCode?: string }) {
  return apiRequest(
    '/api/v1/admin/scanner/scan',
    z.object({
      verdict: z.enum(['ALLOW', 'ALREADY_USED', 'INVALID']),
      message: z.string(),
      ticket: TicketSchema.nullable().optional(),
    }),
    { method: 'POST', body: JSON.stringify(body) },
  );
}

export function searchScannerTickets(q: string) {
  return apiRequest(
    `/api/v1/admin/scanner/search?q=${encodeURIComponent(q)}`,
    z.object({ tickets: z.array(TicketSchema) }),
  );
}

export function fetchScannerStats() {
  return apiRequest(
    '/api/v1/admin/scanner/stats',
    z.object({
      confirmedTickets: z.number(),
      checkedInTickets: z.number(),
      recentCheckIns: z.array(TicketSchema),
    }),
  );
}

export function updateEventSettings(settings: EventSettings) {
  return apiRequest('/api/v1/admin/settings', z.object({ event: EventSettingsSchema }), {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export function fetchStaffList() {
  return apiRequest('/api/v1/admin/staff', z.object({ staff: z.array(StaffUserSchema) }));
}

export function createStaffMember(payload: {
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  password: string;
}) {
  return apiRequest('/api/v1/admin/staff', z.object({ user: StaffUserSchema }), {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function toggleStaffActive(id: string, active: boolean) {
  return apiRequest(`/api/v1/admin/staff/${id}/active`, z.object({ updated: z.boolean() }), {
    method: 'PATCH',
    body: JSON.stringify({ active }),
  });
}

export function fetchWhatsAppStatus() {
  return apiRequest(
    '/api/v1/admin/whatsapp/status',
    z.object({
      configured: z.boolean(),
      instance: z.string(),
      state: z.string(),
      connected: z.boolean(),
    }),
  );
}

export function connectWhatsAppQR() {
  return apiRequest(
    '/api/v1/admin/whatsapp/connect',
    z.object({
      instance: z.string(),
      state: z.string(),
      connected: z.boolean(),
      qrBase64: z.string().optional(),
      pairingCode: z.string().optional(),
    }),
    { method: 'POST' },
  );
}
