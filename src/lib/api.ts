import { API_URL, REQUEST_TIMEOUT_MS } from './config';

/**
 * An error from the API ({ code, message, fieldErrors?, ...extra }) or from the network.
 * Switch on `code`; show `message`.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: Record<string, string[] | string> | undefined,
    readonly extra: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** No answer from the server (offline, timeout, server down). */
  get isNetwork() {
    return this.status === 0;
  }

  /** First message for a form field, if any. */
  field(name: string): string | undefined {
    const v = this.fieldErrors?.[name];
    return Array.isArray(v) ? v[0] : v;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** What to show for any error, with a next step. */
export function errorMessage(e: unknown): string {
  if (isApiError(e)) return e.message;
  return 'Something went wrong. Please try again.';
}

interface Session {
  token: string | null;
  memberId: string | null;
}

let session: Session = { token: null, memberId: null };
let onUnauthorized: ((code: string) => void) | null = null;

/** Called by the auth provider whenever the token or chosen gym changes. */
export function setApiSession(next: Partial<Session>) {
  session = { ...session, ...next };
}

/** 401 MEMBER_UNAUTHENTICATED / UNAUTHENTICATED: the auth provider signs out. */
export function setUnauthorizedHandler(fn: ((code: string) => void) | null) {
  onUnauthorized = fn;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  /** Override the gym (X-Member-Id); null = don't send it. */
  memberId?: string | null;
  signal?: AbortSignal;
  /** Give up sooner (the door can't wait 20 s; it falls back to offline). */
  timeoutMs?: number;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Client': 'mobile',
    // The CSRF guard wants this on POSTs without a Bearer token (sign-in, code requests).
    'X-Requested-With': 'GymPin',
    ...opts.headers,
  };
  if (session.token) headers.Authorization = `Bearer ${session.token}`;
  const memberId = opts.memberId === undefined ? session.memberId : opts.memberId;
  if (memberId) headers['X-Member-Id'] = memberId;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? REQUEST_TIMEOUT_MS);
  opts.signal?.addEventListener('abort', () => controller.abort());

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'No connection to GymPin. Check your internet and try again.', undefined, {});
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const { code, message, fieldErrors, ...extra } = (data ?? {}) as {
      code?: string;
      message?: string;
      fieldErrors?: Record<string, string[] | string>;
    } & Record<string, unknown>;
    const err = new ApiError(
      res.status,
      code ?? `HTTP_${res.status}`,
      message ?? (res.status >= 500 ? 'GymPin is having trouble right now. Please try again in a minute.' : 'Something went wrong. Please try again.'),
      fieldErrors,
      extra,
    );
    if (res.status === 401 && session.token) onUnauthorized?.(err.code);
    throw err;
  }
  return data as T;
}
