import api from '../api/axios';

export const anggotaService = {
  getAll: (params?: { search?: string; page?: number; limit?: number }) =>
    api.get('/anggota', { params }),

  getById: (id: number | string) => api.get(`/anggota/${id}`),

  createAnggotaLama: (payload: Record<string, unknown>) =>
    api.post('/anggota/lama', payload),

  regenerateAktivasi: (id: number | string) =>
    api.post(`/anggota/${id}/regenerate-aktivasi`),

  nonaktifkan: (id: number | string) =>
    api.put(`/anggota/${id}/nonaktifkan`),

  downloadImportTemplate: (type: string) =>
    api.get(`/anggota/import/template/${type}`, { responseType: 'blob' }),

  validateImport: (formData: FormData) =>
    api.post('/anggota/import/validate', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  confirmImport: (formData: FormData) =>
    api.post('/anggota/import/confirm', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  getProfil: () => api.get('/anggota/profil'),

  updateProfil: (formData: FormData) =>
    api.put('/anggota/profil', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};
