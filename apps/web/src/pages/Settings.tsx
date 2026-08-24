import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { deleteMyAccount, exportMyData, updateMe } from "../api/auth";
import { resolveApiBaseUrl } from "../api/endpoints";
import { PageHeader } from "../components/layout/PageHeader";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { Select } from "../components/ui/Select";
import { Switch } from "../components/ui/Switch";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { UI_LOCALES } from "../i18n";
import { useI18n } from "../i18n/useI18n";
import { useAuthStore } from "../stores/authStore";

export function SettingsPage() {
  const t = useI18n((s) => s.t);
  const locale = useI18n((s) => s.locale);
  const setLocale = useI18n((s) => s.setLocale);
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const apiBaseUrl = resolveApiBaseUrl();
  const [doNotTrain, setDoNotTrain] = useState(user?.do_not_train ?? true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDoNotTrain(user?.do_not_train ?? true);
  }, [user?.do_not_train]);

  const handleLogout = () => {
    logout();
    navigate("/auth");
  };

  const persistLocale = async (next: typeof locale) => {
    setLocale(next);
    if (!token || !user) return;
    const updated = await updateMe({ locale: next });
    setAuth(token, updated);
  };

  const persistPrivacy = async (value: boolean) => {
    setDoNotTrain(value);
    if (!token) return;
    const updated = await updateMe({ do_not_train: value });
    setAuth(token, updated);
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      const data = await exportMyData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "voice-versa-export.json";
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t("settings.deleteConfirm"))) return;
    await deleteMyAccount();
    handleLogout();
  };

  return (
    <div className="page-shell">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />

      <div className="space-y-5">
        <Card>
          <CardHeader title={t("settings.appearance")} description={t("settings.appearanceHint")} />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-text-muted">{t("settings.appearanceHint")}</div>
            <ThemeToggle />
          </div>
        </Card>

        <Card>
          <CardHeader title={t("settings.language")} description={t("settings.languageHint")} />
          <Select value={locale} onChange={(e) => void persistLocale(e.target.value as typeof locale)}>
            {UI_LOCALES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.native}
              </option>
            ))}
          </Select>
        </Card>

        <Card>
          <CardHeader title={t("settings.account")} description="Manage your sign-in details." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" value={user?.email ?? "-"} />
            <Field label="Name" value={user?.name ?? "-"} />
          </div>
          <div className="mt-5 flex justify-end">
            <Button variant="secondary" onClick={handleLogout}>
              {t("settings.signOut")}
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader title={t("settings.plan")} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge variant="info" dot>
              {(user?.plan ?? "free").toUpperCase()}
            </Badge>
            <p className="text-sm text-text-muted">
              {t("settings.minutes", {
                used: Math.round(user?.minutes_used_month ?? 0),
                quota: user?.minutes_quota ?? 3
              })}
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader title={t("settings.privacy")} />
          <Switch
            checked={doNotTrain}
            onChange={(value) => void persistPrivacy(value)}
            label={t("settings.doNotTrain")}
            description={t("settings.doNotTrainHint")}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void handleExport()} loading={busy}>
              {t("settings.export")}
            </Button>
            <Button variant="danger" size="sm" onClick={() => void handleDelete()}>
              {t("settings.delete")}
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
    <div className="flex items-start justify-between gap-3">
      <span className="text-text-muted">{label}</span>
      <span className="text-right text-text">{value}</span>
    </div>
  );
}
