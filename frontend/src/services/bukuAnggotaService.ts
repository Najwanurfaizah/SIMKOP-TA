import api from '../api/axios';
import type { BukuAnggotaResponse } from '../types/bukuAnggota';

export const bukuAnggotaService = {
  getBukuAnggota: (id?: string | number) => {
    const endpoint = id ? `/buku-anggota/${id}` : '/buku-anggota';
    return api.get<BukuAnggotaResponse>(endpoint);
  },
};
