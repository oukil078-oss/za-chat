'use client';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
  if (typeof window !== 'undefined') {
    if (token) localStorage.setItem('zc-access', token);
    else localStorage.removeItem('zc-access');
  }
}

export function getAccessToken(): string | null {
  if (accessToken) return accessToken;
  if (typeof window !== 'undefined') accessToken = localStorage.getItem('zc-access');
  return accessToken;
}

export function setOnUnauthorized(fn: () => void) {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const res = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) return false;
      const json = await res.json();
      if (json?.data?.accessToken) {
        setAccessToken(json.data.accessToken);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  raw?: boolean;
  _retry?: boolean;
}

export async function apiFetch<T = any>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { body, raw, _retry, headers, ...rest } = opts;
  const token = getAccessToken();

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    credentials: 'include',
    headers: {
      ...(raw ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers as Record<string, string>),
    },
    body: raw ? (body as BodyInit) : body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && !_retry && !path.includes('/auth/')) {
    const ok = await tryRefresh();
    if (ok) return apiFetch<T>(path, { ...opts, _retry: true });
    onUnauthorized?.();
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) {
    const err = json?.error || {};
    throw new ApiError(res.status, err.code || 'ERROR', err.message || 'Request failed', err.details);
  }
  return json.data as T;
}

// Upload helper (multipart)
export async function uploadFile(file: File | Blob, fileName?: string) {
  const token = getAccessToken();
  const fd = new FormData();
  fd.append('file', file, fileName || (file as File).name || 'upload');
  const res = await fetch(`${API_URL}/api/uploads`, {
    method: 'POST',
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: fd,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) {
    throw new ApiError(res.status, json?.error?.code || 'UPLOAD_ERROR', json?.error?.message || 'Upload failed');
  }
  return json.data as {
    kind: 'IMAGE' | 'FILE' | 'VOICE';
    url: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  };
}
