import { change, forgetPages } from "./pageCache";
import { userIdFromToken } from "./token";

// In development and in a local preview, "/api" is proxied to the Express server.
// Production sets VITE_API_URL to its address.
const API_URL = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "token";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function readToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function writeToken(token: string | null) {
  // A fresh token for the same user keeps their pages.
  if (token === null || userIdFromToken(token) !== userIdFromToken(readToken())) forgetPages();
  if (token === null) localStorage.removeItem(TOKEN_KEY);
  else localStorage.setItem(TOKEN_KEY, token);
}

type ExpiredListener = (token: string) => void;
let onExpired: ExpiredListener = () => {};
/** Called when the server rejects the saved login. */
export function setExpiredListener(listener: ExpiredListener) {
  onExpired = listener;
}

type Options = {
  /** Sends this login instead of the saved one. */
  token?: string | null;
  signal?: AbortSignal;
};

function request<T>(path: string, init: RequestInit = {}, options: Options = {}): Promise<T> {
  // Logging in or out changes no data; writeToken takes care of that.
  const reads = init.method === undefined || path.startsWith("/auth/");
  return reads ? send<T>(path, init, options) : change(() => send<T>(path, init, options));
}

async function send<T>(path: string, init: RequestInit, options: Options): Promise<T> {
  const token = options.token === undefined ? readToken() : options.token;
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers, signal: options.signal });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const isLoginAttempt = path === "/auth/login" || path === "/auth/register";
    if (res.status === 401 && token && !isLoginAttempt) {
      // Only if it's still the one in use: a newer login must survive.
      if (readToken() === token) {
        writeToken(null);
        onExpired(token);
      }
      throw new ApiError(401, "Your login expired. Please log in again.");
    }
    throw new ApiError(res.status, body?.error ?? "Something went wrong");
  }

  if (res.status === 204) return null as T;
  return res.json();
}

/** A server that fell asleep takes a while to wake, so this nudges it early. */
export function wakeServer() {
  fetch(`${API_URL}/health`).catch(() => {});
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body: unknown = {}, options?: Options) =>
    request<T>(path, { method: "POST", body: JSON.stringify(body) }, options),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: (path: string) => request<null>(path, { method: "DELETE" }),
};

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : "Something went wrong";
}
