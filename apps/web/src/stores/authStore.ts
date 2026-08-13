import { create } from "zustand";
import { me } from "../api/auth";
import { User } from "../types";

interface AuthState {
  token: string | null;
  user: User | null;
  hydrated: boolean;
  setAuth: (token: string, user: User) => void;
  logout: () => void;
  hydrate: () => Promise<void>;
}

const AUTH_TOKEN_KEY = "voxshift_token";
const LEGACY_AUTH_TOKEN_KEY = "linguavid_token";

function readStoredToken() {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) return token;
  return localStorage.getItem(LEGACY_AUTH_TOKEN_KEY);
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: readStoredToken(),
  user: null,
  hydrated: false,
  setAuth: (token, user) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
    set({ token, user });
  },
  logout: () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(LEGACY_AUTH_TOKEN_KEY);
    set({ token: null, user: null });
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
      set({ token: null, user: null, hydrated: true });
    }
  }
}));
