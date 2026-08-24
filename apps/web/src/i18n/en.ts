export const UI_LOCALES = [
  { code: "en", label: "English", native: "English", dir: "ltr" as const },
  { code: "es", label: "Spanish", native: "Español", dir: "ltr" as const },
  { code: "pt", label: "Portuguese", native: "Português", dir: "ltr" as const },
  { code: "fr", label: "French", native: "Français", dir: "ltr" as const },
  { code: "ja", label: "Japanese", native: "日本語", dir: "ltr" as const },
  { code: "zh", label: "Chinese", native: "简体中文", dir: "ltr" as const },
  { code: "hi", label: "Hindi", native: "हिन्दी", dir: "ltr" as const },
  { code: "ar", label: "Arabic", native: "العربية", dir: "rtl" as const }
] as const;

export type UiLocale = (typeof UI_LOCALES)[number]["code"];

export const en = {
  nav: {
    upload: "Upload",
    jobs: "Jobs",
    call: "Call",
    settings: "Settings",
    signIn: "Sign in",
    getStarted: "Get started",
    createAccount: "Create account"
  },
  landing: {
    title: "Voice Versa",
    headline: "Turn any spoken video into another language — with studio-grade dubbing.",
    sub: "Transcribe, translate, and voice-shift your content in one cinematic pipeline.",
    startFree: "Start free",
    signIn: "Sign in"
  },
  upload: {
    title: "Localize a video",
    description: "Upload a video, choose target languages, then review the script before you export.",
    drop: "Drag a video here or click to browse",
    dropping: "Drop the video to upload",
    limit: "MP4, MOV, MKV up to 2 GB",
    options: "Localization options",
    optionsHint: "Pick languages and studio controls for this job.",
    target: "Target language",
    moreTargets: "Also localize to",
    burn: "Burn subtitles",
    burnHint: "Embed translated subtitles into the picture.",
    dub: "Voice dubbing",
    dubHint: "Replace original audio with a localized voice.",
    lipsync: "Lip-sync alignment",
    lipsyncHint: "Match picture timing to the dubbed track (Creator+).",
    original: "Keep original audio track",
    originalHint: "Deliver dubbed + original audio in the same MP4.",
    gender: "Voice gender",
    genderAuto: "Auto",
    female: "Female",
    male: "Male",
    localize: "Localize to {lang}",
    signInFirst: "Please sign in before uploading a video.",
    samples: "Try a 1-minute sample",
    samplesHint: "Spoken English clips with audio — pick one, then localize it.",
    sampleUse: "Use this video",
    sample1Title: "Product intro",
    sample1Hint: "Clear product walkthrough speech",
    sample2Title: "A morning in Tokyo",
    sample2Hint: "Travel story with everyday language",
    sample3Title: "How the heart works",
    sample3Hint: "Short science lesson"
  },
  job: {
    jobs: "Jobs",
    detail: "Detail",
    retry: "Retry job",
    cancel: "Cancel",
    allJobs: "All jobs",
    downloads: "Downloads",
    video: "Localized video",
    srt: "Subtitles",
    vtt: "WebVTT",
    originalAudio: "Original audio",
    metadata: "Metadata",
    editor: "Script editor",
    editorHint: "Fix transcript, translation, and timing, then re-render only the dubbed output.",
    originalLabel: "Original",
    translatedLabel: "Translation",
    save: "Save script",
    rerender: "Re-render from edits",
    compare: "Compare original and dubbed",
    speaker: "Speaker"
  },
  settings: {
    title: "Settings",
    description: "Language, plan, privacy, and workspace preferences.",
    appearance: "Appearance",
    appearanceHint: "Choose how Voice Versa looks.",
    language: "App language",
    languageHint: "This changes the product UI, not the dubbed video language.",
    account: "Account",
    plan: "Plan",
    minutes: "{used} of {quota} minutes used this month",
    privacy: "Privacy",
    doNotTrain: "Do not train on my content",
    doNotTrainHint: "We will not use your media to improve models.",
    export: "Download my data",
    delete: "Delete account",
    deleteConfirm: "This permanently closes your account. Continue?",
    signOut: "Sign out",
    webhooks: "Webhooks",
    webhookHint: "Notify your CMS when a job completes (Creator+).",
    glossary: "Glossaries",
    glossaryHint: "Protect brand names and terms that must not be translated."
  },
  legal: {
    terms: "Terms of Service",
    privacy: "Privacy Policy",
    dpa: "Data Processing Addendum",
    cookies: "Cookies",
    acceptable: "Acceptable Use",
    cookieBody: "We use essential cookies to keep you signed in and remember theme and language.",
    accept: "Accept",
    reject: "Essential only"
  },
  auth: {
    demo: "Use demo account",
    acceptTerms: "I agree to the Terms of Service and Privacy Policy",
    continueGoogle: "Continue with Google"
  },
  pricing: {
    title: "Simple plans for global teams",
    free: "Free",
    creator: "Creator",
    team: "Team",
    cta: "Get started"
  },
  common: {
    save: "Save",
    cancel: "Cancel",
    loading: "Loading…"
  }
};

export type MessageTree = typeof en;
