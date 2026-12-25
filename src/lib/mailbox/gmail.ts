import { getEnv } from "@/lib/env";
import { htmlToText } from "@/lib/text";
import { callApi, requestToken } from "./http";
import { FOLDER_NAME, type MailClient, type MailMeta, type OAuthProvider } from "./types";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const SCOPE = "https://www.googleapis.com/auth/gmail.modify";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const HEADERS = ["From", "Subject", "List-Id", "List-Unsubscribe", "Precedence", "Auto-Submitted", "X-Autoreply", "X-Auto-Response-Suppress"];

interface Part {
  mimeType?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string };
  parts?: Part[];
}
interface GmailMessage {
  id: string;
  internalDate: string;
  payload?: Part;
}

const app = () => {
  const e = getEnv();
  return { client_id: e.GOOGLE_CLIENT_ID!, client_secret: e.GOOGLE_CLIENT_SECRET! };
};
const seconds = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

export const gmail: OAuthProvider = {
  authUrl: ({ state, challenge, redirectUri }) =>
    `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
      client_id: app().client_id,
      response_type: "code",
      redirect_uri: redirectUri,
      scope: SCOPE,
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
      access_type: "offline",
      prompt: "consent select_account",
    })}`,
  exchange: ({ code, verifier, redirectUri }) => requestToken(TOKEN_URL, { ...app(), grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri }),
  refresh: (refreshToken) => requestToken(TOKEN_URL, { ...app(), grant_type: "refresh_token", refresh_token: refreshToken }),
  async address(accessToken) {
    const profile = await callApi<{ emailAddress: string }>(`${API}/profile`, accessToken);
    return (profile?.emailAddress ?? "").toLowerCase();
  },
  client: (accessToken) => gmailClient(accessToken),
};

/** `"Marie Dupont" <marie@vendor.com>` */
export function parseFrom(value: string): { email: string; name: string } {
  const match = /^\s*"?(.*?)"?\s*<([^<>\s]+@[^<>\s]+)>\s*$/.exec(value);
  if (match) return { name: match[1]!.trim(), email: match[2]!.toLowerCase() };
  return { name: "", email: value.trim().toLowerCase() };
}

function findPart(part: Part | undefined, mimeType: string): string | null {
  if (!part) return null;
  if (part.mimeType === mimeType && part.body?.data) return Buffer.from(part.body.data, "base64url").toString("utf8");
  for (const child of part.parts ?? []) {
    const found = findPart(child, mimeType);
    if (found) return found;
  }
  return null;
}

function gmailClient(token: string): MailClient {
  const get = <T>(path: string, params: string[][]) => callApi<T>(`${API}${path}?${new URLSearchParams(params)}`, token);
  const meta = async (id: string): Promise<MailMeta | null> => {
    const m = await get<GmailMessage>(`/messages/${encodeURIComponent(id)}`, [["format", "metadata"], ...HEADERS.map((h) => ["metadataHeaders", h])]);
    if (!m) return null;
    const headers = (m.payload?.headers ?? []).map((h) => ({ Name: h.name, Value: h.value }));
    const header = (name: string) => headers.find((h) => h.Name.toLowerCase() === name)?.Value ?? "";
    const from = parseFrom(header("from"));
    return { id: m.id, fromEmail: from.email, fromName: from.name, subject: header("subject"), receivedAt: new Date(Number(m.internalDate)).toISOString(), headers };
  };
  return {
    async listInbox({ since, until, cursor }) {
      const q = `in:inbox after:${seconds(since)}${until ? ` before:${seconds(until)}` : ""}`;
      const page = await get<{ messages?: { id: string }[]; nextPageToken?: string }>("/messages", [["q", q], ["maxResults", "50"], ...(cursor ? [["pageToken", cursor]] : [])]);
      const messages: MailMeta[] = [];
      const ids = (page?.messages ?? []).map((m) => m.id);
      for (let i = 0; i < ids.length; i += 10) for (const m of await Promise.all(ids.slice(i, i + 10).map(meta))) if (m) messages.push(m);
      return { messages, next: page?.nextPageToken ?? null };
    },
    async readText(id) {
      const m = await get<GmailMessage>(`/messages/${encodeURIComponent(id)}`, [["format", "full"]]);
      return findPart(m?.payload, "text/plain") ?? htmlToText(findPart(m?.payload, "text/html") ?? "");
    },
    async hasWrittenTo(key) {
      const page = await get<{ messages?: unknown[] }>("/messages", [["q", `in:sent {to:${key} cc:${key}}`], ["maxResults", "1"]]);
      return (page?.messages ?? []).length > 0;
    },
    async ensureFolder() {
      const { labels = [] } = (await get<{ labels?: { id: string; name: string }[] }>("/labels", [])) ?? {};
      const existing = labels.find((l) => l.name === FOLDER_NAME);
      if (existing) return existing.id;
      const created = await callApi<{ id: string }>(`${API}/labels`, token, { method: "POST", body: { name: FOLDER_NAME } });
      return created!.id;
    },
    async move(id, folderId) {
      await callApi(`${API}/messages/${encodeURIComponent(id)}/modify`, token, { method: "POST", body: { addLabelIds: [folderId], removeLabelIds: ["INBOX"] } });
    },
  };
}
