const DEFAULT_TIMEOUT_MS = 30000;

/**
 * Resolve API base URL.
 * Uses VITE_API_BASE_URL when configured, otherwise '/api' (proxied by Vite dev server to 127.0.0.1:8000).
 */
export function getApiBaseUrl() {
  const configured = import.meta.env?.VITE_API_BASE_URL;
  if (configured && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  return '/api';
}

export class ApiError extends Error {
  constructor(message, { status = 0, detail = null, isNetwork = false, isTimeout = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.isNetwork = isNetwork;
    this.isTimeout = isTimeout;
  }
}

async function parseErrorMessage(response) {
  const fallback = `Request failed (${response.status})`;
  try {
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      if (typeof data?.detail === 'string') return data.detail;
      if (Array.isArray(data?.detail)) {
        return data.detail.map((item) => item?.msg || JSON.stringify(item)).join('; ');
      }
      if (typeof data?.message === 'string') return data.message;
    }
    const text = await response.text();
    if (text && text.length < 300) return text;
  } catch {
    // Ignore body parse errors and fall back to status text
  }
  return fallback;
}

function mapFriendlyHttpError(status, serverDetail) {
  if (status === 400) {
    return serverDetail || 'Invalid request. Please check your input or file format.';
  }
  if (status === 404) {
    return serverDetail || 'Requested record was not found.';
  }
  if (status === 422) {
    return serverDetail || 'Some required fields are missing or formatted incorrectly.';
  }
  if (status >= 500) {
    if (!serverDetail || serverDetail === `Request failed (${status})`) {
      return 'Unable to reach the Med backend or the server returned an empty 500 error. Ensure FastAPI is running on port 8000 and .env keys are configured.';
    }
    return serverDetail;
  }
  return serverDetail || `Unexpected error (HTTP ${status}).`;
}

async function request(path, { method = 'GET', body = undefined, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const url = `${getApiBaseUrl()}${path}`;

  try {
    const response = await fetch(url, {
      method,
      headers,
      body,
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await parseErrorMessage(response);
      throw new ApiError(mapFriendlyHttpError(response.status, detail), {
        status: response.status,
        detail,
      });
    }

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return await response.json();
    }
    return await response.text();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new ApiError('The request timed out. Please try again.', { isTimeout: true });
    }
    throw new ApiError(
      'Unable to reach the Med backend server. Make sure FastAPI is running on port 8000.',
      { isNetwork: true }
    );
  } finally {
    clearTimeout(timer);
  }
}

export function checkHealth() {
  return request('/', { method: 'GET', timeoutMs: 8000 });
}

export function sendChatQuery(query, topK = 5) {
  return request('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, top_k: topK }),
  });
}

export function orchestrateIntent(query, sector = 'healthcare') {
  return request('/orchestrate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, sector }),
  });
}

export function ingestKnowledgeFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  return request('/ingest', {
    method: 'POST',
    body: formData,
    timeoutMs: 60000,
  });
}

const OCR_MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};

export function normalizeOcrFile(file) {
  const allowed = new Set(Object.values(OCR_MIME_BY_EXT));
  const currentType = (file.type || '').toLowerCase();
  if (allowed.has(currentType)) return file;

  const lowerName = (file.name || '').toLowerCase();
  const ext = Object.keys(OCR_MIME_BY_EXT).find((k) => lowerName.endsWith(k));
  if (!ext) return null;

  return new File([file], file.name, { type: OCR_MIME_BY_EXT[ext] });
}

export function extractPrescriptionOcr(file) {
  const normalized = normalizeOcrFile(file);
  if (!normalized) {
    return Promise.reject(
      new ApiError('Unsupported file type. Upload PNG, JPG, JPEG, WEBP, or PDF.', { status: 400 })
    );
  }
  const formData = new FormData();
  formData.append('file', normalized);
  return request('/ocr', {
    method: 'POST',
    body: formData,
    timeoutMs: 60000,
  });
}

export function validatePrescription({ medicines, patient_age = null, allergies = null, conditions = null }) {
  return request('/validate-prescription', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ medicines, patient_age, allergies, conditions }),
  });
}

export function searchPharmacies({ medicines, pincode = null, max_distance_km = 10.0 }) {
  return request('/pharmacies/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ medicines, pincode, max_distance_km }),
  });
}

export function createOrder({
  pharmacy_id,
  pharmacy_name,
  medicines,
  patient_name,
  delivery_address,
  human_approved = false,
}) {
  return request('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pharmacy_id,
      pharmacy_name,
      medicines,
      patient_name,
      delivery_address,
      human_approved,
    }),
  });
}

export function getOrderStatus(orderId) {
  return request(`/orders/${encodeURIComponent(orderId)}`, {
    method: 'GET',
  });
}
