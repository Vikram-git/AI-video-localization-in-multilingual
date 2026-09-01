import Constants from "expo-constants";

function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv && fromEnv.trim().length > 0) {
    return fromEnv.replace(/\/$/, "");
  }

  const expoConfig: any = Constants.expoConfig ?? (Constants as any).manifest ?? {};
  const hostUri: string | undefined =
    expoConfig.hostUri ||
    (Constants as any).expoGoConfig?.debuggerHost ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    const host = hostUri.split(":")[0];
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      return `http://${host}:8000/api/v1`;
    }
  }

  return "http://localhost:8000/api/v1";
}

export const API_BASE_URL = resolveBaseUrl();

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export interface ApiError extends Error {
  status?: number;
  data?: unknown;
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; headers?: Record<string, string> } = {}
): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers ?? {})
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined
    });
  } catch (err) {
    const error: ApiError = new Error(
      `Cannot reach API at ${url}. Make sure the backend is running and EXPO_PUBLIC_API_URL points to your machine's LAN IP when testing on a phone.`
    );
    throw error;
  }

  const text = await response.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const payload = data && typeof data === "object" ? (data as Record<string, unknown>) : null;
    const detail = payload?.detail;
    const nested =
      detail && typeof detail === "object" ? (detail as Record<string, unknown>).detail : undefined;
    const message =
      (typeof nested === "string" && nested) ||
      (typeof detail === "string" && detail) ||
      (payload && typeof payload.message === "string" && payload.message) ||
      response.statusText ||
      `Request failed (${response.status})`;
    const error: ApiError = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data as T;
}
