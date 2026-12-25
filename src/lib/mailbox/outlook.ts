import { getEnv } from "@/lib/env";
import type { PostmarkHeader } from "@/lib/email/types";
import { callApi, requestToken } from "./http";
import { FOLDER_NAME, type MailClient, type OAuthProvider } from "./types";

const GRAPH = "https://graph.microsoft.com/v1.0";
const LOGIN = "https://login.microsoftonline.com/organizations";
/** Read and file emails, on behalf of the signed-in person only. No right to send. */
export const OUTLOOK_SCOPES = ["Mail.ReadWrite", "User.Read"];
const SCOPE = ["offline_access", ...OUTLOOK_SCOPES.map((s) => `https://graph.microsoft.com/${s}`)].join(" ");
/** Ids keep their value when an email moves to another folder. */
const STABLE_IDS = 'IdType="ImmutableId"';
const MAX_SENT_PAGES = 20;

interface Recipient {
  emailAddress?: { address?: string; name?: string };
}
interface GraphMessage {
  id: string;
  subject?: string;
  receivedDateTime: string;
  sentDateTime?: string;
  from?: Recipient;
  internetMessageHeaders?: { name: string; value: string }[];
  toRecipients?: Recipient[];
  ccRecipients?: Recipient[];
  body?: { content?: string };
}
interface Page<T> {
  value: T[];
  "@odata.nextLink"?: string;
}

const app = () => {
  const e = getEnv();
  return { client_id: e.MICROSOFT_CLIENT_ID!, client_secret: e.MICROSOFT_CLIENT_SECRET! };
};

const query = (path: string, params: Record<string, string>) => `${GRAPH}${path}?${new URLSearchParams(params)}`;

export const outlook: OAuthProvider = {
  authUrl: ({ state, challenge, redirectUri }) =>
    `${LOGIN}/oauth2/v2.0/authorize?${new URLSearchParams({
      client_id: app().client_id,
      response_type: "code",
      response_mode: "query",
      redirect_uri: redirectUri,
      scope: SCOPE,
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
      prompt: "select_account",
    })}`,
  exchange: ({ code, verifier, redirectUri }) =>
    requestToken(`${LOGIN}/oauth2/v2.0/token`, { ...app(), grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri, scope: SCOPE }),
  refresh: (refreshToken) => requestToken(`${LOGIN}/oauth2/v2.0/token`, { ...app(), grant_type: "refresh_token", refresh_token: refreshToken, scope: SCOPE }),
  async address(accessToken) {
    const me = await callApi<{ mail?: string; userPrincipalName?: string }>(`${GRAPH}/me?$select=mail,userPrincipalName`, accessToken);
    return (me?.mail || me?.userPrincipalName || "").toLowerCase();
  },
  client: (accessToken) => outlookClient(accessToken),
};

/** Where an IT administrator approves FILTR once for the whole company. */
export function outlookAdminConsentUrl(redirectUri: string, state: string): string {
  return `${LOGIN}/v2.0/adminconsent?${new URLSearchParams({ client_id: app().client_id, scope: OUTLOOK_SCOPES.map((s) => `https://graph.microsoft.com/${s}`).join(" "), redirect_uri: redirectUri, state })}`;
}

function outlookClient(token: string): MailClient {
  const get = <T>(url: string, prefer = STABLE_IDS) => {
    // The next page's address comes from the answer: never send the token anywhere else.
    if (!url.startsWith(`${GRAPH}/`)) throw new Error("unexpected page address");
    return callApi<T>(url, token, { headers: { Prefer: prefer } });
  };
  return {
    async listInbox({ since, until, cursor }) {
      const page = await get<Page<GraphMessage>>(
        cursor ??
          query("/me/mailFolders/inbox/messages", {
            $select: "id,subject,receivedDateTime,from,internetMessageHeaders",
            $filter: `receivedDateTime ge ${since}${until ? ` and receivedDateTime lt ${until}` : ""}`,
            $orderby: "receivedDateTime desc",
            $top: "50",
          }),
      );
      return {
        messages: (page?.value ?? []).map((m) => ({
          id: m.id,
          fromEmail: (m.from?.emailAddress?.address ?? "").toLowerCase(),
          fromName: m.from?.emailAddress?.name ?? "",
          subject: m.subject ?? "",
          receivedAt: m.receivedDateTime,
          headers: (m.internetMessageHeaders ?? []).map((h): PostmarkHeader => ({ Name: h.name, Value: h.value })),
        })),
        next: page?.["@odata.nextLink"] ?? null,
      };
    },
    async readText(id) {
      const m = await get<GraphMessage>(query(`/me/messages/${encodeURIComponent(id)}`, { $select: "body" }), `${STABLE_IDS}, outlook.body-content-type="text"`);
      return m?.body?.content ?? "";
    },
    async sentTo(since) {
      const found = new Set<string>();
      let url: string | undefined = query("/me/mailFolders/sentitems/messages", {
        $select: "toRecipients,ccRecipients,sentDateTime",
        $filter: `sentDateTime ge ${since}`,
        $orderby: "sentDateTime desc",
        $top: "500",
      });
      for (let i = 0; url && i < MAX_SENT_PAGES; i++) {
        const page: Page<GraphMessage> | null = await get<Page<GraphMessage>>(url);
        for (const m of page?.value ?? []) for (const r of [...(m.toRecipients ?? []), ...(m.ccRecipients ?? [])]) if (r.emailAddress?.address) found.add(r.emailAddress.address.toLowerCase());
        url = page?.["@odata.nextLink"];
      }
      return [...found];
    },
    async ensureFolder() {
      const existing = await get<Page<{ id: string }>>(query("/me/mailFolders", { $filter: `displayName eq '${FOLDER_NAME}'`, $select: "id" }));
      if (existing?.value[0]) return existing.value[0].id;
      const created = await callApi<{ id: string }>(`${GRAPH}/me/mailFolders`, token, { method: "POST", body: { displayName: FOLDER_NAME }, headers: { Prefer: STABLE_IDS } });
      return created!.id;
    },
    async move(id, folderId) {
      await callApi(`${GRAPH}/me/messages/${encodeURIComponent(id)}/move`, token, { method: "POST", body: { destinationId: folderId }, headers: { Prefer: STABLE_IDS } });
    },
  };
}
