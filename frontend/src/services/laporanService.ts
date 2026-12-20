import api from '../api/axios';

export interface LaporanQueryParams {
  tahun?: string | number;
  status?: string;
  status_kepegawaian?: string;
  jenis?: string;
}

export const laporanService = {
  getLaporan: (tab: string, params?: LaporanQueryParams) =>
    api.get(`/laporan/${tab}`, { params }),
};
