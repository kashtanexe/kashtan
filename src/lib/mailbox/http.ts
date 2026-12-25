import { ReconnectNeeded, type TokenSet } from "./types";

const TIMEOUT_MS = 20_000;
const MAX_WAIT_S = 20;

/** JSON call with one retry when the provider is busy. Returns null for "not found". */
export async function callApi<T>(url: string, accessToken: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T | null> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: init.method ?? "GET",
      headers: { Authorization: `Bearer ${accessToken}`, ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (res.ok) return res.status === 204 ? null : ((await res.json()) as T);
    if (res.status === 404) return null;
    if (res.status === 401) throw new ReconnectNeeded("access refused");
    if ((res.status === 429 || res.status >= 500) && attempt === 0) {
      const wait = Math.min(Number(res.headers.get("retry-after")) || 2, MAX_WAIT_S);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    throw new Error(`mail provider answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
}

export async function requestToken(url: string, fields: Record<string, string>): Promise<TokenSet> {
  const res = await fetch(url, { method: "POST", body: new URLSearchParams(fields), signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error?: string };
  if (res.ok && json.access_token) return { accessToken: json.access_token, refreshToken: json.refresh_token ?? null };
  if (json.error === "invalid_grant" || json.error === "interaction_required") throw new ReconnectNeeded(json.error);
  throw new Error(`token request failed: ${res.status} ${json.error ?? ""}`);
}
