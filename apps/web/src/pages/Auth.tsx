import { FormEvent, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { login, getPublicConfig } from "../api/auth";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { DEMO_CREDENTIALS } from "../constants/demo";
import { authCardVariants, mainPageVariants, staggerContainer, staggerItem } from "../motion/variants";
import { useAuthStore } from "../stores/authStore";

export function AuthPage() {
  const reduced = useReducedMotion() ?? false;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [demoEnabled, setDemoEnabled] = useState(import.meta.env.DEV);
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();

  useEffect(() => {
    void getPublicConfig()
      .then((config) => setDemoEnabled(Boolean(config.demo_mode)))
      .catch(() => setDemoEnabled(import.meta.env.DEV));
  }, []);

  const signIn = async (nextEmail: string, nextPassword: string) => {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const data = await login(nextEmail, nextPassword);
      setAuth(data.access_token, data.user, data.refresh_token);
      navigate("/dashboard");
    } catch {
      setErrorMessage("Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    await signIn(email, password);
  };

  const fillDemoAndSignIn = async () => {
    setEmail(DEMO_CREDENTIALS.email);
    setPassword(DEMO_CREDENTIALS.password);
    await signIn(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
  };

  const features = [
    "Live job progress and stage tracking",
    "30+ target languages with native scripts",
    "Time-aligned dubbing and burned-in subtitles"
  ];

  return (
    <motion.main
      className="mx-auto grid min-h-[calc(100vh-8rem)] w-full max-w-5xl items-center px-4 py-10 md:grid-cols-[1fr_minmax(0,400px)] md:gap-12 md:px-6"
      variants={mainPageVariants(reduced)}
      initial="hidden"
      animate="visible"
    >
      <motion.section
        className="hidden md:block"
        variants={staggerContainer(reduced)}
        initial="hidden"
        animate="visible"
      >
        <motion.p variants={staggerItem(reduced)} className="section-title">
          Welcome back
        </motion.p>
        <motion.h1
          variants={staggerItem(reduced)}
          className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-text"
        >
          Localize your videos with studio-quality dubbing.
        </motion.h1>
        <motion.p variants={staggerItem(reduced)} className="mt-4 max-w-md text-base text-text-muted">
          Sign in to upload videos, watch live progress as our AI pipeline transcribes, translates, and dubs them, and
          download your localized output in minutes with Voice Versa.
        </motion.p>

        <ul className="mt-8 space-y-3">
          {features.map((feature) => (
            <motion.li key={feature} variants={staggerItem(reduced)} className="flex items-start gap-3 text-sm text-text">
              <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-3 w-3">
                  <path d="M5 10l3.5 3.5L15 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              {feature}
            </motion.li>
          ))}
        </ul>
      </motion.section>

      <motion.div
        variants={authCardVariants(reduced)}
        initial="hidden"
        animate="visible"
        transition={reduced ? undefined : { delay: 0.1 }}
        className="min-w-0"
      >
        <Card className="w-full">
          <h2 className="text-xl font-semibold text-text">Sign in</h2>
          <p className="mt-1 text-sm text-text-muted">Enter your credentials to access your workspace.</p>

          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {errorMessage && (
              <div className="rounded-lg border border-danger-500/30 bg-danger-50 px-3 py-2 text-sm text-danger-600 dark:bg-danger-500/10">
                {errorMessage}
              </div>
            )}

            <Button type="submit" className="w-full" loading={submitting}>
              {submitting ? "Signing in..." : "Sign in"}
            </Button>

            {demoEnabled && (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled={submitting}
                onClick={fillDemoAndSignIn}
              >
                Auto-fill demo
              </Button>
            )}
          </form>

          {demoEnabled && (
            <p className="mt-3 text-center text-xs text-text-muted">
              Demo: {DEMO_CREDENTIALS.email} / {DEMO_CREDENTIALS.password}
            </p>
          )}

          <div className="mt-5 text-center text-sm text-text-muted">
            New here?{" "}
            <Link to="/register" className="font-medium text-brand-600 hover:text-brand-700">
              Create an account
            </Link>
          </div>
        </Card>
      </motion.div>
    </motion.main>
  );
}
