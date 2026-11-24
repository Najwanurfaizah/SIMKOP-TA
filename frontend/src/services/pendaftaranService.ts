import api from '../api/axios';

export const pendaftaranService = {
  getStatus: () => api.get('/pendaftaran/status'),

  getTrack: (token: string) => api.get(`/pendaftaran/track/${token}`),

  requestTracking: (identifier: string) =>
    api.post('/pendaftaran/request-tracking', { identifier }),

  submitForm: (payload: Record<string, unknown>) =>
    api.post('/pendaftaran/form', payload),

  uploadDokumen: (formData: FormData, token?: string) =>
    api.post('/pendaftaran/dokumen', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }),

  bayarPokok: () => api.post('/pendaftaran/bayar-pokok'),

  bayarPokokByTrack: (token: string) =>
    api.post(`/pendaftaran/track/${token}/bayar-pokok`),

  syncTrackPayment: (token: string, order_id: string) =>
    api.post(`/pendaftaran/track/${token}/sync`, { order_id }),

  getCalonAnggota: (params?: Record<string, unknown>) =>
    api.get('/pendaftaran/calon-anggota', { params }),

  getCalonAnggotaDetail: (pendaftaranId: number | string) =>
    api.get(`/pendaftaran/calon-anggota/${pendaftaranId}`),

  approve: (id: number | string) => api.put(`/pendaftaran/${id}/approve`),

  perbaikan: (id: number | string, catatan: string) =>
    api.put(`/pendaftaran/${id}/perbaikan`, { catatan }),
};
