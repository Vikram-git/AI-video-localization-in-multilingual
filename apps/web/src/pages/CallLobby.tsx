import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { languages } from "@linguavid/shared";

import { createCallRoom, joinCallRoom, persistCallJoin } from "../api/call";
import { apiErrorMessage } from "../api/client";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { Select } from "../components/ui/Select";
import { parseInviteCode } from "../lib/callInvite";
import { useAuthStore } from "../stores/authStore";

export default function CallLobbyPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const defaultName = user?.name || user?.email || "";

  const [displayName, setDisplayName] = useState(defaultName || "Participant");
  const [subtitleLang, setSubtitleLang] = useState("English");
  const [invite, setInvite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedCode = useMemo(() => parseInviteCode(invite), [invite]);
  const canJoin = parsedCode.length >= 6 && displayName.trim().length > 0 && !loading;

  const enterRoom = async (roomCode: string) => {
    const joined = await joinCallRoom(roomCode, displayName.trim(), subtitleLang);
    persistCallJoin({
      room_id: joined.room_id,
      room_code: joined.room_code,
      participant_id: joined.participant_id,
      token: joined.token,
      display_name: displayName.trim(),
      subtitle_lang: subtitleLang,
    });
    navigate(`/call/${joined.room_id}`);
  };

  const startCall = async () => {
    setError(null);
    setLoading(true);
    try {
      const room = await createCallRoom();
      await enterRoom(room.room_code);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not start a new call."));
    } finally {
      setLoading(false);
    }
  };

  const joinExisting = async () => {
    setError(null);
    setLoading(true);
    try {
      await enterRoom(parsedCode);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not join. Check the link or room code."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-shell">
      <Card className="mx-auto max-w-2xl">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-text">Live Call</h1>
          <p className="mt-1 text-sm text-text-muted">
            Start a new call to get a unique invite link. Send that link so the other person can join.
          </p>
        </div>

        <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>Display name</Label>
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
          </div>

          <Button
            size="lg"
            className="w-full"
            onClick={() => void startCall()}
            disabled={loading || !displayName.trim()}
            loading={loading}
          >
            Start a new call
          </Button>

          <div className="relative py-1 text-center text-xs uppercase tracking-wide text-text-muted">
            <span className="bg-surface px-2">or join with a link</span>
          </div>

          <div>
            <Label>Invite link or room code</Label>
            <div className="mt-1 flex flex-col gap-3 sm:flex-row">
              <Input
                value={invite}
                onChange={(e) => setInvite(e.target.value)}
                placeholder="Paste the join link or code"
                disabled={loading}
              />
              <Button variant="secondary" onClick={() => void joinExisting()} disabled={!canJoin}>
                Join
              </Button>
            </div>
          </div>

          {error ? (
            <div className="rounded-xl border border-danger-500/30 bg-danger-50 px-3 py-2 text-sm text-danger-600">{error}</div>
          ) : null}

          <p className="text-xs text-text-muted">
            Each new call creates a fresh link like <span className="font-mono">/join/XK92PLQ1</span>. After you start, copy the
            link from the call screen and send it to the other person.
          </p>
        </div>
      </Card>
    </div>
  );
}
