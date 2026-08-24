import { create } from "zustand";
import { applyDocumentLocale, readStoredLocale, STORAGE_KEY, translate, type UiLocale } from "./index";

interface I18nState {
  locale: UiLocale;
  setLocale: (locale: UiLocale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

function initialLocale(): UiLocale {
  try {
    return readStoredLocale();
  } catch {
    return "en";
  }
}

export const useI18n = create<I18nState>((set, get) => ({
  locale: initialLocale(),
  setLocale: (locale) => {
    localStorage.setItem(STORAGE_KEY, locale);
    applyDocumentLocale(locale);
    set({ locale });
  },
  t: (key, vars) => translate(get().locale, key, vars)
}));
