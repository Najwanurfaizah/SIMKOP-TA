import api from '../api/axios';

export const adminService = {
  getAnggota: (params?: { search?: string; status?: string }) =>
    api.get('/admin/anggota', { params }),

  getBendahara: () => api.get('/admin/bendahara'),

  getKetua: () => api.get('/admin/ketua'),

  regenerateAktivasi: (anggotaId: number | string) =>
    api.post(`/admin/anggota/${anggotaId}/regenerate-aktivasi`),

  toggleAnggotaStatus: (anggotaId: number | string, is_active: boolean) =>
    api.put(`/admin/anggota/${anggotaId}/toggle-status`, { is_active }),

  toggleOfficialStatus: (
    roleType: 'bendahara' | 'ketua',
    userId: number | string,
    is_active: boolean
  ) => api.put(`/admin/${roleType}/${userId}/toggle-status`, { is_active }),

  resetPassword: (
    type: 'anggota' | 'bendahara' | 'ketua',
    id: number | string,
    password: string
  ) => api.put(`/admin/${type}/${id}/reset-password`, { password }),

  createOfficial: (
    roleType: 'bendahara' | 'ketua',
    payload: {
      nama_lengkap: string;
      email: string;
      password: string;
      no_telepon?: string;
    }
  ) => api.post(`/admin/${roleType}`, payload),

  getActivityLogs: (params?: {
    page?: number;
    limit?: number;
    activity_type?: string;
    search?: string;
    date_from?: string;
    date_to?: string;
  }) => api.get('/admin/activity-logs', { params }),
};
