import { newMatchEmail } from "@emails/exec";
import { followUpEmail, pitchReceivedEmail } from "@emails/vendor";
import { z } from "zod";
import { criteriaToAsk } from "@/lib/criteria/questions";
import { digestFrom } from "@/lib/email/headers";
import { sendEmail } from "@/lib/email/provider";
import { firstName, formatDate } from "@/lib/utils";
import { fastTrackOffered } from "@/server/payments/offered";
import { getRepo } from "@/server/repo";
import { scorePitch } from "@/server/scoring/score-pitch";
import { decideOutcome } from "@/server/scoring/threshold";
import { ANSWER_CHOICES, type Criterion, type ExecProfile, type FollowUp, type Pitch, type PitchAnswers, type PitchScore } from "@/types/domain";
import { cardData } from "./card-data";
import { acceptPitch } from "./decide";
import { acceptActionUrl, briefUrl, passActionUrls, statusUrl } from "./links";
import { assertTransition, canTransition } from "./state-machine";
import { sendToVendor } from "./vendor-email";

/** A vendor is asked again about three points at most, once. */
const MAX_FOLLOW_UPS = 3;
export const FOLLOW_UP_DAYS = 7;

/** Codes, not sentences: the form shows them in the vendor's language. */
export type FieldError = "required" | "too_short" | "too_long" | "url" | "price" | "choice";

export const BriefSchema = z.object({
  contactName: z.string().trim().min(2, "required").max(80, "too_long"),
  companyName: z.string().trim().min(2, "required").max(80, "too_long"),
  oneLiner: z.string().trim().min(20, "too_short").max(200, "too_long"),
  priceEur: z.number("price").int("price").min(1, "price").max(100_000_000, "price"),
  proofText: z.string().trim().min(20, "too_short").max(600, "too_long"),
  proofUrl: z
    .string()
    .trim()
    .max(300, "too_long")
    .refine((v) => v === "" || /^https?:\/\/[^\s]+\.[^\s]+$/.test(v), "url"),
  answers: z.record(z.string(), z.object({ choice: z.enum(ANSWER_CHOICES, "choice").nullable(), text: z.string().trim().max(500, "too_long") })),
  choice: z.enum(["free", "fast_track"]),
});
export type BriefInput = z.infer<typeof BriefSchema>;

/** Every question needs an answer: a tap for yes/no questions, a few words for open ones. */
export function missingAnswers(asked: Criterion[], answers: BriefInput["answers"]): Record<string, FieldError> {
  const errors: Record<string, FieldError> = {};
  for (const c of asked) {
    const a = answers[c.id];
    if (c.answerType === "yes_no" ? !a?.choice : !a?.text) errors[c.id] = c.answerType === "yes_no" ? "choice" : "required";
  }
  return errors;
}

export type SubmitResult =
  | { ok: true; next: "submitted"; outcome: Pitch["status"] }
  | { ok: true; next: "checkout" }
  | { ok: false; error: "not_found" | "already_submitted" | "not_ready" }
  | { ok: false; error: "missing"; fields: Record<string, FieldError> };

export async function submitBrief(pitchId: string, input: BriefInput): Promise<SubmitResult> {
  const repo = getRepo();
  const pitch = await repo.getPitch(pitchId);
  const exec = pitch && (await repo.getExec(pitch.execId));
  if (!pitch || !exec) return { ok: false, error: "not_found" };
  if (!["challenged", "received", "awaiting_payment"].includes(pitch.status)) return { ok: false, error: "already_submitted" };
  const set = await repo.getCurrentCriteria(exec.id);
  if (!set) return { ok: false, error: "not_ready" };

  const asked = criteriaToAsk(set.criteria);
  const fields = missingAnswers(asked, input.answers);
  if (Object.keys(fields).length > 0) return { ok: false, error: "missing", fields };

  await repo.saveAnswers({
    pitchId,
    contactName: input.contactName,
    companyName: input.companyName,
    oneLiner: input.oneLiner,
    priceEur: input.priceEur,
    proofUrl: input.proofUrl,
    proofText: input.proofText,
    answers: asked.map((c) => ({ criterionId: c.id, question: c.question, choice: c.answerType === "yes_no" ? input.answers[c.id]!.choice : null, text: input.answers[c.id]!.text })),
    followUp: null,
    createdAt: new Date().toISOString(),
  });

  let current = pitch;
  if (current.status === "received") current = await repo.updatePitch(pitchId, { status: "challenged" });
  if (current.status === "challenged") current = await repo.updatePitch(pitchId, { status: "brief_submitted", submittedAt: new Date().toISOString() });

  if (input.choice === "fast_track" && fastTrackOffered(exec)) {
    if (current.status !== "awaiting_payment") {
      assertTransition(current.status, "awaiting_payment");
      await repo.updatePitch(pitchId, { status: "awaiting_payment" });
    }
    return { ok: true, next: "checkout" };
  }
  if (current.status === "awaiting_payment") await repo.updatePitch(pitchId, { status: "brief_submitted" }); // back to the free option

  return { ok: true, next: "submitted", outcome: await runScoring(pitchId, { fastTrackPaid: false }) };
}

