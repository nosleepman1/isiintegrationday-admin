import { z } from 'zod';

export const RoleSchema = z.enum(['SUPER_ADMIN', 'TREASURER', 'SCANNER']);

export const StaffUserSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  phone: z.string().optional(),
  role: RoleSchema,
  active: z.boolean(),
  createdAt: z.string(),
});

export const ClassOptionSchema = z.object({
  code: z.string(),
  label: z.string(),
  level: z.string(),
});

export const EventSettingsSchema = z.object({
  eventName: z.string(),
  subtitle: z.string(),
  eventDate: z.string(),
  eventLocation: z.string(),
  l1TicketPrice: z.number(),
  ticketPrice: z.number(),
  targetParticipants: z.number(),
  ticketingEnabled: z.boolean(),
  wavePaymentLink: z.string(),
  waveMerchantName: z.string(),
  wavePhone: z.string(),
  classes: z.array(ClassOptionSchema),
  updatedAt: z.string(),
});

export const NotificationSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  message: z.string(),
  actorId: z.string().optional(),
  actorName: z.string().optional(),
  createdAt: z.string(),
});

export const PaymentSchema = z.object({
  id: z.string(),
  participantId: z.string(),
  participantName: z.string().optional(),
  participantPhone: z.string().optional(),
  participantClass: z.string().optional(),
  participantPhotoUrl: z.string().optional(),
  method: z.enum(['WAVE', 'CASH']),
  amount: z.number(),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  waveTransactionId: z.string().optional(),
  wavePayerPhone: z.string().optional(),
  proofUrl: z.string().optional(),
  note: z.string().optional(),
  rejectionReason: z.string().optional(),
  recordedByName: z.string().optional(),
  reviewedByName: z.string().optional(),
  reviewedAt: z.string().nullable().optional(),
  createdAt: z.string(),
});

export const TicketSchema = z.object({
  id: z.string(),
  ticketCode: z.string(),
  qrPayload: z.string(),
  participantId: z.string(),
  paymentId: z.string(),
  paymentMethod: z.enum(['WAVE', 'CASH']),
  amount: z.number(),
  status: z.enum(['VALID', 'USED', 'REVOKED']),
  participantName: z.string(),
  participantPhone: z.string(),
  participantClass: z.string(),
  participantLevel: z.string(),
  participantPhotoUrl: z.string().optional(),
  issuedByName: z.string().optional(),
  issuedAt: z.string(),
  checkedInAt: z.string().nullable().optional(),
  checkedInByName: z.string().optional(),
});

export const DashboardStatsSchema = z.object({
  totalParticipants: z.number(),
  posterGenerated: z.number(),
  totalPosterRenders: z.number(),
  wantsTicketCount: z.number(),
  pendingWaveCount: z.number(),
  confirmedTickets: z.number(),
  waveTickets: z.number(),
  cashTickets: z.number(),
  checkedInTickets: z.number(),
  totalRevenueFcfa: z.number(),
  waveRevenueFcfa: z.number(),
  cashRevenueFcfa: z.number(),
  targetParticipants: z.number(),
  byLevel: z.array(
    z.object({
      level: z.string(),
      interested: z.number(),
      confirmed: z.number(),
    }),
  ),
  byClass: z.array(
    z.object({
      classCode: z.string(),
      classLabel: z.string(),
      level: z.string(),
      interested: z.number(),
      confirmed: z.number(),
    }),
  ),
  byCollector: z.array(
    z.object({
      staffId: z.string(),
      staffName: z.string(),
      cashTickets: z.number(),
      cashAmount: z.number(),
      waveValidated: z.number(),
    }),
  ),
});

export const ParticipantOverviewSchema = z.object({
  id: z.string(),
  registrationCode: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  phone: z.string(),
  classCode: z.string(),
  classLabel: z.string(),
  level: z.string(),
  photoUrl: z.string().optional(),
  posterGenerated: z.boolean(),
  posterCount: z.number(),
  wantsTicket: z.boolean(),
  paymentStatus: z.string(),
  paymentMethod: z.string().optional(),
  amountPaid: z.number(),
  ticketCode: z.string().optional(),
  ticketStatus: z.string().optional(),
  checkedInAt: z.string().nullable().optional(),
  createdAt: z.string(),
});

export type Role = z.infer<typeof RoleSchema>;
export type StaffUser = z.infer<typeof StaffUserSchema>;
export type EventSettings = z.infer<typeof EventSettingsSchema>;
export type NotificationItem = z.infer<typeof NotificationSchema>;
export type Payment = z.infer<typeof PaymentSchema>;
export type Ticket = z.infer<typeof TicketSchema>;
export type DashboardStats = z.infer<typeof DashboardStatsSchema>;
export type ParticipantOverview = z.infer<typeof ParticipantOverviewSchema>;

export function getPriceForLevel(event: EventSettings, level?: string): number {
  if (level?.trim().toUpperCase() === 'L1' && event.l1TicketPrice > 0) {
    return event.l1TicketPrice;
  }
  return event.ticketPrice;
}
