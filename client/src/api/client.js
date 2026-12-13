import axios from 'axios';

export const TOKEN_KEY = 'onedesk_token';
export const UNAUTHORIZED_EVENT = 'onedesk:unauthorized';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A 401 on an authenticated request means the session is no longer valid:
// tell the AuthContext so it can log the user out everywhere at once.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const hadToken = Boolean(error.config?.headers?.Authorization);
    if (error.response?.status === 401 && hadToken) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return Promise.reject(error);
  }
);

/**
 * Normalises any axios error into { message, fieldErrors } for the UI.
 * fieldErrors is a { field: message } map built from the API's errors array.
 */
export function parseApiError(error) {
  if (!error.response) {
    return {
      message: error.code === 'ECONNABORTED'
        ? 'The server took too long to respond. Please try again.'
        : 'Cannot reach the server. Check that the API is running.',
      fieldErrors: {},
    };
  }
  const { message, errors } = error.response.data || {};
  const fieldErrors = {};
  (errors || []).forEach(({ field, message: msg }) => {
    if (field && !fieldErrors[field]) fieldErrors[field] = msg;
  });
  return { message: message || 'Something went wrong', fieldErrors };
}

export default api;
