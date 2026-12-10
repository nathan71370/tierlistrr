import type { OidcConfig } from "./config";

export type Discovery = { tokenEndpoint: string; endSessionEndpoint: string | null };

const TTL_MS = 60 * 60 * 1000;
let cached: { at: number; url: string; value: Discovery } | null = null;

/** The provider's endpoints, kept for an hour. Null when it cannot be read. */
export async function getDiscovery(config: OidcConfig): Promise<Discovery | null> {
  if (cached && cached.url === config.discoveryUrl && Date.now() - cached.at < TTL_MS) return cached.value;
  try {
    const response = await fetch(config.discoveryUrl, {
      headers: { accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const doc = (await response.json()) as Record<string, unknown>;
    if (typeof doc.token_endpoint !== "string") return null;
    const value: Discovery = {
      tokenEndpoint: doc.token_endpoint,
      endSessionEndpoint: typeof doc.end_session_endpoint === "string" ? doc.end_session_endpoint : null,
    };
    cached = { at: Date.now(), url: config.discoveryUrl, value };
    return value;
  } catch {
    return null;
  }
}
