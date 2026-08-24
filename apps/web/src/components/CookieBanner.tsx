import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/useI18n";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";

const KEY = "vv_cookie_consent";

export function CookieBanner() {
  const t = useI18n((s) => s.t);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(!localStorage.getItem(KEY));
  }, []);

  if (!visible) return null;

  const choose = (value: "all" | "essential") => {
    localStorage.setItem(KEY, value);
    setVisible(false);
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 p-4">
      <Card className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text">
          {t("legal.cookieBody")}{" "}
          <Link to="/legal/cookies" className="text-brand-600 hover:underline">
            {t("legal.cookies")}
          </Link>
        </p>
        <div className="flex flex-shrink-0 gap-2">
          <Button size="sm" variant="secondary" onClick={() => choose("essential")}>
            {t("legal.reject")}
          </Button>
          <Button size="sm" onClick={() => choose("all")}>
            {t("legal.accept")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
