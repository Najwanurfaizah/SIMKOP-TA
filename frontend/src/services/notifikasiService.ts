import api from '../api/axios';

export interface Notifikasi {
  id: number;
  judul: string;
  pesan: string;
  is_read: boolean;
  link?: string | null;
  created_at: string;
}

export const notifikasiService = {
  getAll: () =>
    api.get<{ notifikasi: Notifikasi[]; unreadCount: number }>('/notifikasi'),

  markAsRead: (id: number | string) =>
    api.put(`/notifikasi/${id}/read`),

  markAllAsRead: () =>
    api.put('/notifikasi/read-all'),
};
