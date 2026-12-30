'use strict';
const localDevHost = ['localhost', '127.0.0.1'].includes(location.hostname);
const localDevPort = localDevHost && location.port && !['5000', '80', '443'].includes(location.port);
window.NYUMBAHUB_API_BASE = window.NYUMBAHUB_API_BASE || (localDevPort ? 'http://localhost:5000/api' : '/api');
window.nhApi = async function nhApi(path, options) {
  const token = (localStorage.getItem('nyumbahub_token') || sessionStorage.getItem('nyumbahub_token'));
  const headers = Object.assign({ 'Content-Type': 'application/json' }, options && options.headers);
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(window.NYUMBAHUB_API_BASE + path, Object.assign({}, options, { headers }));
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.message || 'Request failed');
  return data;
};
