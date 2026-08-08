import { create } from "zustand";
import { setAuthToken } from "../api/client";
import * as authApi from "../api/auth";

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isReady: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => void;
  setReady: (ready: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  isReady: true,
  setReady: (ready) => set({ isReady: ready }),
  login: async (email, password) => {
    const res = await authApi.login(email, password);
    setAuthToken(res.access_token);
    set({ token: res.access_token, user: res.user });
  },
  register: async (email, password, name) => {
    const res = await authApi.register(email, password, name);
    setAuthToken(res.access_token);
    set({ token: res.access_token, user: res.user });
  },
  logout: () => {
    setAuthToken(null);
    set({ token: null, user: null });
  }
}));
