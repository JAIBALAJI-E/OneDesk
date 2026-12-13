import api from './client';

/** Thin wrappers around the REST API. Each returns the response's `data` payload. */
const data = (r) => r.data.data;

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then(data),
  login: (payload) => api.post('/auth/login', payload).then(data),
  me: () => api.get('/auth/me').then((r) => r.data.data.user),
};

export const dashboardApi = {
  get: () => api.get('/dashboard').then(data),
};

export const portfolioApi = {
  get: () => api.get('/portfolio').then(data),
  updateProfile: (payload) => api.put('/portfolio/profile', payload).then(data),
  createItem: (payload) => api.post('/portfolio/items', payload).then(data),
  updateItem: (id, payload) => api.patch(`/portfolio/items/${id}`, payload).then(data),
  removeItem: (id) => api.delete(`/portfolio/items/${id}`).then(data),
};

export const groupsApi = {
  list: () => api.get('/groups').then(data),
  get: (id) => api.get(`/groups/${id}`).then(data),
  create: (payload) => api.post('/groups', payload).then(data),
  update: (id, payload) => api.patch(`/groups/${id}`, payload).then(data),
  remove: (id) => api.delete(`/groups/${id}`).then(data),
  removeMember: (id, memberId) => api.delete(`/groups/${id}/members/${memberId}`).then(data),
  addExpense: (id, payload) => api.post(`/groups/${id}/expenses`, payload).then(data),
  updateExpense: (id, expenseId, payload) => api.patch(`/groups/${id}/expenses/${expenseId}`, payload).then(data),
  removeExpense: (id, expenseId) => api.delete(`/groups/${id}/expenses/${expenseId}`).then(data),
  settle: (id, payload) => api.post(`/groups/${id}/settlements`, payload).then(data),
};

export const studyApi = {
  overview: () => api.get('/study/overview').then(data),
  subjects: () => api.get('/study/subjects').then(data),
  createSubject: (payload) => api.post('/study/subjects', payload).then(data),
  updateSubject: (id, payload) => api.patch(`/study/subjects/${id}`, payload).then(data),
  removeSubject: (id) => api.delete(`/study/subjects/${id}`).then(data),
  tasks: (params) => api.get('/study/tasks', { params }).then(data),
  createTask: (payload) => api.post('/study/tasks', payload).then(data),
  updateTask: (id, payload) => api.patch(`/study/tasks/${id}`, payload).then(data),
  removeTask: (id) => api.delete(`/study/tasks/${id}`).then(data),
};

export const snippetsApi = {
  list: (params) => api.get('/snippets', { params }).then((r) => ({ items: r.data.data, pagination: r.data.pagination })),
  tags: () => api.get('/snippets/tags').then(data),
  create: (payload) => api.post('/snippets', payload).then(data),
  update: (id, payload) => api.patch(`/snippets/${id}`, payload).then(data),
  remove: (id) => api.delete(`/snippets/${id}`).then(data),
};
