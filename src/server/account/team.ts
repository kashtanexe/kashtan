import { teamInviteEmail } from "@emails/exec";
import { digestFrom } from "@/lib/email/headers";
import { sendEmail } from "@/lib/email/provider";
import { appUrl } from "@/lib/env";
import { getRepo } from "@/server/repo";
import type { ExecProfile, Organization, TeamInvite, TeamRole } from "@/types/domain";
import { audit } from "./audit";
import { hasSubscription, syncSeats } from "./billing";
import { isPro } from "./plan";

const INVITE_DAYS = 14;
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

export type TeamError = "not_admin" | "not_pro" | "email" | "already" | "last_admin" | "has_subscription" | "gone";
type Result = { ok: true } | { ok: false; error: TeamError };
const no = (error: TeamError): Result => ({ ok: false, error });
const ok: Result = { ok: true };

export async function inviteMember(exec: ExecProfile, email: string, role: TeamRole): Promise<Result> {
  const repo = getRepo();
  const address = email.trim().toLowerCase();
  if (exec.role !== "admin") return no("not_admin");
  if (!EMAIL.test(address)) return no("email");
  const org = await repo.getOrganization(exec.orgId);
  if (!isPro(org)) return no("not_pro");
  if ((await repo.listExecs(exec.orgId)).some((e) => e.email.toLowerCase() === address)) return no("already");
  await repo.saveInvite({ orgId: exec.orgId, email: address, role, invitedBy: exec.id, expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString() });
  const url = `${appUrl()}/login?${new URLSearchParams({ email: address })}`;
  await sendEmail({ ...teamInviteEmail({ locale: exec.locale, inviter: exec.fullName, orgName: org!.name, url, days: INVITE_DAYS }), kind: "team_invite", to: address, from: digestFrom(), execId: exec.id });
  await audit(exec, "invite.sent", address);
  return ok;
}

export async function cancelInvite(exec: ExecProfile, inviteId: string): Promise<Result> {
  const repo = getRepo();
  if (exec.role !== "admin") return no("not_admin");
  const invite = (await repo.listInvites(exec.orgId)).find((i) => i.id === inviteId);
  if (!invite) return no("gone");
  await repo.deleteInvite(invite.id);
  await audit(exec, "invite.cancelled", invite.email);
  return ok;
}

/** Invitations for the signed-in address, to accept or refuse. Joining is never automatic. */
export async function pendingInvites(exec: ExecProfile): Promise<{ invite: TeamInvite; org: Organization }[]> {
  const repo = getRepo();
  const invites = (await repo.findInvitesByEmail(exec.email)).filter((i) => i.orgId !== exec.orgId);
  const found = await Promise.all(invites.map(async (invite) => ({ invite, org: await repo.getOrganization(invite.orgId) })));
  return found.filter((x): x is { invite: TeamInvite; org: Organization } => x.org !== null);
}

export async function acceptInvite(exec: ExecProfile, inviteId: string): Promise<Result> {
  const repo = getRepo();
  const match = (await pendingInvites(exec)).find((x) => x.invite.id === inviteId);
  if (!match) return no("gone");
  if (!isPro(match.org)) return no("not_pro");
  const [oldOrg, oldTeam] = await Promise.all([repo.getOrganization(exec.orgId), repo.listExecs(exec.orgId)]);
  if (oldTeam.length > 1 && isLastAdmin(exec, oldTeam)) return no("last_admin");
  if (oldTeam.length === 1 && oldOrg && hasSubscription(oldOrg)) return no("has_subscription");

  const moved = await repo.updateExec(exec.id, { orgId: match.org.id, role: match.invite.role, companyName: exec.companyName || match.org.name });
  await repo.deleteInvite(match.invite.id);
  if (oldTeam.length === 1) await repo.deleteOrganization(exec.orgId);
  else await syncSeats(exec.orgId);
  await syncSeats(match.org.id);
  await audit(moved, "member.joined", exec.email);
  return ok;
}

export async function declineInvite(exec: ExecProfile, inviteId: string): Promise<void> {
  if ((await pendingInvites(exec)).some((x) => x.invite.id === inviteId)) await getRepo().deleteInvite(inviteId);
}

export const isLastAdmin = (exec: ExecProfile, team: ExecProfile[]): boolean => exec.role === "admin" && !team.some((e) => e.id !== exec.id && e.role === "admin");

/** The person keeps their account, criteria and offers, in a space of their own. */
export async function removeMember(exec: ExecProfile, memberId: string): Promise<Result> {
  const repo = getRepo();
  const team = await repo.listExecs(exec.orgId);
  const member = team.find((e) => e.id === memberId);
  if (!member) return no("gone");
  const leaving = member.id === exec.id;
  if (!leaving && exec.role !== "admin") return no("not_admin");
  if (team.length === 1) return no("gone");
  if (isLastAdmin(member, team)) return no("last_admin");
  const own = await repo.createOrganization(newOrganization(member.companyName || member.fullName, ""));
  await repo.updateExec(member.id, { orgId: own.id, role: "admin" });
  await syncSeats(exec.orgId);
  await audit(exec, leaving ? "member.left" : "member.removed", member.fullName);
  return ok;
}

export async function changeRole(exec: ExecProfile, memberId: string, role: TeamRole): Promise<Result> {
  const repo = getRepo();
  if (exec.role !== "admin") return no("not_admin");
  const team = await repo.listExecs(exec.orgId);
  const member = team.find((e) => e.id === memberId);
  if (!member) return no("gone");
  if (role === "member" && isLastAdmin(member, team)) return no("last_admin");
  await repo.updateExec(member.id, { role });
  await audit(exec, "member.role", `${member.fullName}: ${role}`);
  return ok;
}

export const newOrganization = (name: string, domain: string): Omit<Organization, "id" | "createdAt"> => ({
  name,
  domain,
  plan: "free",
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  subscriptionStatus: "none",
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
});
