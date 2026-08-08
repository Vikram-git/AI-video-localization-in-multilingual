import { API_BASE_URL } from "./client";

export function rewriteLocalhost(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  try {
    const apiHost = new URL(API_BASE_URL).hostname;
    if (!apiHost || apiHost === "localhost" || apiHost === "127.0.0.1") {
      return url;
    }
    const parsed = new URL(url);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.hostname = apiHost;
      return parsed.toString();
    }
    return url;
  } catch {
    return url ?? undefined;
  }
}
