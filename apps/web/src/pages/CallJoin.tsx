import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { languages } from "@linguavid/shared";

import { joinCallRoom, persistCallJoin, previewCallRoom } from "../api/call";
import { apiErrorMessage } from "../api/client";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { Select } from "../components/ui/Select";
import { parseInviteCode } from "../lib/callInvite";
import { useAuthStore } from "../stores/authStore";

export default function CallJoinPage() {
  const { code: rawCode } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const code = parseInviteCode(rawCode || "");

  const [displayName, setDisplayName] = useState(user?.name || user?.email || "");
  const [subtitleLang, setSubtitleLang] = useState("English");
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "ended">("loading");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setStatus("missing");
      return;
    }
    let cancelled = false;
    void previewCallRoom(code)
      .then((preview) => {
        if (cancelled) return;
        setStatus(preview.status === "ended" ? "ended" : "ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("missing");
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  const join = async () => {
    if (!code || !displayName.trim()) return;
    setError(null);
    setLoading(true);
    try {
      const joined = await joinCallRoom(code, displayName.trim(), subtitleLang);
      persistCallJoin({
        room_id: joined.room_id,
        room_code: joined.room_code,
        participant_id: joined.participant_id,
        token: joined.token,
        display_name: displayName.trim(),
        subtitle_lang: subtitleLang,
      });
      navigate(`/call/${joined.room_id}`);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not join this call. Ask for a new link."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-shell">
      <Card className="mx-auto max-w-lg">
        {status === "loading" ? <p className="text-sm text-text-muted">Opening invite…</p> : null}

        {status === "missing" ? (
          <>
            <h1 className="text-2xl font-semibold text-text">Invite not found</h1>
            <p className="mt-2 text-sm text-text-muted">This join link is invalid or has expired. Ask the host to start a new call and send you a fresh link.</p>
            <Link to="/" className="mt-6 inline-block">
              <Button>Back home</Button>
            </Link>
          </>
        ) : null}

        {status === "ended" ? (
          <>
            <h1 className="text-2xl font-semibold text-text">This call has ended</h1>
            <p className="mt-2 text-sm text-text-muted">Ask the host to create a new call. Every call gets a new unique join link.</p>
            <Link to="/" className="mt-6 inline-block">
              <Button>Back home</Button>
            </Link>
          </>
        ) : null}

        {status === "ready" ? (
          <>
            <h1 className="text-2xl font-semibold text-text">Join this call</h1>
            <p className="mt-1 text-sm text-text-muted">
              Room <span className="font-mono font-medium text-text">{code}</span> — enter your name and join. Live subtitles will follow your language.
            </p>
            <div className="mt-6 space-y-4">
              <div>
                <Label>Your name</Label>
                <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} disabled={loading} />
              </div>
              <div>
                <Label>Subtitle language</Label>
                <Select value={subtitleLang} onChange={(e) => setSubtitleLang(e.target.value)} disabled={loading}>
                  {languages.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </Select>
              </div>
              {error ? (
                <div className="rounded-xl border border-danger-500/30 bg-danger-50 px-3 py-2 text-sm text-danger-600">
                  {error}
                </div>
              ) : null}
              <Button
                className="w-full"
                size="lg"
                disabled={!displayName.trim() || loading}
                loading={loading}
                onClick={() => void join()}
              >
                Join call
              </Button>
            </div>
          </>
        ) : null}
      </Card>
    </div>
  );
}
