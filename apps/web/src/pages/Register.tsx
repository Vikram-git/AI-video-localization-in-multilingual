import { FormEvent, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../api/auth";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { authCardVariants, mainPageVariants, staggerContainer, staggerItem } from "../motion/variants";
import { useAuthStore } from "../stores/authStore";
import { useI18n } from "../i18n/useI18n";

export function RegisterPage() {
  const reduced = useReducedMotion() ?? false;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const setAuth = useAuthStore((s) => s.setAuth);
  const navigate = useNavigate();

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const data = await register(email, password, name || undefined, {
        accepted_terms: acceptedTerms,
        locale: useI18n.getState().locale
      });
      setAuth(data.access_token, data.user, data.refresh_token);
      navigate("/upload");
    } catch {
      setErrorMessage("Unable to create account. Try a different email.");
    } finally {
      setSubmitting(false);
    }
  };

  const features = [
    "Private workspace and job history",
    "Automatic subtitles, dubbing, and downloads",
    "Watch jobs render with live stage tracking"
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
          Get started
        </motion.p>
        <motion.h1
          variants={staggerItem(reduced)}
          className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-text"
        >
          Create your Voice Versa workspace.
        </motion.h1>
        <motion.p variants={staggerItem(reduced)} className="mt-4 max-w-md text-base text-text-muted">
          Start localizing videos into 30+ languages using one streamlined pipeline. No setup, no credit card required to
          get started.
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
          <h2 className="text-xl font-semibold text-text">Create account</h2>
          <p className="mt-1 text-sm text-text-muted">It only takes a minute.</p>

          <form className="mt-6 space-y-4" onSubmit={onSubmit}>
            <div>
              <Label htmlFor="name">Name (optional)</Label>
              <Input
                id="name"
                type="text"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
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
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
            </div>

            <div className="flex items-start gap-2 text-sm text-text">
              <input
                id="terms"
                type="checkbox"
                className="mt-1"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                required
              />
              <label htmlFor="terms">
                I agree to the{" "}
                <Link to="/legal/terms" className="text-brand-600 hover:underline">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link to="/legal/privacy" className="text-brand-600 hover:underline">
                  Privacy Policy
                </Link>
              </label>
            </div>

            {errorMessage && (
              <div className="rounded-lg border border-danger-500/30 bg-danger-50 px-3 py-2 text-sm text-danger-600 dark:bg-danger-500/10">
                {errorMessage}
              </div>
            )}

            <Button type="submit" className="w-full" loading={submitting} disabled={!acceptedTerms}>
              {submitting ? "Creating account..." : "Create account"}
            </Button>
          </form>

          <div className="mt-5 text-center text-sm text-text-muted">
            Already have an account?{" "}
            <Link to="/auth" className="font-medium text-brand-600 hover:text-brand-700">
              Sign in
            </Link>
          </div>
        </Card>
      </motion.div>
    </motion.main>
  );
}
