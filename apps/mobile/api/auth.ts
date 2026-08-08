import { apiRequest } from "./client";

export interface User {
  id: string;
  email: string;
  name?: string;
}

export interface AuthResponse {
  access_token: string;
  user: User;
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: { email, password }
  });
}

export function register(email: string, password: string, name?: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/auth/register", {
    method: "POST",
    body: { email, password, name }
  });
}

export function me(): Promise<User> {
  return apiRequest<User>("/auth/me");
}
