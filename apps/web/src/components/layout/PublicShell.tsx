import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "../ui/Button";
import { ThemeToggle } from "../ui/ThemeToggle";
import { BrandMark } from "./AppShell";
import { useI18n } from "../../i18n/useI18n";

interface Props {
  children: ReactNode;
}

export function PublicShell({ children }: Props) {
  const t = useI18n((s) => s.t);
  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
          <Link to="/" className="focus-ring rounded-md">
            <BrandMark />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle className="hidden sm:flex" />
            <Link
              to="/auth"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-text-muted transition hover:text-text focus-ring"
            >
              {t("nav.signIn")}
            </Link>
            <Link to="/register">
              <Button size="sm">{t("nav.getStarted")}</Button>
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-text-muted md:flex-row md:px-6">
          <span>&copy; {new Date().getFullYear()} Voice Versa &middot; Voices that travel.</span>
          <span className="flex flex-wrap items-center gap-4">
            <Link to="/pricing" className="hover:text-text">
              Pricing
            </Link>
            <Link to="/legal/terms" className="hover:text-text">
              Terms
            </Link>
            <Link to="/legal/privacy" className="hover:text-text">
              Privacy
            </Link>
            <Link to="/legal/dpa" className="hover:text-text">
              DPA
            </Link>
            <Link to="/auth" className="hover:text-text">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-text">
              Create account
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
