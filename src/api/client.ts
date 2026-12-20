import axios from 'axios';
import { getApiAuthToken } from '../features/auth/authSession';

const baseURL = import.meta.env.VITE_API_BASE_URL?.trim() || '/api';

/** Shared HTTP client for API-backed features. Backend URL is configured through VITE_API_BASE_URL. */
export const apiClient = axios.create({
  baseURL: baseURL.replace(/\/+$/, ''),
  headers: { Accept: 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = getApiAuthToken();
  if (token) {
    config.headers.Authorization = 'Bearer ' + token;
  }
  return config;
});
