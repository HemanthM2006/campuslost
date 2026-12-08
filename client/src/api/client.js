const SESSION_EXCLUDED_PATHS = new Set([
  '/auth/me',
  '/auth/login',
  '/auth/admin/login',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export async function apiRequest(path, options = {}) {
  const { body, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders || {});

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res;
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'include',
      ...rest,
      headers,
      body:
        body === undefined
          ? undefined
          : isFormData || typeof body === 'string'
          ? body
          : JSON.stringify(body),
    });
  } catch {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('campuslost:network-error'));
    }
    throw new ApiError("Can't reach CampusLost right now. Check your connection and try again.", 0);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('campuslost:network-ok'));
  }

  if (res.status === 204) {
    return null;
  }

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      const cleanPath = String(path || '').split('?')[0];
      if (!SESSION_EXCLUDED_PATHS.has(cleanPath)) {
        window.dispatchEvent(new CustomEvent('campuslost:session-expired'));
      }
    }
    const message = data?.error?.message || `Request failed (${res.status})`;
    const fields = data?.error?.fields || {};
    throw new ApiError(message, res.status, fields);
  }

  return data;
}
