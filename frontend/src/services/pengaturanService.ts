import api from '../api/axios';

export interface PengumumanItem {
  id: string;
  judul: string;
  tanggal: string;
  ringkasan: string;
  kategori: 'RAT' | 'SHU' | 'Info';
}

export const pengaturanService = {
  getPengaturan: () => api.get('/pengaturan'),

  updatePengaturan: (settings: Array<{ kunci: string; nilai: string }>) =>
    api.put('/pengaturan', { settings }),

  getPengumuman: () => api.get('/pengaturan/pengumuman'),

  updatePengumuman: (pengumuman: PengumumanItem[]) =>
    api.put('/pengaturan/pengumuman', { pengumuman }),
};
