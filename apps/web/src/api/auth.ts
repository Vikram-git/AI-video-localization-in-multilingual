import { api } from "./client";
import { Job, User } from "../types";

export interface AuthResponse {
  access_token: string;
  refresh_token?: string;
  user: User;
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/login", { email, password });
  return data;
}

export async function register(
  email: string,
  password: string,
  name?: string,
  extra?: { locale?: string; accepted_terms?: boolean }
): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/register", {
    email,
    password,
    name,
    locale: extra?.locale ?? "en",
    accepted_terms: extra?.accepted_terms ?? true
  });
  return data;
}

export async function me(): Promise<User> {
  const { data } = await api.get<User>("/auth/me");
  return data;
}

export async function updateMe(payload: Partial<User> & { do_not_train?: boolean; locale?: string; region?: string }) {
  const { data } = await api.patch<User>("/auth/me", payload);
  return data;
}

export async function refreshAccess(refreshToken: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>("/auth/refresh", { refresh_token: refreshToken });
  return data;
}

export async function exportMyData() {
  const { data } = await api.get("/auth/export");
  return data;
}

export async function deleteMyAccount() {
  await api.delete("/auth/me");
}

export async function getPublicConfig() {
  const { data } = await api.get("/public/config");
  return data as {
    demo_mode: boolean;
    sso: { google: boolean };
    ice_servers: Array<Record<string, string>>;
    plans: Array<Record<string, unknown>>;
  };
}
