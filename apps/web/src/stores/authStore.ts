import { create } from "zustand";
import { me } from "../api/auth";
import { User } from "../types";

interface AuthState {
  token: string | null;
  refreshToken: string | null;
  user: User | null;
  hydrated: boolean;
  setAuth: (token: string, user: User, refreshToken?: string | null) => void;
  logout: () => void;
  hydrate: () => Promise<void>;
}

const AUTH_TOKEN_KEY = "voxshift_token";
const REFRESH_TOKEN_KEY = "voxshift_refresh";
const LEGACY_AUTH_TOKEN_KEY = "linguavid_token";

function readStoredToken() {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) return token;
  return localStorage.getItem(LEGACY_AUTH_TOKEN_KEY);
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: readStoredToken(),
  refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY),
  user: null,
  hydrated: false,
  setAuth: (token, user, refreshToken) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    set({ token, user, refreshToken: refreshToken ?? get().refreshToken });
  },
  logout: () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    set({ token: null, refreshToken: null, user: null });
  },
  hydrate: async () => {
    const token = get().token ?? readStoredToken();
    if (!token) {
      set({ token: null, user: null, hydrated: true });
      return;
    }
    try {
      const user = await me();
      set({ token, user, hydrated: true });
    } catch {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      set({ token: null, refreshToken: null, user: null, hydrated: true });
    }
  }
}));
