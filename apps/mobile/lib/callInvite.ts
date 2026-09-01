import { API_BASE_URL } from "../api/client";

export function parseInviteCode(raw: string): string {
  const value = raw.trim();
  const fromPath = value.match(/(?:\/join\/|join\/)([A-Za-z0-9]{6,16})/i);
  if (fromPath) return fromPath[1].toUpperCase();
  return value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function mobileInviteLinks(roomCode: string) {
  const code = roomCode.toUpperCase();
  const appLink = `voxshift://join/${code}`;
  let webLink = appLink;
  try {
    const host = new URL(API_BASE_URL).hostname;
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      webLink = `http://${host}:5173/join/${code}`;
    }
  } catch {
    // keep app link
  }
  return { code, appLink, webLink };
}

export function shareMessage(roomCode: string) {
  const { code, appLink, webLink } = mobileInviteLinks(roomCode);
  const lines = [`Join my Voice Versa call`, `Room code: ${code}`];
  if (webLink !== appLink) lines.push(webLink);
  lines.push(`App: ${appLink}`);
  return lines.join("\n");
}
