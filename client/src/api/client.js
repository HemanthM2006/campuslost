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

  const res = await fetch(`/api${path}`, {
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
    const message = data?.error?.message || `Request failed (${res.status})`;
    const fields = data?.error?.fields || {};
    throw new ApiError(message, res.status, fields);
  }

  return data;
}
