import { API_BASE_URL } from '@/config/app';

import { clearSession, getSession } from '@/lib/auth/session';

type ApiRequestOptions = Omit<RequestInit, 'headers'> & {
  token?: string;
  headers?: HeadersInit;
};

export class ApiError extends Error {
  status: number;
  detail: unknown;

  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { token, headers: customHeaders, ...requestOptions } = options;

  const headers = new Headers(customHeaders);

  if (
    requestOptions.body &&
    !(requestOptions.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...requestOptions,
    headers,
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    if (response.status === 401 && token && typeof window !== 'undefined') {
      const accountType = getSession()?.accountType;
      clearSession();
      window.dispatchEvent(
        new CustomEvent('voc-auth-expired', { detail: { accountType } })
      );
    }

    const detail =
      typeof data === 'object' && data !== null && 'detail' in data
        ? data.detail
        : data;

    const message =
      typeof detail === 'string'
        ? detail
        : `Request failed with status ${response.status}`;

    throw new ApiError(message, response.status, detail);
  }

  return data as T;
}
