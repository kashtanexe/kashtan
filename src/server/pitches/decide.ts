import { pitchAcceptedEmail, pitchPassedEmail } from "@emails/vendor";
import { buildBookingLink } from "@/lib/calendar";
import { getRepo } from "@/server/repo";
import type { PassReason } from "@/types/domain";
import { assertTransition } from "./state-machine";
import { sendToVendor } from "./vendor-email";

export class DecisionError extends Error {}

async function load(execId: string, pitchId: string) {
  const repo = getRepo();
  const pitch = await repo.getPitch(pitchId);
  if (!pitch || pitch.execId !== execId) throw new DecisionError("Pitch not found");
  const exec = (await repo.getExec(execId))!;
  const contact = (await repo.getContact(pitch.contactId))!;
  const answers = await repo.getAnswers(pitchId);
  const vendor = (await repo.getVendor(pitch.vendorId))!;
  return { repo, pitch, exec, contact, answers, vendor };
}

export async function acceptPitch(execId: string, pitchId: string, note = "") {
  const { repo, pitch, exec, contact, answers, vendor } = await load(execId, pitchId);
  assertTransition(pitch.status, "accepted");
  const now = new Date().toISOString();
  await repo.saveDecision({ pitchId, execId, action: "accept", reasonCode: null, note, decidedAt: now });
  await repo.updatePitch(pitchId, { status: "accepted", decidedAt: now });
  const bookingUrl = buildBookingLink(exec.calendarUrl, {
    name: answers?.contactName || contact.name,
    email: contact.email,
    company: answers?.companyName || vendor.name,
  });
  await sendToVendor("pitch_accepted", pitch, exec, (p) => pitchAcceptedEmail({ ...p, execFullName: exec.fullName, bookingUrl }));
  return { bookingUrl };
}

export async function passPitch(execId: string, pitchId: string, reason: PassReason, note = "") {
  const { repo, pitch, exec } = await load(execId, pitchId);
  assertTransition(pitch.status, "passed");
  const now = new Date().toISOString();
  await repo.saveDecision({ pitchId, execId, action: "pass", reasonCode: reason, note, decidedAt: now });
  await repo.updatePitch(pitchId, { status: "passed", decidedAt: now });
  await sendToVendor("pitch_passed", pitch, exec, (p) => pitchPassedEmail({ ...p, reason }));
}

/** Exec rescues a filtered pitch from the audit view. */
export async function promotePitch(execId: string, pitchId: string) {
  const { repo, pitch } = await load(execId, pitchId);
  assertTransition(pitch.status, "surfaced");
  await repo.updatePitch(pitchId, { status: "surfaced" });
}
