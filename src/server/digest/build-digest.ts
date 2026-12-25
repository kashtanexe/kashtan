import { weeklyDigestEmail, type DigestData } from "@emails/exec";
import { digestFrom } from "@/lib/email/headers";
import { sendEmail } from "@/lib/email/provider";
import { appUrl } from "@/lib/env";
import { firstName, formatDate } from "@/lib/utils";
import { cardData } from "@/server/pitches/card-data";
import { acceptActionUrl } from "@/server/pitches/links";
import { listPitchViews, sortForInbox } from "@/server/pitches/views";
import { whyFiltered } from "@/server/pitches/why-filtered";
import { waitingFinds } from "@/server/mailbox/sync";
import { getRepo } from "@/server/repo";
import type { ExecProfile } from "@/types/domain";
import { weekKey } from "./select-due-execs";

const WEEK_MS = 7 * 86_400_000;
const MAX_CARDS = 5;
const MAX_FILTERED = 10;
const MAX_FINDS = 3;

export async function buildDigest(exec: ExecProfile, now = new Date()): Promise<DigestData> {
  const since = now.getTime() - WEEK_MS;
  const inWeek = (iso: string | null | undefined) => Boolean(iso && new Date(iso).getTime() >= since);
  const [all, finds] = await Promise.all([listPitchViews({ execId: exec.id }), waitingFinds(exec.id)]);
  const waiting = sortForInbox(all.filter((v) => v.pitch.status === "surfaced"));
  const filtered = all.filter((v) => v.pitch.status === "filtered" && inWeek(v.pitch.updatedAt));
  const decided = (action: "accept" | "pass") => all.filter((v) => v.decision?.action === action && inWeek(v.decision.decidedAt)).length;

  return {
    locale: exec.locale,
    execFirstName: firstName(exec.fullName),
    stats: { received: all.filter((v) => inWeek(v.pitch.createdAt)).length, waiting: waiting.length, filtered: filtered.length, accepted: decided("accept"), passed: decided("pass") },
    cards: waiting.slice(0, MAX_CARDS).flatMap((v) =>
      v.answers && v.score
        ? [
            {
              ...cardData(exec, v.pitch, v.answers, v.score),
              acceptUrl: acceptActionUrl(v.pitch.id),
              reviewBy: v.pitch.fastTrack && v.pitch.slaDeadline ? formatDate(v.pitch.slaDeadline, exec.locale, exec.timezone) : null,
            },
          ]
        : [],
    ),
    filtered: filtered.slice(0, MAX_FILTERED).map((v) => ({ company: v.answers?.companyName ?? v.vendor.name, reason: v.score ? whyFiltered(v.score, exec.threshold, exec.locale)[0]! : "" })),
    finds: finds.slice(0, MAX_FINDS).map((f) => ({ company: f.senderName ? `${f.senderName} (${f.companyName})` : f.companyName, subject: f.subject })),
    findsTotal: finds.length,
    findsUrl: `${appUrl()}/app/finds`,
    inboxUrl: `${appUrl()}/app`,
    filteredUrl: `${appUrl()}/app/filtered`,
    settingsUrl: `${appUrl()}/app/settings`,
  };
}

export async function renderDigestForExec(exec: ExecProfile, now = new Date()) {
  const data = await buildDigest(exec, now);
  return { data, email: weeklyDigestEmail(data) };
}

export async function sendDigest(exec: ExecProfile, now = new Date()): Promise<void> {
  const { data, email } = await renderDigestForExec(exec, now);
  await sendEmail({ ...email, kind: "weekly_digest", to: exec.email, from: digestFrom(), execId: exec.id, stream: "digests" });
  await getRepo().saveDigestRun({ execId: exec.id, weekKey: weekKey(now, exec.timezone), sentAt: now.toISOString(), stats: { ...data.stats } });
}
