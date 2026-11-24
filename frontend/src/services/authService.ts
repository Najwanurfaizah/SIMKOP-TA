import api from '../api/axios';
import type { AuthResponse, User } from '../types/auth';

export const authService = {
  getMe: () => api.get<{ user: User }>('/auth/me'),

  login: (identifier: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { identifier, password }),

  register: (payload: Record<string, unknown>) =>
    api.post<AuthResponse>('/auth/register', payload),

  aktivasiAkun: (token: string, password: string) =>
    api.post<{ message?: string }>(`/auth/aktivasi/${token}`, { password }),

  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password', { email }),

  resetPassword: (token: string, password: string) =>
    api.post(`/auth/reset-password/${token}`, { password }),

  changePassword: (currentPassword: string, newPassword: string) =>
    api.put('/auth/change-password', { currentPassword, newPassword }),

  verifyEmail: (token: string) =>
    api.get(`/auth/verify-email/${token}`),
};
