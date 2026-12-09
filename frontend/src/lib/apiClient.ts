import axios, { AxiosError } from 'axios';
import { supabase } from './supabase';

const configuredApiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
if (import.meta.env.PROD && !configuredApiBaseUrl) {
  console.error('VITE_API_BASE_URL is not configured for production. Falling back to relative /api/v1.');
}
const API_BASE_URL = configuredApiBaseUrl || (import.meta.env.PROD ? '' : 'http://localhost:8000');

export const apiClient = axios.create({
  baseURL: API_BASE_URL ? `${API_BASE_URL}/api/v1` : '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 45000, // 45 seconds timeout for AI generation tasks
});

// Attach current Supabase access token to every outgoing request
apiClient.interceptors.request.use(async (config) => {
  try {
    // If the caller already provided an Authorization header, respect it
    if (config.headers.Authorization) {
      return config;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`;
    }
  } catch (err) {
    console.warn('Failed to retrieve active session token for API call', err);
  }
  return config;
});

// Centralized response error interceptor
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: { code?: string; message?: string } }>) => {
    const customMessage = error.response?.data?.error?.message;
    if (customMessage) {
      return Promise.reject(new Error(customMessage));
    }
    if (error.code === 'ECONNABORTED') {
      return Promise.reject(new Error('Request timed out. Please try again.'));
    }
    if (!error.response) {
      return Promise.reject(new Error('Backend server is unreachable. Please ensure the backend is running.'));
    }
    return Promise.reject(new Error(error.message || 'An unexpected error occurred.'));
  }
);
