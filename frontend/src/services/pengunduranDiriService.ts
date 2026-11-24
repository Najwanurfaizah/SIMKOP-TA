import api from '../api/axios';

export const pengunduranDiriService = {
  getStatus: () => api.get('/pengunduran-diri/status'),

  ajukan: (payload: Record<string, unknown>) =>
    api.post('/pengunduran-diri/ajukan', payload),

  getDaftar: (params?: Record<string, unknown>) =>
    api.get('/pengunduran-diri/daftar', { params }),

  getById: (id: number | string) => api.get(`/pengunduran-diri/${id}`),

  approve: (id: number | string, catatan: string) =>
    api.put(`/pengunduran-diri/${id}/approve`, { catatan }),

  reject: (id: number | string, catatan: string) =>
    api.put(`/pengunduran-diri/${id}/reject`, { catatan }),

  uploadTransfer: (id: number | string, formData: FormData) =>
    api.put(`/pengunduran-diri/${id}/transfer`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};
