import axios from "axios";

import { useAuthStore } from "../stores/authStore";

const baseURL = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1";

export const api = axios.create({ baseURL });

api.interceptors.request.use((config) => {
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
