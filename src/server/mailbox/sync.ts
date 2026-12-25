import { decrypt, encrypt, keyedHash } from "@/lib/crypto";
import { companyNameOf, correspondentKey } from "@/lib/email/address";
import { mailDomains } from "@/lib/env";
import { logger } from "@/lib/logger";
import { oauthProvider } from "@/lib/mailbox";
import { ReconnectNeeded, type MailClient, type MailMeta } from "@/lib/mailbox/types";
import { guessLocale } from "@/server/criteria/document";
import { isSurelyPitch, triageEmail, type TriageResult } from "@/server/intake/is-sales-pitch";
import { checkLoopGuard } from "@/server/intake/loop-guard";
import { createPitch, sendChallenge, SNIPPET_CHARS } from "@/server/pitches/create-pitch";
import { getRepo } from "@/server/repo";
import type { ExecProfile, LookbackState, MailboxConnection, MailboxFind, Pitch } from "@/types/domain";
import { estimateFit } from "./estimate";

const DAY = 86_400_000;
export const LOOKBACK_DAYS = 90;
/** Whoever this person wrote to in two years is not a cold vendor. */
const KNOWN_DAYS = 730;
/** Emails can appear in the mailbox a little after their date. */
const OVERLAP_MS = 10 * 60_000;
const RECENT_IDS = 300;
const MAX_NEW_PAGES = 10;
const MAX_TRIAGED = 200;
const MAX_ESTIMATED = 50;
const LOCK_SECONDS = 300;

export const newLookback = (now = new Date()): LookbackState => ({
  status: "running",
  cursor: null,
  since: new Date(now.getTime() - LOOKBACK_DAYS * DAY).toISOString(),
  until: now.toISOString(),
  read: 0,
  triaged: 0,
  estimated: 0,
});

interface Run {
  box: MailboxConnection;
  exec: ExecProfile;
  client: MailClient;
  known: Set<string>;
  deadline: number;
}

/** One pass over a mailbox: new emails first, then the next part of the 90-day search. */
export async function syncMailbox(box: MailboxConnection, budgetMs = 60_000): Promise<void> {
  const repo = getRepo();
  const exec = await repo.getExec(box.execId);
  if (!exec || box.status !== "active" || !(await repo.lockMailbox(box.id, LOCK_SECONDS))) return;
  try {
    const client = await openMailbox(box);
    const known = await knownContacts(box, client);
    const run: Run = { box, exec, client, known, deadline: Date.now() + budgetMs };
    await handleNewEmails(run);
    await continueLookback(run);
  } catch (err) {
    if (err instanceof ReconnectNeeded) await repo.updateMailbox(box.id, { status: "needs_reconnect" });
    else logger.error("mailbox sync failed", { mailbox: box.id, err: String(err) });
  } finally {
    await repo.updateMailbox(box.id, { lockedUntil: null });
  }
}

/** Signs in with the stored token, and keeps the new one if the provider replaced it. */
async function openMailbox(box: MailboxConnection): Promise<MailClient> {
  const provider = oauthProvider(box.provider);
  const tokens = await provider.refresh(decrypt(box.refreshToken));
  if (tokens.refreshToken) await getRepo().updateMailbox(box.id, { refreshToken: encrypt(tokens.refreshToken) });
  return provider.client(tokens.accessToken);
}

async function knownContacts(box: MailboxConnection, client: MailClient): Promise<Set<string>> {
  const known = new Set(box.knownContacts);
  if (!client.sentTo) return known;
  const now = Date.now();
  const since = box.knownUntil ? new Date(box.knownUntil).getTime() - OVERLAP_MS : now - KNOWN_DAYS * DAY;
  for (const address of await client.sentTo(new Date(since).toISOString())) known.add(keyedHash(correspondentKey(address)));
  await getRepo().updateMailbox(box.id, { knownContacts: [...known], knownUntil: new Date(now).toISOString() });
  return known;
}

/** Colleagues, people already written to, robots and lists are never touched. */
async function mayBeVendor(run: Run, mail: MailMeta): Promise<boolean> {
  const { exec, box, client, known } = run;
  const own = [exec.email, box.email, ...exec.verifiedAddresses].map(correspondentKey);
  const key = correspondentKey(mail.fromEmail);
  if (own.includes(key)) return false;
  const { inbound, from } = mailDomains();
  const guard = checkLoopGuard({ senderEmail: mail.fromEmail, subject: mail.subject, headers: mail.headers, ownDomains: [inbound, from], suppressed: await getRepo().isSuppressed(mail.fromEmail) });
  if (!guard.allowed) return false;
  if (known.has(keyedHash(key))) return false;
  if (client.hasWrittenTo && (await client.hasWrittenTo(key))) {
    known.add(keyedHash(key));
    return false;
  }
  return true;
}

