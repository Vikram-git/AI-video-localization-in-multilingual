import axios from "axios";

import { useAuthStore } from "../stores/authStore";
import { resolveApiBaseUrl } from "./endpoints";

export const api = axios.create({ baseURL: resolveApiBaseUrl() });

api.interceptors.request.use((config) => {
  // Re-resolve on each request so tunnel/local switches stay correct after navigation.
  config.baseURL = resolveApiBaseUrl();
  const token = localStorage.getItem("voxshift_token") ?? localStorage.getItem("linguavid_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status !== 401) return Promise.reject(error);

    const url = String(error.config?.url ?? "");
    // Wrong password on login — do not wipe session.
    if (url.includes("/auth/login")) return Promise.reject(error);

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
