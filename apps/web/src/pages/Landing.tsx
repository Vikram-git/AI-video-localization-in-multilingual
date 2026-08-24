import { motion, useReducedMotion } from "framer-motion";
import { Link } from "react-router-dom";
import { VoiceVerseScene } from "../components/brand/VoiceVerseScene";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { inViewSectionVariants, inViewViewport, staggerContainer, staggerItem } from "../motion/variants";

export function LandingPage() {
  const reduced = useReducedMotion() ?? false;

  return (
    <div className="bg-transparent">
      <Hero reduced={reduced} />
      <TrustStrip reduced={reduced} />
      <Overview reduced={reduced} />
      <TechStack reduced={reduced} />
      <Pipeline reduced={reduced} />
      <FAQ reduced={reduced} />
      <FinalCTA reduced={reduced} />
    </div>
  );
}

function Hero({ reduced }: { reduced: boolean }) {
  return (
    <section className="relative overflow-hidden">
      <div className="vv-hero-mesh pointer-events-none absolute inset-0 -z-10" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-bg to-transparent" />

      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-10 px-4 pb-16 pt-10 md:grid-cols-[1.05fr_1fr] md:gap-8 md:px-6 md:pb-20 md:pt-8">
        <motion.div
          className="min-w-0"
          variants={staggerContainer(reduced)}
          initial="hidden"
          animate="visible"
        >
          <motion.p
            variants={staggerItem(reduced)}
            className="font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-text sm:text-6xl md:text-7xl"
          >
            Voice Versa
          </motion.p>
          <motion.h1
            variants={staggerItem(reduced)}
            className="mt-5 max-w-xl text-xl font-semibold leading-snug tracking-tight text-brand-800 dark:text-brand-200 md:text-2xl"
          >
            Turn any spoken video into another language — with studio-grade dubbing.
          </motion.h1>
          <motion.p variants={staggerItem(reduced)} className="mt-4 max-w-lg text-base text-text-muted md:text-lg">
            Transcribe, translate, and voice-shift your content in one cinematic pipeline.
          </motion.p>
          <motion.div variants={staggerItem(reduced)} className="mt-8 flex flex-wrap items-center gap-3">
            <Link to="/register">
              <Button size="lg">Start free</Button>
            </Link>
            <Link to="/pricing">
              <Button size="lg" variant="secondary">
                See pricing
              </Button>
            </Link>
          </motion.div>
        </motion.div>

        <motion.div
          initial={reduced ? false : { opacity: 0, y: 24, rotateX: 8 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="relative"
        >
          <VoiceVerseScene />
        </motion.div>
      </div>
    </section>
  );
}

function TrustStrip({ reduced }: { reduced: boolean }) {
  const items = [
    "Web + Mobile",
    "Whisper transcription",
    "Script-aware translation",
    "Time-aligned dubbing",
    "Subtitle + MP4 delivery"
  ];
  return (
    <motion.section
      className="border-y border-border/80 bg-surface/70 backdrop-blur"
      variants={inViewSectionVariants(reduced)}
      initial="hidden"
      whileInView="visible"
      viewport={inViewViewport}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-5 text-xs uppercase tracking-[0.16em] text-text-muted md:px-6">
        {items.map((item) => (
          <span key={item} className="flex items-center gap-1.5">
            <span className="h-1 w-1 rounded-full bg-brand-500" />
            {item}
          </span>
        ))}
      </div>
    </motion.section>
  );
}

const OVERVIEW_POINTS = [
  {
    title: "Built for real localization workloads",
    body: "Upload source media, monitor stage-by-stage progress, and export localized deliverables from one interface."
  },
  {
    title: "Unified product experience",
    body: "Consistent workflows across web dashboard and mobile app for upload, tracking, and review."
  },
  {
    title: "Quality over raw automation",
    body: "Language-specific script checks and fallback logic reduce bad translations and failed dubbing output."
  }
];

function Overview({ reduced }: { reduced: boolean }) {
  return (
    <motion.section
      className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24"
      variants={inViewSectionVariants(reduced)}
      initial="hidden"
      whileInView="visible"
      viewport={inViewViewport}
    >
      <SectionHeading
        eyebrow="Project explanation"
        title="A complete AI localization system from frontend to pipeline."
        description="Voice Versa is designed as a full product: creative UX, local AI processing, and reliable media delivery."
      />
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {OVERVIEW_POINTS.map((point, i) => (
          <motion.div
            key={point.title}
            initial={reduced ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={inViewViewport}
            transition={{ delay: i * 0.08, duration: 0.45 }}
          >
            <Card hoverable>
              <h3 className="font-display text-lg font-bold text-text">{point.title}</h3>
              <p className="mt-1.5 text-sm text-text-muted">{point.body}</p>
            </Card>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
}

const TECH_STACK = [
  {
    title: "Frontend",
    body: "React + TypeScript (Web), React Native + Expo (Mobile), Tailwind/NativeWind design system."
  },
  {
    title: "Backend",
    body: "FastAPI APIs, Celery async workers, Redis queueing, PostgreSQL persistence, MinIO/S3 storage."
  },
  {
    title: "AI and media",
    body: "faster-whisper transcription, translation with sanitization, XTTS/Google TTS dubbing, FFmpeg composition."
  },
  {
    title: "Runtime and reliability",
    body: "Chunked uploads, job status streaming, signed downloads, and resilient fallback behavior."
  }
];

function TechStack({ reduced }: { reduced: boolean }) {
  return (
    <motion.section
      className="bg-surface-muted/60 py-16 md:py-24"
      variants={inViewSectionVariants(reduced)}
      initial="hidden"
      whileInView="visible"
      viewport={inViewViewport}
    >
      <div className="mx-auto max-w-6xl px-4 md:px-6">
        <SectionHeading
          eyebrow="Tech stack"
          title="Modern full-stack architecture, production-oriented."
          description="Every layer is engineered for scalability, observability, and multilingual output quality."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {TECH_STACK.map((item) => (
            <Card key={item.title} hoverable>
              <h3 className="font-display text-lg font-bold text-text">{item.title}</h3>
              <p className="mt-1.5 text-sm text-text-muted">{item.body}</p>
            </Card>
          ))}
        </div>
      </div>
    </motion.section>
  );
}

const PIPELINE_STAGES = [
  { label: "1. Normalize media", description: "FFmpeg probes and standardizes source media streams." },
  { label: "2. Transcribe speech", description: "Whisper creates timestamped segments from source audio." },
  { label: "3. Translate text", description: "Script-aware translation and quality validation run per segment." },
  { label: "4. Synthesize dubbing", description: "XTTS/Google TTS generates aligned speech for each segment window." },
  { label: "5. Compose output", description: "Final MP4 and subtitle files are produced and stored for delivery." }
];

function Pipeline({ reduced }: { reduced: boolean }) {
  return (
    <motion.section
      className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24"
      variants={inViewSectionVariants(reduced)}
      initial="hidden"
      whileInView="visible"
      viewport={inViewViewport}
    >
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
        <div>
          <SectionHeading
            eyebrow="Pipeline"
            title="Traceable from upload to final localized output."
            description="Each stage is visible so you can monitor, debug, and trust the process."
            align="left"
          />
          <Link to="/register" className="mt-6 inline-flex">
            <Button>Start a free job</Button>
          </Link>
        </div>
        <Card padded>
          <ol className="space-y-0">
            {PIPELINE_STAGES.map((stage, idx) => (
              <li key={stage.label} className="relative flex gap-4 pb-5 last:pb-0">
                {idx < PIPELINE_STAGES.length - 1 && (
                  <span className="absolute left-3 top-7 h-full w-px bg-border" aria-hidden />
                )}
                <span className="relative z-10 mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-brand-600 bg-brand-600 text-white">
                  <span className="text-[10px] font-semibold">{idx + 1}</span>
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-text">{stage.label}</p>
                  <p className="mt-0.5 text-xs text-text-muted">{stage.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </motion.section>
  );
}

const FAQ_ITEMS = [
  {
    q: "What does Voice Versa do end-to-end?",
    a: "Voice Versa ingests videos, transcribes speech, translates script-aware text, generates dubbed audio, and exports localized media and subtitles."
  },
  {
    q: "What technologies power this project?",
    a: "The platform uses React and Expo clients, a FastAPI + Celery backend, Whisper for transcription, and XTTS/Google TTS for dubbing."
  },
  {
    q: "Can I monitor processing stages?",
    a: "Yes. Jobs expose progress updates through each stage so users can see where work is happening."
  },
  {
    q: "Are both web and mobile supported?",
    a: "Yes. Voice Versa ships with both web and mobile experiences sharing the same backend APIs."
  }
];

function FAQ({ reduced }: { reduced: boolean }) {
  return (
    <motion.section
      className="py-16 md:py-24"
      variants={inViewSectionVariants(reduced)}
      initial="hidden"
      whileInView="visible"
      viewport={inViewViewport}
    >
      <div className="mx-auto max-w-3xl px-4 md:px-6">
        <SectionHeading eyebrow="FAQ" title="Answers to common project questions." />
        <div className="mt-8 space-y-3">
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.q}
              className="group rounded-2xl border border-border bg-surface/90 px-5 py-4 shadow-card open:shadow-card-hover"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-text">
                <span>{item.q}</span>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-4 w-4 flex-shrink-0 text-text-muted transition-transform group-open:rotate-180"
                >
                  <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <p className="mt-3 text-sm text-text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </motion.section>
  );
}

function FinalCTA({ reduced }: { reduced: boolean }) {
  return (
    <motion.section
      className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24"
      variants={inViewSectionVariants(reduced)}
      initial="hidden"
      whileInView="visible"
      viewport={inViewViewport}
    >
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-accent p-10 text-white shadow-card-hover md:p-14">
        <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <h2 className="font-display max-w-2xl text-3xl font-extrabold tracking-tight md:text-4xl">
          Start localizing with Voice Versa.
        </h2>
        <p className="mt-3 max-w-xl text-base text-white/85">
          Upload a sample, choose a target language, and watch the pipeline build your localized output in minutes.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link to="/register">
            <Button size="lg" className="!bg-white !text-brand-800 hover:!bg-brand-50">
              Create your account
            </Button>
          </Link>
          <Link to="/auth">
            <Button size="lg" variant="ghost" className="!text-white hover:!bg-white/10">
              Sign in
            </Button>
          </Link>
        </div>
      </div>
    </motion.section>
  );
}

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "center" | "left";
}

function SectionHeading({ eyebrow, title, description, align = "center" }: SectionHeadingProps) {
  return (
    <div className={`mx-auto max-w-2xl ${align === "center" ? "text-center" : "text-left"}`}>
      <p className="section-title text-brand-700 dark:text-brand-300">{eyebrow}</p>
      <h2 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-text md:text-4xl">{title}</h2>
      {description && <p className="mt-3 text-base text-text-muted">{description}</p>}
    </div>
  );
}
