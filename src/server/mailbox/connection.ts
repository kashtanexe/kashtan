import { createHash, randomBytes } from "node:crypto";
import { encrypt } from "@/lib/crypto";
import { appUrl } from "@/lib/env";
import { oauthProvider } from "@/lib/mailbox";
import { signToken, verifyToken } from "@/lib/tokens";
import { audit } from "@/server/account/audit";
import { getRepo } from "@/server/repo";
import type { ExecProfile, MailboxConnection, MailboxProvider } from "@/types/domain";
import { newLookback } from "./sync";

export const redirectUri = (provider: MailboxProvider) => `${appUrl()}/api/mailbox/${provider}/callback`;

const STATE_SECONDS = 600;

/** The secret stays in the browser's cookie; the provider only sees its fingerprint. */
export function beginConnection(exec: ExecProfile, provider: MailboxProvider): { url: string; verifier: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = signToken({ p: "mailbox", s: exec.id, x: `${provider}:${challenge}` }, STATE_SECONDS);
  return { url: oauthProvider(provider).authUrl({ state, challenge, redirectUri: redirectUri(provider) }), verifier };
}

/** Same person, same browser, same provider as at the start, or nothing is saved. */
export async function finishConnection(exec: ExecProfile, provider: MailboxProvider, input: { code: string; state: string; verifier: string }): Promise<MailboxConnection | null> {
  const state = verifyToken(input.state);
  const challenge = createHash("sha256").update(input.verifier).digest("base64url");
  if (state?.p !== "mailbox" || state.s !== exec.id || state.x !== `${provider}:${challenge}`) return null;

  const oauth = oauthProvider(provider);
  const tokens = await oauth.exchange({ code: input.code, verifier: input.verifier, redirectUri: redirectUri(provider) });
  if (!tokens.refreshToken) return null;
  const email = await oauth.address(tokens.accessToken);
  if (!email) return null;

  const repo = getRepo();
  const previous = await repo.getMailbox(exec.id);
  const refreshToken = encrypt(tokens.refreshToken);
  if (previous && previous.provider === provider && previous.email === email) {
    // Reconnecting the same mailbox carries on where it stopped.
    await repo.updateMailbox(previous.id, { refreshToken, status: "active", lockedUntil: null });
    await audit(exec, "mailbox.connected", email);
    return { ...previous, refreshToken, status: "active", lockedUntil: null };
  }
  const box = await repo.saveMailbox({
    execId: exec.id,
    provider,
    email,
    refreshToken,
    status: "active",
    mode: "auto",
    folderId: null,
    lastSyncAt: null,
    recentIds: [],
    knownContacts: [],
    knownUntil: null,
    lookback: newLookback(),
    lockedUntil: null,
  });
  await audit(exec, "mailbox.connected", email);
  return box;
}

/** Forgets the access at once. Emails already filed stay in the person's FILTR folder. */
export async function disconnectMailbox(exec: ExecProfile): Promise<void> {
  const repo = getRepo();
  const box = await repo.getMailbox(exec.id);
  if (!box) return;
  await repo.deleteMailbox(exec.id);
  await audit(exec, "mailbox.disconnected", box.email);
}
