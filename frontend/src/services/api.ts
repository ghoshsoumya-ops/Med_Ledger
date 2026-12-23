function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    // When accessed from another device on the local Wi-Fi network, route API calls through
    // Vite's same-origin /api/v1 proxy instead of pointing the other device to its own localhost.
    if (!isLocalHost && (!configured || configured.includes('localhost') || configured.includes('127.0.0.1'))) {
      return '/api/v1';
    }
  }
  if (!configured) return '/api/v1';
  if (/^https?:\/\/[^/]+$/i.test(configured)) {
    return `${configured}/api/v1`;
  }
  return configured;
}

const API_BASE = resolveApiBase();

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem('medledger-token');
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit & { isFormData?: boolean } = {}
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (!options.isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      detail = errBody.detail || errBody.message || detail;
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export function getDocumentFileUrl(documentId: string): string {
  return `${API_BASE}/documents/${documentId}/file`;
}

export function getNexaTtsUrl(): string {
  return `${API_BASE}/nexa/tts`;
}

export function getSmartSharePdfUrl(): string {
  return `${API_BASE}/smart-share/export-pdf`;
}
