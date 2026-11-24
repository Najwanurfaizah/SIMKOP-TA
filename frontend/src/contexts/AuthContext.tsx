import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authService } from '../services';
import type { User, AuthResponse, AuthContextType } from '../types';

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (token && savedUser) {
      try {
        setUser(JSON.parse(savedUser) as User);
      } catch {
        setUser(null);
      }

      authService.getMe()
        .then(res => {
          const userData = res.data.user;
          setUser(userData);
          localStorage.setItem('user', JSON.stringify(userData));
        })
        .catch(() => {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (identifier: string, password: string): Promise<User> => {
    const res = await authService.login(identifier, password);
    const { token, user: userData } = res.data;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  const register = async (email: string, password: string, additionalData?: Record<string, unknown>): Promise<AuthResponse> => {
    const res = await authService.register({ email, password, ...additionalData });
    const { token, user: userData } = res.data;
    if (token && userData) {
      const enrichedUserData = { ...userData, role: 'anggota', is_active: false };
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(enrichedUserData));
      setUser(enrichedUserData);
    }
    if (res.data.tracking_token) {
      localStorage.setItem('tracking_token', res.data.tracking_token);
    }
    return res.data;
  };

  const logout = (): void => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('tracking_token');
    setUser(null);
  };

  const refreshUser = async (): Promise<void> => {
    try {
      const res = await authService.getMe();
      const userData = res.data.user;
      setUser(userData);
      localStorage.setItem('user', JSON.stringify(userData));
    } catch (err) {
      console.error('Refresh user error:', err);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};
