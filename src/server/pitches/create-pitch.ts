import { challengeEmail, vendorVerifyEmail } from "@emails/vendor";
import { opaqueToken } from "@/lib/tokens";
import { formatMoney } from "@/lib/utils";
import { fastTrackOffered } from "@/server/payments/offered";
import { getRepo } from "@/server/repo";
import { upsertVendor } from "@/server/vendors/upsert-vendor";
import type { ExecProfile, Locale, Pitch, PitchSource } from "@/types/domain";
import { briefUrl } from "./links";
import { assertTransition } from "./state-machine";
import { sendToVendor } from "./vendor-email";

export interface CreatePitchInput {
  exec: ExecProfile;
  senderEmail: string;
  senderName: string;
  companyName?: string;
  source: PitchSource;
  locale: Locale;
  subject: string;
  snippet: string;
  inboundEmailId?: string | null;
}

/** Enough of the first email to judge it, without keeping whole threads. */
export const SNIPPET_CHARS = 3000;

export async function createPitch(input: CreatePitchInput): Promise<Pitch> {
  const { vendor, contact } = await upsertVendor({ email: input.senderEmail, name: input.senderName, companyName: input.companyName });
  return getRepo().createPitch({
    execId: input.exec.id,
    vendorId: vendor.id,
    contactId: contact.id,
    source: input.source,
    status: "received",
    token: opaqueToken(),
    locale: input.locale,
    fastTrack: false,
    subject: input.subject.slice(0, 300),
    originalSnippet: input.snippet.slice(0, SNIPPET_CHARS),
    inboundEmailId: input.inboundEmailId ?? null,
    slaDeadline: null,
    reminderSentAt: null,
    challengedAt: null,
    submittedAt: null,
    decidedAt: null,
  });
}

function sendQuestions(kind: "challenge" | "challenge_resend", pitch: Pitch, exec: ExecProfile) {
  return sendToVendor(kind, pitch, exec, (p) =>
    challengeEmail({
      ...p,
      execTitle: exec.title,
      companyName: exec.companyName,
      originalSubject: pitch.subject,
      briefUrl: briefUrl(pitch.id),
      fastTrackPrice: fastTrackOffered(exec) ? formatMoney(exec.fastTrackPriceCents, exec.currency, pitch.locale) : null,
    }),
  );
}

/** Asks the original sender to answer the questions, and moves the pitch to `challenged`. */
export async function sendChallenge(pitch: Pitch, exec: ExecProfile): Promise<Pitch> {
  assertTransition(pitch.status, "challenged");
  if (!(await sendQuestions("challenge", pitch, exec))) throw new Error("contact missing");
  return getRepo().updatePitch(pitch.id, { status: "challenged", challengedAt: new Date().toISOString() });
}

/** Sends the link again when a vendor replies by email instead of using it. */
export async function resendChallenge(pitch: Pitch, exec: ExecProfile): Promise<void> {
  await sendQuestions("challenge_resend", pitch, exec);
}

/** Public link: the vendor gives a name and an address, and gets the form by email. */
export async function startPitchFromLink(input: { exec: ExecProfile; email: string; name: string; company: string; locale: Locale }) {
  const pitch = await createPitch({ exec: input.exec, senderEmail: input.email, senderName: input.name, companyName: input.company, source: "link", locale: input.locale, subject: "", snippet: "" });
  const updated = await getRepo().updatePitch(pitch.id, { status: "challenged", challengedAt: new Date().toISOString() });
  const url = briefUrl(pitch.id);
  await sendToVendor("vendor_verify", updated, input.exec, (p) => vendorVerifyEmail({ ...p, briefUrl: url }));
  return { pitch: updated, briefUrl: url };
}
