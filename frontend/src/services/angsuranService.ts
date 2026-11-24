import api from '../api/axios';

export const angsuranService = {
  getAngsuranSaya: () => api.get('/angsuran'),

  getMonitoring: (params?: Record<string, unknown>) =>
    api.get('/angsuran/monitoring', { params }),

  catatBayar: (
    recordId: number | string,
    payload: Record<string, unknown>
  ) => api.post(`/angsuran/${recordId}/catat-bayar`, payload),

  bulkUpdate: (payload: Record<string, unknown>) =>
    api.post('/angsuran/bulk-update', payload),
};
