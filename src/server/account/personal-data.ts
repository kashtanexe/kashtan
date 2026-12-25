import { features } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getStripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { disconnectMailbox } from "@/server/mailbox/connection";
import { refundPayment } from "@/server/payments/sla";
import { listPitchViews } from "@/server/pitches/views";
import { getRepo } from "@/server/repo";
import type { ExecProfile } from "@/types/domain";
import { audit } from "./audit";
import { hasSubscription, syncSeats } from "./billing";
import { isLastAdmin } from "./team";

/** Everything FILTR holds about one person, without the secrets that protect their account. */
export async function exportPersonalData(exec: ExecProfile) {
  const repo = getRepo();
  const [organization, criteria, offers, emailsReceived, emailsSent, finds, mailbox] = await Promise.all([
    repo.getOrganization(exec.orgId),
    repo.listCriteria(exec.id),
    listPitchViews({ execId: exec.id }),
    repo.listInbound(exec.id),
    repo.listOutbox(exec.id, 1000),
    repo.listFinds(exec.id),
    repo.getMailbox(exec.id),
  ]);
  const { aliasSecret, ...profile } = exec;
  await audit(exec, "data.exported");
  return {
    exportedAt: new Date().toISOString(),
    profile,
    organization: organization ? { name: organization.name, plan: organization.plan } : null,
    criteria,
    offers: offers.map(({ pitch: { token: _token, ...pitch }, ...rest }) => ({ pitch, ...rest })),
    // The forwarding address contains the secret part.
    emailsReceived: emailsReceived.map((e) => ({ ...e, toEmail: e.toEmail.replace(`+${aliasSecret}@`, "@") })),
    emailsSent: emailsSent.map(({ kind, to, subject, createdAt }) => ({ kind, to, subject, createdAt })),
    mailbox: mailbox ? { provider: mailbox.provider, email: mailbox.email, connectedAt: mailbox.createdAt } : null,
    vendorEmailsFound: finds,
  };
}

/** Deletes the account at once. Open paid reviews are refunded first. */
export async function deleteAccount(exec: ExecProfile): Promise<{ ok: true } | { ok: false; error: "last_admin" | "billing" }> {
  const repo = getRepo();
  const [org, team] = await Promise.all([repo.getOrganization(exec.orgId), repo.listExecs(exec.orgId)]);
  if (team.length > 1 && isLastAdmin(exec, team)) return { ok: false, error: "last_admin" };

  try {
    if (team.length === 1 && org && hasSubscription(org) && features.stripe()) await getStripe().subscriptions.cancel(org.stripeSubscriptionId!);
    for (const { payment, decision } of await listPitchViews({ execId: exec.id, fastTrack: true })) {
      if (payment?.status !== "paid" || decision) continue;
      const refundId = await refundPayment(payment);
      await repo.updatePayment(payment.id, { status: "refunded", refundId, refundedAt: new Date().toISOString() });
    }
  } catch (err) {
    // Money first: never delete an account that would keep being charged.
    logger.error("account deletion stopped at billing", { execId: exec.id, err: String(err) });
    return { ok: false, error: "billing" };
  }

  await disconnectMailbox(exec);
  await repo.deleteExec(exec.id);
  if (team.length === 1) await repo.deleteOrganization(exec.orgId);
  else await syncSeats(exec.orgId);
  if (exec.userId && features.supabase()) {
    const { error } = await getSupabaseAdmin().auth.admin.deleteUser(exec.userId);
    if (error) logger.error("sign-in user not deleted", { userId: exec.userId, err: error.message });
  }
  return { ok: true };
}
