const BASE = import.meta.env.VITE_API_URL || '/api';

export const getToken = () => localStorage.getItem('token');
export const setToken = (t) => (t ? localStorage.setItem('token', t) : localStorage.removeItem('token'));

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  listDocuments: () => request('/documents'),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),
  uploadFiles: (files) => {
    const form = new FormData();
    for (const f of files) {
      form.append('files', f);
      // webkitRelativePath keeps the folder structure when a whole folder is picked
      form.append('paths', f.webkitRelativePath || f.name);
    }
    return request('/documents/upload', { method: 'POST', form });
  },
  ask: (question) => request('/chat/ask', { method: 'POST', body: { question } }),
  history: () => request('/chat/history'),
  clearHistory: () => request('/chat/history', { method: 'DELETE' }),
};
