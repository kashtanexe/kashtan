import type { RenderedEmail } from "@emails/components/layout";
import { AUTO_REPLY_HEADERS, deskFrom, replyToForPitch } from "@/lib/email/headers";
import { sendEmail } from "@/lib/email/provider";
import { firstName } from "@/lib/utils";
import { getRepo } from "@/server/repo";
import type { ExecProfile, Locale, Pitch } from "@/types/domain";

/** Sends one email about a pitch to its vendor. Replies always come back to the same pitch. */
export async function sendToVendor(
  kind: string,
  pitch: Pitch,
  exec: ExecProfile,
  render: (p: { locale: Locale; vendorFirstName: string; execFirstName: string }) => RenderedEmail,
): Promise<boolean> {
  const repo = getRepo();
  const [contact, answers] = await Promise.all([repo.getContact(pitch.contactId), repo.getAnswers(pitch.id)]);
  if (!contact) return false;
  const name = answers?.contactName || (contact.name.includes("@") || contact.name === contact.email.split("@")[0] ? "" : contact.name);
  const email = render({ locale: pitch.locale, vendorFirstName: firstName(name), execFirstName: firstName(exec.fullName) });
  await sendEmail({
    ...email,
    kind,
    to: contact.email,
    from: deskFrom(exec.fullName, pitch.locale),
    replyTo: replyToForPitch(pitch.token),
    headers: AUTO_REPLY_HEADERS,
    stream: "challenges",
    pitchId: pitch.id,
    execId: exec.id,
  });
  return true;
}
