import { create } from "zustand";
import { User } from "../types";

interface AuthState {
  token: string | null;
  user: User | null;
  setAuth: (token: string, user: User) => void;
  logout: () => void;
}

const AUTH_TOKEN_KEY = "voxshift_token";
const LEGACY_AUTH_TOKEN_KEY = "linguavid_token";

function readStoredToken() {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) return token;
  return localStorage.getItem(LEGACY_AUTH_TOKEN_KEY);
}

export const useAuthStore = create<AuthState>((set) => ({
  token: readStoredToken(),
  user: null,
  setAuth: (token, user) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    set({ token, user });
  },
  logout: () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
    set({ token: null, user: null });
  }
}));
