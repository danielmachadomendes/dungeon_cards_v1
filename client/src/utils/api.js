const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/$/, '');
const ADMIN_TOKEN_KEY = 'adminToken';

export async function apiRequest(path, { body, headers: requestHeaders, ...options } = {}) {
  const headers = new Headers(requestHeaders);
  const hasBody = body !== undefined;

  if (hasBody && !(body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (path.startsWith('/api/admin')) {
    const token = window.localStorage.getItem(ADMIN_TOKEN_KEY);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    ...(hasBody
      ? { body: body instanceof FormData || typeof body === 'string' ? body : JSON.stringify(body) }
      : {}),
  });

  const responseText = await response.text();
  let payload = null;
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new Error('The API returned an invalid response');
    }
  }

  if (response.status === 401) {
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    if (window.location.pathname !== '/admin/login') {
      window.location.assign('/admin/login');
    }
  }

  if (!response.ok) {
    throw new Error(payload?.error || `Request failed with status ${response.status}`);
  }

  return payload;
}

export function getAdminToken() {
  return window.localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token) {
  window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken() {
  window.localStorage.removeItem(ADMIN_TOKEN_KEY);
}
