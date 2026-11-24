import api from '../api/axios';

export const pembayaranService = {
  syncPayment: (order_id: string) =>
    api.post('/pembayaran/sync', { order_id }),
};
