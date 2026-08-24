export function parseInviteCode(raw: string): string {
  const value = raw.trim();
  const fromPath = value.match(/\/join\/([A-Za-z0-9]{6,16})/i);
  if (fromPath) return fromPath[1].toUpperCase();
  return value.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function callInviteUrl(roomCode: string): string {
  return `${window.location.origin}/join/${roomCode.toUpperCase()}`;
}
