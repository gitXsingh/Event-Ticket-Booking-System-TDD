export type ApiErrorDetail = { field?: string; message: string };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/$/, '');
const csrfCookieName = 'event_ticket_csrf';

function readCookie(name: string) {
  const value = document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.split('=')
    .slice(1)
    .join('=');
  return value ? decodeURIComponent(value) : null;
}

async function parseResponse(response: Response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export async function getCsrfToken() {
  const response = await fetch(`${apiBaseUrl}/csrf`, { credentials: 'include' });
  const body = (await parseResponse(response)) as {
    csrfToken?: string;
    error?: { code?: string; message?: string; details?: ApiErrorDetail[] };
  } | null;
  if (!response.ok)
    throw new ApiError(
      response.status,
      body?.error?.code ?? 'CSRF_ERROR',
      body?.error?.message ?? 'Unable to establish a secure request.',
      body?.error?.details ?? [],
    );
  const token = readCookie(csrfCookieName);
  if (!token) throw new ApiError(403, 'CSRF_INVALID', 'Unable to establish a secure request.');
  return token;
}

type ApiRequestOptions = Omit<RequestInit, 'body' | 'headers'> & {
  body?: unknown;
  headers?: Record<string, string>;
};

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}) {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method))
    headers.set('X-CSRF-Token', await getCsrfToken());
  const response = await fetch(`${apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`, {
    ...options,
    method,
    headers,
    body,
    credentials: 'include',
  });
  const parsed = (await parseResponse(response)) as
    T | { error?: { code?: string; message?: string; details?: ApiErrorDetail[] } } | null;
  if (!response.ok) {
    const error =
      parsed && typeof parsed === 'object' && 'error' in parsed ? parsed.error : undefined;
    throw new ApiError(
      response.status,
      error?.code ?? 'HTTP_ERROR',
      error?.message ?? 'Request failed.',
      error?.details ?? [],
    );
  }
  return parsed as T;
}
