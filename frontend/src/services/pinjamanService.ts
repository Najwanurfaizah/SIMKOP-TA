import api from '../api/axios';

export const pinjamanService = {
  getPinjamanSaya: <T = any>() => api.get<T>('/pinjaman/saya'),

  getDaftar: <T = any>(params?: Record<string, unknown>) =>
    api.get<T>('/pinjaman/daftar', { params }),

  getMenunggu: <T = any>() => api.get<T>('/pinjaman/menunggu'),

  getRiwayatApproval: <T = any>() => api.get<T>('/pinjaman/riwayat-approval'),

  getById: <T = any>(id: number | string) => api.get<T>(`/pinjaman/${id}`),

  ajukan: (payload: Record<string, unknown>) =>
    api.post('/pinjaman/ajukan', payload),

  batalkan: (id: number | string, payload?: { catatan?: string }) =>
    api.put(`/pinjaman/${id}/batal`, payload || {}),

  review: (
    id: number | string,
    payload: { catatan: string; action: 'teruskan' | 'tolak' }
  ) => api.put(`/pinjaman/${id}/review`, payload),

  approve: (
    id: number | string,
    payload: { catatan: string }
  ) => api.put(`/pinjaman/${id}/approve`, payload),

  reject: (
    id: number | string,
    payload: { catatan: string }
  ) => api.put(`/pinjaman/${id}/reject`, payload),

  cairkan: (id: number | string, formData: FormData) =>
    api.put(`/pinjaman/${id}/cairkan`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  getPreviewPencairan: <T = any>(id: number | string) =>
    api.get<T>(`/pinjaman/${id}/preview-pencairan`),

  pelunasanDipercepat: (
    id: number | string,
    payload: {
      payment_type?: 'potongan_gaji' | 'setoran_tunai' | 'transfer_manual';
      tanggal_bayar?: string;
      keterangan?: string;
    }
  ) => api.post(`/pinjaman/${id}/pelunasan-dipercepat`, payload),
};
