import { API_BASE_URL } from "@configs/api";
import { LOCALES, type Locale } from "@/i18n/locales";
import { apiErrorsText } from "@/lib/api-errors-text";
import {
  announceWorkerUnavailable,
  WORKER_UNAVAILABLE_CODE,
  workerUnavailableMessage,
} from "@/lib/worker-unavailable";

const CSRF_COOKIE_NAME = "csrf_token";
const CSRF_HEADER_NAME = "x-csrf-token";

export type ApiPaginationMeta = {
  limit: number;
  page: number;
  total: number;
  totalPages: number;
};

type ApiSuccessEnvelope<T> = {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  meta?: ApiPaginationMeta;
};

type ApiEnvelope<T> =
  | ApiSuccessEnvelope<T>
  | {
      success: false;
      statusCode: number;
      code: string;
      message: string;
      errors?: unknown;
      timestamp: string;
      path: string;
    };

export class ApiRequestError extends Error {
  code: string;
  status: number;
  errors?: unknown;
  retryAfterSeconds?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    errors?: unknown,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * Product state readable from a request failure. Status 0 means the request never reached the
 * server (network down or service off).
 */
export type ApiErrorKind =
  | "conflict"
  | "forbidden"
  | "not-found"
  | "rate-limited"
  | "unauthenticated"
  | "unavailable"
  | "unknown"
  | "validation";

export function apiErrorKind(error: unknown): ApiErrorKind {
  if (!(error instanceof ApiRequestError)) return "unknown";
  if (error.status === 0 || error.status >= 500) return "unavailable";
  if (error.status === 401) return "unauthenticated";
  if (error.status === 403) return "forbidden";
  if (error.status === 404) return "not-found";
  if (error.status === 409) return "conflict";
  if (error.status === 429) return "rate-limited";
  if (error.status === 400 || error.status === 422) return "validation";
  return "unknown";
}

/**
 * For a page's supplementary reads: an access denial is replaced by a fallback value so the page
 * still shows, while other failures still fail.
 */
export function whenForbidden<T>(fallback: T) {
  return (error: unknown): T => {
    if (apiErrorKind(error) === "forbidden") return fallback;
    throw error;
  };
}

/**
 * Product message for a request failure. Server validation messages are used as is because they
 * explain the input to fix; other states use product wording so technical details are not shown to
 * users.
 */
export function apiErrorMessage(
  error: unknown,
  fallback: string,
  locale: Locale = LOCALES[0],
): string {
  if (
    error instanceof ApiRequestError &&
    error.code === WORKER_UNAVAILABLE_CODE
  ) {
    const worker = (error.errors as { worker?: unknown } | undefined)?.worker;
    if (worker === "rag" || worker === "scraper") {
      return workerUnavailableMessage(worker, locale);
    }
  }
  const kind = apiErrorKind(error);
  if (kind === "unknown") return fallback;
  if (
    kind === "validation" &&
    error instanceof ApiRequestError &&
    error.message.trim() !== ""
  ) {
    return error.message;
  }
  return apiErrorsText(locale).api[kind];
}

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  if (!match) return undefined;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return undefined;
  }
}

let inFlightCsrf: Promise<void> | null = null;

// nexus-server sets csrf_token on any request, including a 404, since the
// middleware runs before routing. A visitor whose first request is a
// mutation (e.g. submitting sign-in cold) has no cookie yet, so prime one
// with a throwaway GET before attaching the header.
async function ensureCsrfToken(): Promise<string | undefined> {
  const existing = readCookie(CSRF_COOKIE_NAME);
  if (existing !== undefined) {
    return existing;
  }
  if (inFlightCsrf === null) {
    inFlightCsrf = fetch(`${API_BASE_URL}/auth/me`, {
      credentials: "include",
    })
      .catch(() => null)
      .then(() => undefined)
      .finally(() => {
        inFlightCsrf = null;
      });
  }
  await inFlightCsrf;
  return readCookie(CSRF_COOKIE_NAME);
}

export function nexusSignInHref(returnPath?: string): string {
  const isEnglish = returnPath?.startsWith("/en/") ?? false;
  const signInPath = isEnglish ? "/en/nexus/sign-in" : "/nexus/sign-in";
  return returnPath
    ? `${signInPath}?next=${encodeURIComponent(returnPath)}`
    : signInPath;
}

