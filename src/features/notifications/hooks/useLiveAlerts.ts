import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { API_BASE_URL } from '@/shared/api/client';
import { NotificationSchema } from '@/shared/schemas/admin.schema';
import { useAlertsStore } from '../stores/alerts.store';

export function useLiveAlerts(enabled: boolean, currentStaffId?: string) {
  const queryClient = useQueryClient();
  const pushLive = useAlertsStore((s) => s.pushLive);

  useEffect(() => {
    if (!enabled) return;

    const es = new EventSource(`${API_BASE_URL}/api/v1/admin/events/stream`, {
      withCredentials: true,
    });

    const onNotification = (event: MessageEvent) => {
      try {
        const parsed = NotificationSchema.safeParse(JSON.parse(String(event.data)));
        if (!parsed.success) return;
        const notif = parsed.data;
        pushLive(notif);

        // Alert all OTHER committee members immediately (and keep current user's cache fresh).
        if (!notif.actorId || notif.actorId !== currentStaffId) {
          toast.info(notif.title, {
            description: notif.message,
            duration: 6000,
          });
        }

        void queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-participants'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
        void queryClient.invalidateQueries({ queryKey: ['scanner-stats'] });
      } catch {
        // Ignore malformed SSE payload
      }
    };

    es.addEventListener('notification', onNotification);
    return () => {
      es.removeEventListener('notification', onNotification);
      es.close();
    };
  }, [enabled, currentStaffId, pushLive, queryClient]);
}
