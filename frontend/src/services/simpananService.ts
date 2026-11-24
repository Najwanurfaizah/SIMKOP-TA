import api from '../api/axios';

export const simpananService = {
  getSimpananSaya: () => api.get('/simpanan'),

  getMonitoring: (params?: Record<string, unknown>) =>
    api.get('/simpanan/monitoring', { params }),

  bulkUpdate: (payload: Record<string, unknown>) =>
    api.post('/simpanan/bulk-update', payload),
};
