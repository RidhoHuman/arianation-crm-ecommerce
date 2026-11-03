import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach token
api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (e) {
    // ignore
  }
  return config;
});

// Response interceptor for basic error handling & automatic retry on network/timeout errors for GET requests
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const config = err.config;
    const response = err.response;

    // Auto-retry once for GET requests that fail due to temporary network/timeout glitch
    if (
      config &&
      config.method === 'get' &&
      !config._retryCount &&
      (!response || err.code === 'ECONNABORTED' || err.code === 'ERR_NETWORK' || response.status >= 502)
    ) {
      config._retryCount = 1;
      await new Promise((resolve) => setTimeout(resolve, 600));
      return api(config);
    }

    if (response && response.status === 401) {
      // token invalid or expired - clear it
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    }
    return Promise.reject(err);
  }
);

export default api;
