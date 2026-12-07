export const apiOrigin = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/+$/, '');
export const apiUrl = (path) => apiOrigin + '/api' + path;

let token = localStorage.getItem('token');
export const setToken = (t) => { token = t; t ? localStorage.setItem('token', t) : localStorage.removeItem('token'); };

async function req(method, path, body, isForm) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  const r = await fetch(apiUrl(path), { method, headers, body: isForm ? body : body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && !path.startsWith('/auth/login')) { setToken(null); location.href = '/login'; }
  const isJson = (r.headers.get('content-type') || '').includes('json');
  const data = isJson ? await r.json() : await r.blob();
  if (!r.ok) throw Object.assign(new Error(data.message || 'Terjadi kesalahan'), { status: r.status, data });
  return data;
}

export const api = {
  get: (p) => req('GET', p),
  post: (p, b) => req('POST', p, b ?? {}),
  put: (p, b) => req('PUT', p, b ?? {}),
  del: (p) => req('DELETE', p),
  upload: (p, fd) => req('POST', p, fd, true),
  async download(path, filename) {
    const blob = await req('GET', path);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  },
};

export const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v); });
  const s = p.toString();
  return s ? '?' + s : '';
};
