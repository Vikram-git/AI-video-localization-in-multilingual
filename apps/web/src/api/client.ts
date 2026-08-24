import axios from "axios";

import { useAuthStore } from "../stores/authStore";
import { resolveApiBaseUrl } from "./endpoints";

export const api = axios.create({ baseURL: resolveApiBaseUrl() });

export function apiErrorMessage(err: unknown, fallback = "Request failed. Please try again."): string {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string" && detail.trim()) return detail;
    if (detail && typeof detail === "object") {
      const nested = (detail as { detail?: unknown }).detail;
      if (typeof nested === "string" && nested.trim()) return nested;
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

api.interceptors.request.use((config) => {
  config.baseURL = resolveApiBaseUrl();
  const token = localStorage.getItem("voxshift_token") ?? localStorage.getItem("linguavid_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = String(error.config?.url ?? "");
    if (status !== 401) return Promise.reject(error);
    if (url.includes("/auth/login") || url.includes("/auth/register") || url.includes("/auth/refresh")) {
      return Promise.reject(error);
    }

    const refreshToken = localStorage.getItem("voxshift_refresh");
    const alreadyRetried = Boolean(error.config?._retry);
    if (refreshToken && error.config && !alreadyRetried) {
      error.config._retry = true;
      try {
        const { data } = await api.post("/auth/refresh", { refresh_token: refreshToken });
        useAuthStore.getState().setAuth(data.access_token, data.user, data.refresh_token);
        error.config.headers = error.config.headers ?? {};
        error.config.headers.Authorization = `Bearer ${data.access_token}`;
        return api(error.config);
      } catch {
        // fall through to logout
      }
    }

    const hadToken =
      Boolean(localStorage.getItem("voxshift_token")) || Boolean(localStorage.getItem("linguavid_token"));
    if (!hadToken) return Promise.reject(error);

    useAuthStore.getState().logout();
    if (!window.location.pathname.startsWith("/auth")) {
      window.location.assign("/auth");
    }
    return Promise.reject(error);
  }
);
