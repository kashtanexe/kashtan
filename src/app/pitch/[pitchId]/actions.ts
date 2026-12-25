"use server";

import { redirect } from "next/navigation";
import type { PitchFormState } from "@/components/pitch-form/pitch-form";
import { signToken } from "@/lib/tokens";
import { completeDemoCheckout, createFastTrackCheckout } from "@/server/payments/create-checkout";
import { canAccessPitch } from "@/server/pitches/access";
import { withinLimit } from "@/server/rate-limit";
import { BriefSchema, submitBrief, submitFollowUp, type FieldError, type SubmitResult } from "@/server/pitches/submit-brief";

const KNOWN: FieldError[] = ["required", "too_short", "too_long", "url", "price", "choice"];
const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

/** "72 000 €", "72,000" and "72.000" all mean 72000. */
function parsePrice(raw: string): number {
  const digits = raw.replace(/[€\s\u00a0\u202f]|eur(os?)?$/gi, "").replace(/[.,](?=\d{3}(\D|$))/g, "");
  const n = Number(digits.replace(",", "."));
  return digits ? Math.round(n) : NaN;
}

/** `text-<id>` and `choice-<id>` fields, grouped by question id. */
function readAnswers(fd: FormData) {
  const answers: Record<string, { choice: string | null; text: string }> = {};
  for (const [key, value] of fd.entries()) {
    const match = /^(text|choice)-(.{1,40})$/.exec(key);
    if (!match) continue;
    const answer = (answers[match[2]!] ??= { choice: null, text: "" });
    if (match[1] === "text") answer.text = String(value).trim();
    else answer.choice = String(value);
  }
  return answers;
}

const failed = (r: Extract<SubmitResult, { ok: false }>): PitchFormState => (r.error === "missing" ? { errors: r.fields } : { failure: r.error });

export async function submitBriefAction(pitchId: string, token: string, _prev: PitchFormState, formData: FormData): Promise<PitchFormState> {
  if (!canAccessPitch(pitchId, token)) return { failure: "not_found" };
  const parsed = BriefSchema.safeParse({
    contactName: str(formData, "contactName"),
    companyName: str(formData, "companyName"),
    oneLiner: str(formData, "oneLiner"),
    priceEur: parsePrice(str(formData, "priceEur")),
    proofText: str(formData, "proofText"),
    proofUrl: str(formData, "proofUrl"),
    answers: readAnswers(formData),
    choice: str(formData, "choice") || "free",
  });
  if (!parsed.success) {
    const errors: Record<string, FieldError> = {};
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] === "answers" ? (issue.path[1] ?? "form") : (issue.path[0] ?? "form"));
      errors[field] ??= KNOWN.find((k) => k === issue.message) ?? "required";
    }
    return { errors };
  }
  if (!(await withinLimit("answers:offer", pitchId))) return { failure: "too_many" };
  const result = await submitBrief(pitchId, parsed.data);
  if (!result.ok) return failed(result);
  const t = encodeURIComponent(token || signToken({ p: "pitch", s: pitchId }));
  if (result.next === "checkout") redirect((await createFastTrackCheckout(pitchId)).url);
  redirect(result.outcome === "needs_info" ? `/pitch/${pitchId}?t=${t}` : `/pitch/${pitchId}/status?sent=1&t=${t}`);
}

export async function submitFollowUpAction(pitchId: string, token: string, _prev: PitchFormState, formData: FormData): Promise<PitchFormState> {
  if (!canAccessPitch(pitchId, token)) return { failure: "not_found" };
  const replies = Object.fromEntries(Object.entries(readAnswers(formData)).map(([id, a]) => [id, a.text]));
  if (!(await withinLimit("answers:offer", pitchId))) return { failure: "too_many" };
  const result = await submitFollowUp(pitchId, replies);
  if (!result.ok) return failed(result);
  redirect(`/pitch/${pitchId}/status?sent=1&t=${encodeURIComponent(token || signToken({ p: "pitch", s: pitchId }))}`);
}

export async function completeDemoPaymentAction(pitchId: string, sessionId: string, token: string) {
  if (!canAccessPitch(pitchId, token)) redirect("/");
  await completeDemoCheckout(sessionId);
  redirect(`/pitch/${pitchId}/status?sent=1&t=${encodeURIComponent(token)}`);
}