const clean = (text: string) => text.replace(/[ \t\u00a0]+/g, " ").replace(/\s*\n\s*/g, "\n").trim().slice(0, SNIPPET_CHARS);
const companyFrom = (triage: TriageResult, mail: MailMeta) => (triage.via === "claude" && triage.companyName) || companyNameOf(mail.fromEmail);

// --- New emails -------------------------------------------------------------------

async function handleNewEmails(run: Run): Promise<void> {
  const repo = getRepo();
  const { box, client } = run;
  const startedAt = new Date().toISOString();
  const since = new Date(Math.max(new Date(box.lastSyncAt ?? box.lookback.until).getTime() - OVERLAP_MS, new Date(box.lookback.until).getTime())).toISOString();
  const seen = new Set(box.recentIds);
  let cursor: string | null = null;
  for (let page = 0; page < MAX_NEW_PAGES; page++) {
    const { messages, next } = await client.listInbox({ since, cursor });
    for (const mail of messages) {
      if (seen.has(mail.id)) continue;
      seen.add(mail.id);
      try {
        await handleNewEmail(run, mail);
      } catch (err) {
        if (err instanceof ReconnectNeeded) throw err;
        logger.error("mailbox email failed", { mailbox: box.id, err: String(err) });
      }
    }
    cursor = next;
    if (!cursor) break;
  }
  await repo.updateMailbox(box.id, { lastSyncAt: startedAt, recentIds: [...seen].slice(-RECENT_IDS) });
}

async function handleNewEmail(run: Run, mail: MailMeta): Promise<void> {
  const repo = getRepo();
  const { exec, box } = run;
  if (!(await mayBeVendor(run, mail))) return;
  if (await repo.findInboundByProviderId(providerId(mail.id))) return;
  // A vendor who already got the questions writes again: file the email, do not ask twice.
  // Once accepted, their emails are welcome in the inbox.
  if (await repo.lastChallengeAt(exec.id, mail.fromEmail)) {
    if (!(await isAccepted(exec.id, mail.fromEmail))) await moveQuietly(run, mail.id);
    return;
  }

  const text = clean(await run.client.readText(mail.id));
  const triage = await triageEmail(mail.subject, text, mail.fromName);
  if (!isSurelyPitch(triage)) return;

  const previous = await repo.findBySender(exec.id, mail.fromEmail);
  if (previous) {
    if (previous.status === "new") await repo.updateFind(previous.id, { emailCount: previous.emailCount + 1, messageId: mail.id, subject: mail.subject, snippet: text, receivedAt: mail.receivedAt });
    return;
  }
  if (box.mode === "ask_first") {
    await saveFind(run, mail, text, triage, "new");
    return;
  }
  await askVendor(exec, { ...mail, text, companyName: companyFrom(triage, mail) });
  await moveQuietly(run, mail.id);
}

async function isAccepted(execId: string, email: string): Promise<boolean> {
  const repo = getRepo();
  const accepted = await repo.listPitches({ execId, statuses: ["accepted"] });
  const contacts = await Promise.all(accepted.map((p) => repo.getContact(p.contactId)));
  return contacts.some((c) => c && correspondentKey(c.email) === correspondentKey(email));
}

const providerId = (messageId: string) => `mailbox:${messageId}`;

async function askVendor(exec: ExecProfile, mail: { id: string; fromEmail: string; fromName: string; subject: string; text: string; companyName: string; receivedAt: string }): Promise<Pitch> {
  const repo = getRepo();
  const inbound = await repo.saveInbound({
    providerMessageId: providerId(mail.id),
    execId: exec.id,
    routeType: "mailbox",
    fromEmail: mail.fromEmail,
    toEmail: exec.email,
    subject: mail.subject,
    originalSenderEmail: mail.fromEmail,
    extractionMethod: "mailbox",
    authVerdict: "",
    outcome: "processing",
    note: "",
    receivedAt: mail.receivedAt,
  });
  const pitch = await createPitch({
    exec,
    senderEmail: mail.fromEmail,
    senderName: mail.fromName,
    companyName: mail.companyName,
    source: "mailbox",
    locale: guessLocale(`${mail.subject}\n${mail.text}`),
    subject: mail.subject,
    snippet: mail.text,
    inboundEmailId: inbound.id,
  });
  await sendChallenge(pitch, exec);
  await repo.updateInbound(inbound.id, { outcome: "challenge_sent", note: `Questions sent to ${mail.fromEmail}` });
  return pitch;
}

