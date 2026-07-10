import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

const client = axios.create({ baseURL });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('wms_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('wms_token');
      localStorage.removeItem('wms_user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

// Small helper so callers can do: const { data } = await api.get(...)
// and always get { success, data, pagination? } shaped like the backend.
const api = {
  get: (url, params) => client.get(url, { params }).then((r) => r.data),
  post: (url, body) => client.post(url, body).then((r) => r.data),
  put: (url, body) => client.put(url, body).then((r) => r.data),
  del: (url) => client.delete(url).then((r) => r.data),
};

export default api;
export function errorMessage(err) {
  return err?.response?.data?.message || err.message || 'Something went wrong';
}
