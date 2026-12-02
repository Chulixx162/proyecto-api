const API_BASE = 'http://localhost:8080/api';

class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

let responseObserver = null;

async function apiRequest(endpoint, options = {}) {
  const cleanEndpoint = endpoint.replace(/^\/+/, '');
  const url = `${API_BASE}/${cleanEndpoint}`;
  const method = (options.method || 'GET').toUpperCase();
  const config = {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  };

  const response = await fetch(url, config);
  const data = await response.json().catch(() => ({}));

  if (typeof responseObserver === 'function') {
    responseObserver({
      method,
      endpoint: `/${cleanEndpoint}`,
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
    });
  }

  if (!response.ok) {
    throw new ApiError(
      data.error || `Error HTTP ${response.status}`,
      response.status,
      Array.isArray(data.details) ? data.details : []
    );
  }

  return data;
}

const Api = {
  onResponse: (fn) => {
    responseObserver = fn;
  },
  health: () => apiRequest('health'),
  list: (resource) => apiRequest(resource),
  get: (resource, id) => apiRequest(`${resource}/${id}`),
  create: (resource, payload) =>
    apiRequest(resource, { method: 'POST', body: JSON.stringify(payload) }),
  update: (resource, id, payload) =>
    apiRequest(`${resource}/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  patch: (resource, id, payload) =>
    apiRequest(`${resource}/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  remove: (resource, id) =>
    apiRequest(`${resource}/${id}`, { method: 'DELETE' }),
};