/** The questions are already sent, so a failed move must not undo or repeat anything. */
async function moveQuietly(run: Pick<Run, "box" | "client">, messageId: string): Promise<void> {
  try {
    if (!run.box.folderId) {
      run.box.folderId = await run.client.ensureFolder();
      await getRepo().updateMailbox(run.box.id, { folderId: run.box.folderId });
    }
    await run.client.move(messageId, run.box.folderId);
  } catch (err) {
    logger.warn("could not file email", { mailbox: run.box.id, err: String(err) });
  }
}

// --- Forgotten emails --------------------------------------------------------------

async function continueLookback(run: Run): Promise<void> {
  const repo = getRepo();
  const { box, exec, client } = run;
  const state = { ...box.lookback };
  while (state.status === "running" && Date.now() < run.deadline) {
    const { messages, next } = await client.listInbox({ since: state.since, until: state.until, cursor: state.cursor });
    for (const mail of messages) {
      state.read++;
      if (state.triaged >= MAX_TRIAGED) break;
      if (!(await mayBeVendor(run, mail)) || (await repo.lastChallengeAt(exec.id, mail.fromEmail))) continue;
      const previous = await repo.findBySender(exec.id, mail.fromEmail);
      if (previous) {
        // Pages can be read twice after an interruption: only count other emails.
        if (previous.messageId !== mail.id) await repo.updateFind(previous.id, { emailCount: previous.emailCount + 1 });
        continue;
      }
      const text = clean(await client.readText(mail.id));
      state.triaged++;
      const triage = await triageEmail(mail.subject, text, mail.fromName);
      if (!isSurelyPitch(triage)) continue;
      await saveFind(run, mail, text, triage, "lookback", state.estimated < MAX_ESTIMATED);
      state.estimated++;
    }
    state.cursor = next;
    if (!next || state.triaged >= MAX_TRIAGED) state.status = "done";
    await repo.updateMailbox(box.id, { lookback: state });
  }
}

async function saveFind(run: Run, mail: MailMeta, text: string, triage: TriageResult, origin: MailboxFind["origin"], estimate = true): Promise<void> {
  const repo = getRepo();
  const criteria = estimate ? await repo.getCurrentCriteria(run.exec.id) : null;
  const fit = criteria ? await estimateFit(criteria, `${mail.subject}\n${text}`) : { matched: [], total: 0 };
  await repo.saveFind({
    execId: run.exec.id,
    origin,
    messageId: mail.id,
    senderEmail: mail.fromEmail,
    senderName: mail.fromName,
    companyName: companyFrom(triage, mail),
    subject: mail.subject.slice(0, 300),
    snippet: text,
    receivedAt: mail.receivedAt,
    emailCount: 1,
    matched: fit.matched,
    criteriaTotal: fit.total,
    status: "new",
    pitchId: null,
  });
}

/** Best match first, then the most recent. */
export async function waitingFinds(execId: string): Promise<MailboxFind[]> {
  const finds = (await getRepo().listFinds(execId)).filter((f) => f.status === "new");
  return finds.sort((a, b) => b.matched.length - a.matched.length || b.receivedAt.localeCompare(a.receivedAt));
}

/** The person said yes: the vendor gets the questions, and the email moves to the FILTR folder. */
export async function askFind(exec: ExecProfile, findId: string): Promise<"asked" | "blocked" | "gone"> {
  const repo = getRepo();
  const find = await repo.getFind(findId);
  if (!find || find.execId !== exec.id || find.status !== "new") return "gone";
  if ((await repo.isSuppressed(find.senderEmail)) || (await repo.lastChallengeAt(exec.id, find.senderEmail))) {
    await repo.updateFind(find.id, { status: "ignored" });
    return "blocked";
  }
  // Marked first: a double tap must not send the questions twice.
  await repo.updateFind(find.id, { status: "asked" });
  const pitch = await askVendor(exec, { id: find.messageId, fromEmail: find.senderEmail, fromName: find.senderName, subject: find.subject, text: find.snippet, companyName: find.companyName, receivedAt: find.receivedAt });
  await repo.updateFind(find.id, { pitchId: pitch.id });
  const box = await repo.getMailbox(exec.id);
  if (box?.status === "active") {
    try {
      await moveQuietly({ box, client: await openMailbox(box) }, find.messageId);
    } catch (err) {
      logger.warn("mailbox not reachable", { mailbox: box.id, err: String(err) });
    }
  }
  return "asked";
}

export async function ignoreFind(execId: string, findId: string): Promise<void> {
  const repo = getRepo();
  const find = await repo.getFind(findId);
  if (find && find.execId === execId && find.status === "new") await repo.updateFind(find.id, { status: "ignored" });
}
