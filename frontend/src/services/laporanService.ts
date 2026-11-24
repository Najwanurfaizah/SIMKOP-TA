import api from '../api/axios';

export const laporanService = {
  getLaporan: (tab: string) => api.get(`/laporan/${tab}`),
};