/** The vendor's reply to the follow-up questions. The pitch is then scored for good. */
export async function submitFollowUp(pitchId: string, replies: Record<string, string>): Promise<SubmitResult> {
  const repo = getRepo();
  const [pitch, answers] = await Promise.all([repo.getPitch(pitchId), repo.getAnswers(pitchId)]);
  if (!pitch || !answers?.followUp) return { ok: false, error: "not_found" };
  if (pitch.status !== "needs_info") return { ok: false, error: "already_submitted" };
  const items = answers.followUp.items.map((i) => ({ ...i, reply: (replies[i.criterionId] ?? "").trim().slice(0, 500) }));
  const fields = Object.fromEntries(items.filter((i) => i.reply.length < 2).map((i) => [i.criterionId, "required" as const]));
  if (Object.keys(fields).length > 0) return { ok: false, error: "missing", fields };
  await repo.saveAnswers({ ...answers, followUp: { ...answers.followUp, items, answeredAt: new Date().toISOString() } });
  return { ok: true, next: "submitted", outcome: await runScoring(pitchId, { fastTrackPaid: false }) };
}

/** Scores the pitch, then shows it, filters it, or asks the vendor one follow-up. */
export async function runScoring(pitchId: string, opts: { fastTrackPaid: boolean }): Promise<Pitch["status"]> {
  const repo = getRepo();
  const before = (await repo.getPitch(pitchId))!;
  const exec = (await repo.getExec(before.execId))!;
  const [answers, set] = await Promise.all([repo.getAnswers(pitchId), repo.getCurrentCriteria(exec.id)]);
  if (!answers || !set) throw new Error("Cannot score without answers and criteria");

  assertTransition(before.status, "scoring");
  await repo.updatePitch(pitchId, { status: "scoring" });
  const score = await scorePitch({ pitchId, criteriaSet: set, answers, originalEmail: before.originalSnippet, locale: exec.locale, threshold: exec.threshold });
  await repo.saveScore(score);

  const outcome = decideOutcome(score, { threshold: exec.threshold, fastTrackPaid: opts.fastTrackPaid, canAskFollowUp: !answers.followUp });
  if (outcome === "needs_info") return askFollowUp(exec, answers, score, set.criteria);

  const pitch = await repo.updatePitch(pitchId, { status: outcome });
  const reviewBy = pitch.fastTrack && pitch.slaDeadline ? formatDate(pitch.slaDeadline, pitch.locale, exec.timezone) : null;
  await sendToVendor("pitch_received", pitch, exec, (p) => pitchReceivedEmail({ ...p, reviewBy, statusUrl: statusUrl(pitchId) }));

  if (outcome === "surfaced") {
    const unlocked = await maybeAutoUnlock(exec, pitch, score);
    if (!unlocked) await notifyExec(exec, pitch, answers, score);
  }
  return (await repo.getPitch(pitchId))!.status;
}

async function askFollowUp(exec: ExecProfile, answers: PitchAnswers, score: PitchScore, criteria: Criterion[]): Promise<Pitch["status"]> {
  const repo = getRepo();
  const unclear = score.verdicts.filter((v) => v.level === "must" && v.verdict === "unproven").slice(0, MAX_FOLLOW_UPS);
  const items = unclear.map((v) => ({ criterionId: v.criterionId, question: criteria.find((c) => c.id === v.criterionId)?.question || v.text, reply: "" }));
  const followUp: FollowUp = { items, askedAt: new Date().toISOString(), answeredAt: null };
  await repo.saveAnswers({ ...answers, followUp });
  const pitch = await repo.updatePitch(answers.pitchId, { status: "needs_info" });
  await sendToVendor("follow_up", pitch, exec, (p) => followUpEmail({ ...p, questions: items.map((i) => i.question), url: briefUrl(pitch.id) }));
  return pitch.status;
}

async function notifyExec(exec: ExecProfile, pitch: Pitch, answers: PitchAnswers, score: PitchScore) {
  const email = newMatchEmail({
    locale: exec.locale,
    execFirstName: firstName(exec.fullName),
    card: cardData(exec, pitch, answers, score),
    reviewBy: pitch.fastTrack && pitch.slaDeadline ? formatDate(pitch.slaDeadline, exec.locale, exec.timezone) : null,
    acceptUrl: acceptActionUrl(pitch.id),
    passUrls: passActionUrls(pitch.id, exec.locale),
  });
  await sendEmail({ ...email, kind: "exec_new_card", to: exec.email, from: digestFrom(), pitchId: pitch.id, execId: exec.id, stream: "digests" });
}

/** Off by default: accepts the best matches without waiting for the exec, up to a daily limit. */
async function maybeAutoUnlock(exec: ExecProfile, pitch: Pitch, score: PitchScore): Promise<boolean> {
  if (!exec.autoUnlock || score.filterReasons.length > 0 || score.total < exec.threshold || !canTransition(pitch.status, "accepted")) return false;
  if (score.verdicts.some((v) => v.level === "must" && v.verdict !== "met")) return false;
  const since = Date.now() - 86_400_000;
  const today = (await getRepo().listDecisions(exec.id)).filter((d) => d.note === "auto-unlock" && new Date(d.decidedAt).getTime() > since).length;
  if (today >= exec.autoUnlockDailyCap) return false;
  await acceptPitch(exec.id, pitch.id, "auto-unlock");
  return true;
}
