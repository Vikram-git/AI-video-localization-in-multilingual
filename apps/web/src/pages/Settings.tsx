import { useNavigate } from "react-router-dom";
import { resolveApiBaseUrl } from "../api/endpoints";
import { PageHeader } from "../components/layout/PageHeader";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { useAuthStore } from "../stores/authStore";

export function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const apiBaseUrl = resolveApiBaseUrl();

  const handleLogout = () => {
    logout();
    navigate("/auth");
  };

  return (
    <div className="page-shell">
      <PageHeader
        title="Settings"
        description="Customize your workspace preferences and account."
      />

      <div className="space-y-5">
        <Card>
          <CardHeader
            title="Appearance"
            description="Choose how Voice Versa looks."
          />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-text-muted">
              Toggle between Light and Dark themes for your workspace.
            </div>
            <ThemeToggle />
          </div>
        </Card>

        <Card>
          <CardHeader title="Account" description="Manage your sign-in details." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" value={user?.email ?? "-"} />
            <Field label="Name" value={user?.name ?? "-"} />
          </div>
          <div className="mt-5 flex justify-end">
            <Button variant="secondary" onClick={handleLogout}>
              Sign out
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader title="About" description="Build and runtime details." />
          <div className="space-y-3 text-sm">
            <Row label="Application" value="Voice Versa Web" />
            <Row label="API URL" value={apiBaseUrl} />
            <Row
              label="Build mode"
              value={
                <Badge variant={import.meta.env.PROD ? "success" : "info"} dot>
                  {import.meta.env.PROD ? "Production" : "Development"}
                </Badge>
              }
            />
          </div>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-muted px-3.5 py-2.5">
      <p className="text-xs uppercase tracking-wide text-text-muted">{label}</p>
      <p className="mt-1 truncate text-sm font-medium text-text">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-text-muted">{label}</span>
      <span className="text-text">{value}</span>
    </div>
  );
}
