import { useState } from "react";
import { callInviteUrl } from "../../lib/callInvite";
import { Button } from "../ui/Button";

export function InviteLink({ roomCode, compact = false }: { roomCode: string; compact?: boolean }) {
  const url = callInviteUrl(roomCode);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    if (typeof navigator.share !== "function") {
      await copy();
      return;
    }
    try {
      await navigator.share({ title: "Join my Voice Versa call", url, text: "Join my live call" });
    } catch {
      // User cancelled share sheet.
    }
  };

  return (
    <div className={compact ? "flex min-w-0 items-center gap-2" : "space-y-2"}>
      {!compact ? (
        <p className="text-sm font-medium text-text">Invite link — send this to the other person</p>
      ) : null}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <input
          readOnly
          value={url}
          aria-label="Call invite link"
          className="h-10 min-w-0 flex-1 truncate rounded-xl border border-border bg-surface px-3 text-xs text-text"
          onFocus={(event) => event.currentTarget.select()}
        />
        <Button type="button" size="sm" variant="secondary" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy link"}
        </Button>
        {typeof navigator !== "undefined" && typeof navigator.share === "function" ? (
          <Button type="button" size="sm" onClick={() => void share()}>
            Share
          </Button>
        ) : null}
      </div>
    </div>
  );
}
