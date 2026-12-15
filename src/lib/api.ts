let memoryAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export async function apiRequest<T = any>(
  path: string,
  options: {
    method?: string;
    body?: any;
    isFormData?: boolean;
    tokenOverride?: string;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  const token = options.tokenOverride ?? memoryAuthToken;
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (!options.isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`/api${path}`, {
    method: options.method || 'GET',
    headers,
    body:
      options.body === undefined
        ? undefined
        : options.isFormData
          ? options.body
          : JSON.stringify(options.body),
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errMsg = typeof data === 'object' && data?.error ? data.error : 'Request failed.';
    throw new Error(errMsg);
  }
  return data as T;
}

export async function uploadFile(file: File): Promise<{ name: string; url: string }> {
  const fd = new FormData();
  fd.append('file', file);
  return apiRequest('/uploads', { method: 'POST', body: fd, isFormData: true });
}

export async function fetchProtectedBlobUrl(path: string): Promise<string> {
  const headers: Record<string, string> = {};
  if (memoryAuthToken) {
    headers['Authorization'] = `Bearer ${memoryAuthToken}`;
  }
  const res = await fetch(`/api${path}`, { headers });
  if (!res.ok) {
    throw new Error('Unable to load private document.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function formatInr(amount: number | string | null | undefined): string {
  const n = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isNaN(n) ? 0 : n);
}

export function formatDate(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function todayIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
