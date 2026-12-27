import { create } from 'zustand';
import type { NotificationItem } from '@/shared/schemas/admin.schema';

interface AlertsState {
  unreadCount: number;
  liveItems: NotificationItem[];
  pushLive: (item: NotificationItem) => void;
  markAllRead: () => void;
}

export const useAlertsStore = create<AlertsState>((set) => ({
  unreadCount: 0,
  liveItems: [],
  pushLive: (item) =>
    set((state) => ({
      unreadCount: state.unreadCount + 1,
      liveItems: [item, ...state.liveItems.filter((x) => x.id !== item.id)].slice(0, 50),
    })),
  markAllRead: () => set({ unreadCount: 0 }),
}));
