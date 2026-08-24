import type { FC, JSX, ReactNode } from "react";
import { useEffect } from "react";
import type { RouteProps } from "react-router-dom";
import { Navigate, Route as RouterRoute, Routes as RouterRoutes, useParams } from "react-router-dom";

/** Narrow JSX typing mismatch between react-router-dom and @types/react in this workspace. */
const Routes = RouterRoutes as FC<{ children?: ReactNode }>;
const Route = RouterRoute as FC<RouteProps>;
import { AppShell } from "./components/layout/AppShell";
import { PublicShell } from "./components/layout/PublicShell";
import { useApplyTheme } from "./hooks/useApplyTheme";
import { AuthPage } from "./pages/Auth";
import { DashboardPage } from "./pages/Dashboard";
import { HomePage } from "./pages/Home";
import { JobDetailPage } from "./pages/JobDetail";
import { LandingPage } from "./pages/Landing";
import CallRoomPage from "./pages/CallRoom";
import CallLobbyPage from "./pages/CallLobby";
import CallJoinPage from "./pages/CallJoin";
import { CookieBanner } from "./components/CookieBanner";
import { AcceptableUsePage, CookiesPage, DpaPage, PrivacyPage, TermsPage } from "./pages/Legal";
import { PricingPage } from "./pages/Pricing";
import { RegisterPage } from "./pages/Register";
import { SettingsPage } from "./pages/Settings";
import { applyDocumentLocale, readStoredLocale } from "./i18n";
import { useAuthStore } from "./stores/authStore";

function CallRoomGate({ children }: { children: JSX.Element }) {
  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthStore((s) => s.hydrated);
  const { roomId } = useParams();
  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-sm text-text-muted">
        Restoring session…
      </div>
    );
  }
  const hasJoin = Boolean(roomId && sessionStorage.getItem(`call_join:${roomId}`));
  if (!token && !hasJoin) return <Navigate to="/" replace />;
  if (token) return <AppShell>{children}</AppShell>;
  return children;
}

function ProtectedRoute({ children }: { children: JSX.Element }) {
  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthStore((s) => s.hydrated);
  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-sm text-text-muted">
        Restoring session…
      </div>
    );
  }
  if (!token) return <Navigate to="/auth" replace />;
  return <AppShell>{children}</AppShell>;
}

function PublicRoute({ children }: { children: JSX.Element }) {
  return <PublicShell>{children}</PublicShell>;
}

function LandingGate() {
  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthStore((s) => s.hydrated);
  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-sm text-text-muted">
        Restoring session…
      </div>
    );
  }
  if (token) return <Navigate to="/dashboard" replace />;
  return (
    <PublicShell>
      <LandingPage />
    </PublicShell>
  );
}

export default function App() {
  useApplyTheme();
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    try {
      applyDocumentLocale(readStoredLocale());
    } catch {
      applyDocumentLocale("en");
    }
    void hydrate();
  }, [hydrate]);

  return (
    <>
    <Routes>
      <Route path="/" element={<LandingGate />} />
      <Route
        path="/pricing"
        element={
          <PublicRoute>
            <PricingPage />
          </PublicRoute>
        }
      />
      <Route
        path="/legal/terms"
        element={
          <PublicRoute>
            <TermsPage />
          </PublicRoute>
        }
      />
      <Route
        path="/legal/privacy"
        element={
          <PublicRoute>
            <PrivacyPage />
          </PublicRoute>
        }
      />
      <Route
        path="/legal/dpa"
        element={
          <PublicRoute>
            <DpaPage />
          </PublicRoute>
        }
      />
      <Route
        path="/legal/cookies"
        element={
          <PublicRoute>
            <CookiesPage />
          </PublicRoute>
        }
      />
      <Route
        path="/legal/acceptable-use"
        element={
          <PublicRoute>
            <AcceptableUsePage />
          </PublicRoute>
        }
      />
      <Route
        path="/upload"
        element={
          <ProtectedRoute>
            <HomePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/auth"
        element={
          <PublicRoute>
            <AuthPage />
          </PublicRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicRoute>
            <RegisterPage />
          </PublicRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/jobs/:id"
        element={
          <ProtectedRoute>
            <JobDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/join/:code"
        element={
          <PublicRoute>
            <CallJoinPage />
          </PublicRoute>
        }
      />
      <Route
        path="/call/:roomId"
        element={
          <CallRoomGate>
            <CallRoomPage />
          </CallRoomGate>
        }
      />
      <Route
        path="/call"
        element={
          <ProtectedRoute>
            <CallLobbyPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
    </Routes>
    <CookieBanner />
    </>
  );
}