/**
 * A session that ends while the page is in use is sent to the sign-in page, then back to the same
 * page after signing in again.
 */
function redirectToSignIn() {
  if (typeof window === "undefined") return;
  const { pathname, search } = window.location;
  if (
    pathname === "/nexus/sign-in" ||
    pathname === "/en/nexus/sign-in" ||
    pathname === "/nexus/masuk"
  )
    return;
  window.location.assign(nexusSignInHref(`${pathname}${search}`));
}

function retryAfterSeconds(response: Response): number | undefined {
  const value = Number(response.headers.get("Retry-After"));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

async function requestEnvelope<T>(
  path: string,
  init: RequestInit,
): Promise<ApiSuccessEnvelope<T>> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (
    init.body !== undefined &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  if (method !== "GET" && method !== "HEAD") {
    const csrfToken = await ensureCsrfToken();
    if (csrfToken !== undefined) {
      headers.set(CSRF_HEADER_NAME, csrfToken);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch {
    throw new ApiRequestError(0, "NETWORK_ERROR", "Network request failed");
  }

  const parsed: unknown = await response.json().catch(() => null);

  // better-auth's own mounted routes (/auth/*) return their native response
  // shape directly, not wrapped in this app's {success, data} envelope.
  if (path.startsWith("/auth/")) {
    if (!response.ok) {
      const errorBody =
        typeof parsed === "object" && parsed !== null
          ? (parsed as { message?: unknown; code?: unknown })
          : {};
      throw new ApiRequestError(
        response.status,
        typeof errorBody.code === "string" ? errorBody.code : "AUTH_ERROR",
        typeof errorBody.message === "string"
          ? errorBody.message
          : response.statusText,
        undefined,
        retryAfterSeconds(response),
      );
    }
    return {
      success: true,
      statusCode: response.status,
      message: "",
      data: parsed as T,
    };
  }

  const body =
    typeof parsed === "object" &&
    parsed !== null &&
    typeof (parsed as { success?: unknown }).success === "boolean"
      ? (parsed as ApiEnvelope<T>)
      : null;

  if (body === null) {
    throw new ApiRequestError(
      response.status,
      "INVALID_RESPONSE",
      response.statusText,
    );
  }
  if (!body.success) {
    if (body.statusCode === 401) {
      redirectToSignIn();
    }
    if (body.code === WORKER_UNAVAILABLE_CODE) {
      announceWorkerUnavailable(body.errors);
    }
    throw new ApiRequestError(
      body.statusCode,
      body.code,
      body.message,
      body.errors,
      retryAfterSeconds(response),
    );
  }

  return body;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const body = await requestEnvelope<T>(path, init);
  return body.data;
}

export async function apiFetchPaginated<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T[]; meta: ApiPaginationMeta }> {
  const body = await requestEnvelope<T[]>(path, init);
  if (body.meta === undefined) {
    throw new ApiRequestError(
      body.statusCode,
      "INVALID_RESPONSE",
      apiErrorsText(LOCALES[0]).paginationMissingMeta,
    );
  }
  return { data: body.data, meta: body.meta };
}

export async function fetchAllPages<T>(
  fetchPage: (
    page: number,
  ) => Promise<{ data: T[]; meta: { total: number; totalPages?: number } }>,
  concurrency = 4,
): Promise<T[]> {
  const first = await fetchPage(1);
  const all = [...first.data];
  if (first.data.length === 0 || all.length >= first.meta.total) {
    return all;
  }
  const totalPages =
    first.meta.totalPages ??
    Math.ceil(first.meta.total / Math.max(first.data.length, 1));
  for (let start = 2; start <= totalPages; start += concurrency) {
    const end = Math.min(totalPages, start + concurrency - 1);
    const pages = Array.from(
      { length: end - start + 1 },
      (_, offset) => start + offset,
    );
    const results = await Promise.all(pages.map((page) => fetchPage(page)));
    for (const result of results) {
      all.push(...result.data);
    }
    if (
      all.length >= first.meta.total ||
      results.some((r) => r.data.length === 0)
    ) {
      break;
    }
  }
  return all;
}
