import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { languages } from "@linguavid/shared";

import { api } from "../api/client";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { Label } from "../components/ui/Label";
import { Select } from "../components/ui/Select";
import { useAuthStore } from "../stores/authStore";

type CallJoinState = {
  room_id: string;
  room_code: string;
  participant_id: string;
  token: string;
  display_name: string;
  subtitle_lang: string;
};

export default function CallLobbyPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const defaultName = user?.name || user?.email || "";

  const [displayName, setDisplayName] = useState(defaultName || "Participant");
  const [subtitleLang, setSubtitleLang] = useState("English");
  const [roomCode, setRoomCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canJoin = roomCode.trim().length >= 4 && displayName.trim().length > 0 && !loading;

  const callCreate = async () => {
    setError(null);
    setLoading(true);
    try {
      const createRes = await api.post("/call/rooms");
      const { room_id, room_code } = createRes.data as { room_id: string; room_code: string };

      const joinRes = await api.post(`/call/rooms/${room_code}/join`, {
        display_name: displayName,
        subtitle_lang: subtitleLang
      });

      const {
        participant_id,
        token,
        room_id: joinedRoomId,
        room_code: joinedRoomCode
      } = joinRes.data as {
        participant_id: string;
        token: string;
        room_id: string;
        room_code: string;
      };

      const state: CallJoinState = {
        room_id: joinedRoomId,
        room_code: joinedRoomCode,
        participant_id,
        token,
        display_name: displayName,
        subtitle_lang: subtitleLang
      };
      sessionStorage.setItem(`call_join:${joinedRoomId}`, JSON.stringify(state));
      navigate(`/call/${joinedRoomId}`);
    } catch (e: any) {
      setError(e?.message || "Failed to create/join call room.");
    } finally {
      setLoading(false);
    }
  };

  const callJoin = async () => {
    setError(null);
    setLoading(true);
    try {
      const code = roomCode.trim().toUpperCase();
      const joinRes = await api.post(`/call/rooms/${code}/join`, {
        display_name: displayName,
        subtitle_lang: subtitleLang
      });

      const {
        participant_id,
        token,
        room_id: joinedRoomId,
        room_code: joinedRoomCode
      } = joinRes.data as {
        participant_id: string;
        token: string;
        room_id: string;
        room_code: string;
      };

      const state: CallJoinState = {
        room_id: joinedRoomId,
        room_code: joinedRoomCode,
        participant_id,
        token,
        display_name: displayName,
        subtitle_lang: subtitleLang
      };

      sessionStorage.setItem(`call_join:${joinedRoomId}`, JSON.stringify(state));
      navigate(`/call/${joinedRoomId}`);
    } catch (e: any) {
      setError(e?.message || "Failed to join room. Check the room code and your login.");
    } finally {
      setLoading(false);
    }
  };

  const codeHint = useMemo(() => "8 chars (example: XK92PLQ1)", []);

  return (
    <div className="page-shell">
      <Card className="mx-auto max-w-2xl">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold text-text">Live Call</h1>
          <p className="mt-1 text-sm text-text-muted">Create a room or join with a room code. Subtitles are generated live.</p>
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
                {languages.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>Room code</Label>
              <Input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                placeholder={codeHint}
                disabled={loading}
              />
            </div>
            <div className="flex items-end gap-3">
              <Button variant="primary" onClick={() => void callJoin()} disabled={!canJoin}>
                Join
              </Button>
              <Button variant="secondary" onClick={() => void callCreate()} disabled={loading}>
                Create room
              </Button>
            </div>
          </div>

          {error ? <div className="rounded-xl border border-danger-500/30 bg-danger-50 px-3 py-2 text-sm text-danger-600">{error}</div> : null}

          <div className="text-xs text-text-muted">
            Tip: share the room code with your friends. When you join, your speech is transcribed and translated into each participant’s chosen subtitle language.
          </div>
        </div>
      </Card>
    </div>
  );
}

