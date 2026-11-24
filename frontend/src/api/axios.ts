import axios, { type AxiosRequestConfig, type InternalAxiosRequestConfig, type AxiosError } from 'axios';

const API_URL = 'http://localhost:5000/api';
export const UPLOAD_BASE_URL = `${API_URL.replace('/api', '')}/uploads`;

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' }
});

// Add token to requests
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('token');
  if (token) {
    // Ensure headers object exists and can accept string values
    if (!config.headers) {
      // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
      config.headers = {} as InternalAxiosRequestConfig['headers'];
    }

    // AxiosRequestConfig.headers can be a number of shapes; assign Authorization in a type-safe way
    // Use (config.headers as Record<string, string>) to set header key
    (config.headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
