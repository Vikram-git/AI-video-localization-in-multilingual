import { en, type MessageTree, type UiLocale, UI_LOCALES } from "./en";

const STORAGE_KEY = "voiceversa_locale";

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

const partials: Partial<Record<UiLocale, DeepPartial<MessageTree>>> = {
  es: {
    nav: { upload: "Subir", jobs: "Trabajos", call: "Llamada", settings: "Ajustes", signIn: "Entrar", getStarted: "Empezar", createAccount: "Crear cuenta" },
    landing: {
      title: "Voice Versa",
      headline: "Convierte cualquier video hablado a otro idioma — con doblaje de estudio.",
      sub: "Transcribe, traduce y cambia la voz en un solo flujo.",
      startFree: "Empieza gratis",
      signIn: "Entrar"
    },
    settings: { title: "Ajustes", language: "Idioma de la app", signOut: "Salir", privacy: "Privacidad" },
    legal: { terms: "Términos", privacy: "Privacidad", cookies: "Cookies", accept: "Aceptar" }
  },
  pt: {
    nav: { upload: "Enviar", jobs: "Trabalhos", settings: "Definições", signIn: "Entrar", getStarted: "Começar" },
    landing: { headline: "Transforme qualquer vídeo falado em outro idioma — com dublagem profissional." },
    legal: { terms: "Termos", privacy: "Privacidade", accept: "Aceitar" }
  },
  fr: {
    nav: { upload: "Importer", jobs: "Tâches", settings: "Paramètres", signIn: "Connexion", getStarted: "Commencer" },
    landing: { headline: "Passez n’importe quelle vidéo parlée dans une autre langue — avec un doublage studio." },
    legal: { terms: "Conditions", privacy: "Confidentialité", accept: "Accepter" }
  },
  ja: {
    nav: { upload: "アップロード", jobs: "ジョブ", settings: "設定", signIn: "ログイン", getStarted: "はじめる" },
    landing: { headline: "話している動画を、スタジオ品質の吹き替えで別の言語へ。" },
    legal: { terms: "利用規約", privacy: "プライバシー", accept: "同意する" }
  },
  zh: {
    nav: { upload: "上传", jobs: "任务", settings: "设置", signIn: "登录", getStarted: "开始" },
    landing: { headline: "把任何口播视频变成另一种语言——工作室级配音。" },
    legal: { terms: "服务条款", privacy: "隐私政策", accept: "接受" }
  },
  hi: {
    nav: { upload: "अपलोड", jobs: "जॉब", settings: "सेटिंग्स", signIn: "साइन इन", getStarted: "शुरू करें" },
    landing: { headline: "किसी भी बोले गए वीडियो को स्टूडियो-ग्रेड डबिंग के साथ दूसरी भाषा में बदलें।" },
    legal: { terms: "नियम", privacy: "गोपनीयता", accept: "स्वीकार करें" }
  },
  ar: {
    nav: { upload: "رفع", jobs: "المهام", call: "مكالمة", settings: "الإعدادات", signIn: "تسجيل الدخول", getStarted: "ابدأ", createAccount: "إنشاء حساب" },
    landing: {
      headline: "حوّل أي فيديو منطوق إلى لغة أخرى — بدبلجة بمستوى الاستوديو.",
      startFree: "ابدأ مجانًا",
      signIn: "تسجيل الدخول"
    },
    settings: { title: "الإعدادات", language: "لغة التطبيق", signOut: "تسجيل الخروج" },
    legal: { terms: "الشروط", privacy: "الخصوصية", cookies: "ملفات تعريف الارتباط", accept: "قبول" }
  }
};

function get(obj: unknown, path: string): string | undefined {
  const value = path.split(".").reduce<unknown>((acc, key) => {
    if (acc && typeof acc === "object" && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
  return typeof value === "string" ? value : undefined;
}

function interpolate(template: string, vars?: Record<string, string | number>) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? `{${key}}`));
}

export function readStoredLocale(): UiLocale {
  const stored = (localStorage.getItem(STORAGE_KEY) || "en").slice(0, 8) as UiLocale;
  return UI_LOCALES.some((item) => item.code === stored) ? stored : "en";
}

export function localeMeta(code: UiLocale) {
  return UI_LOCALES.find((item) => item.code === code) ?? UI_LOCALES[0];
}

export function applyDocumentLocale(code: UiLocale) {
  const meta = localeMeta(code);
  document.documentElement.lang = code;
  document.documentElement.dir = meta.dir;
}

export function translate(locale: UiLocale, key: string, vars?: Record<string, string | number>) {
  const overlay = partials[locale];
  const raw = (overlay ? get(overlay, key) : undefined) || get(en, key) || key;
  return interpolate(raw, vars);
}

export { UI_LOCALES, STORAGE_KEY };
export type { UiLocale };
