import { NextResponse, type NextRequest } from "next/server";
import { challengeReminderEmail } from "@emails/vendor";
import { logger } from "@/lib/logger";
import { isAuthorizedCron } from "@/lib/route-auth";
import { briefUrl } from "@/server/pitches/links";
import { FOLLOW_UP_DAYS } from "@/server/pitches/submit-brief";
import { sendToVendor } from "@/server/pitches/vendor-email";
import { getRepo } from "@/server/repo";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const REMIND_AFTER_DAYS = 3;
const EXPIRE_AFTER_DAYS = 14;

/** One reminder after 3 days; unanswered questions expire after 14 days, follow-ups after 7. */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const repo = getRepo();
  const now = Date.now();
  const open = await repo.listPitches({ statuses: ["challenged"] });
  const reminded: string[] = [];
  const expired: string[] = [];
  for (const p of open) {
    const age = (now - new Date(p.challengedAt ?? p.createdAt).getTime()) / 86_400_000;
    if (age >= EXPIRE_AFTER_DAYS) {
      await repo.updatePitch(p.id, { status: "expired" });
      expired.push(p.id);
      continue;
    }
    if (age >= REMIND_AFTER_DAYS && !p.reminderSentAt) {
      const [exec, contact] = await Promise.all([repo.getExec(p.execId), repo.getContact(p.contactId)]);
      if (!exec || !contact || (await repo.isSuppressed(contact.email))) continue;
      try {
        await sendToVendor("challenge_reminder", p, exec, (x) => challengeReminderEmail({ ...x, briefUrl: briefUrl(p.id), originalSubject: p.subject }));
        await repo.updatePitch(p.id, { reminderSentAt: new Date().toISOString() });
        reminded.push(p.id);
      } catch (err) {
        logger.error("reminder failed", { pitchId: p.id, err: String(err) });
      }
    }
  }
  // Follow-up questions left unanswered: the pitch goes to "filtered", with the unclear point as the reason.
  const closed: string[] = [];
  for (const p of await repo.listPitches({ statuses: ["needs_info"] })) {
    const asked = (await repo.getAnswers(p.id))?.followUp?.askedAt ?? p.updatedAt;
    if (now - new Date(asked).getTime() < FOLLOW_UP_DAYS * 86_400_000) continue;
    await repo.updatePitch(p.id, { status: "filtered" });
    closed.push(p.id);
  }
  return NextResponse.json({ open: open.length, reminded, expired, closed });
}
