/** Resolve API/WS bases so tunnel and LAN hosts use same-origin (Vite proxy). */

function isLocalHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  if (typeof window !== "undefined" && !isLocalHost(window.location.hostname)) {
    return `${window.location.origin}/api/v1`;
  }
  return configured || "http://localhost:8000/api/v1";
}

export function resolveWsBaseUrl(): string {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  if (typeof window !== "undefined" && !isLocalHost(window.location.hostname)) {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}/api/v1/ws`;
  }
  return configured || "ws://localhost:8000/api/v1/ws";
}
