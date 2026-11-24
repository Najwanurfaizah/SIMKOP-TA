import api from '../api/axios';

export const pengaturanService = {
  getPengaturan: () => api.get('/pengaturan'),

  updatePengaturan: (settings: Array<{ kunci: string; nilai: string }>) =>
    api.put('/pengaturan', { settings }),
};
