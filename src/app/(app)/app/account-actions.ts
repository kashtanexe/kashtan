"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signOut } from "@/app/(auth)/login/actions";
import { features, isDemoMode } from "@/lib/env";
import { audit } from "@/server/account/audit";
import { createPortalSession, createSubscriptionCheckout, hasSubscription } from "@/server/account/billing";
import { deleteAccount } from "@/server/account/personal-data";
import { hasPro } from "@/server/account/plan";
import { acceptInvite, cancelInvite, changeRole, declineInvite, inviteMember, removeMember } from "@/server/account/team";
import { getCurrentExec } from "@/server/auth";
import { disconnectMailbox } from "@/server/mailbox/connection";
import { askFind, ignoreFind, syncMailbox } from "@/server/mailbox/sync";
import { withinLimit } from "@/server/rate-limit";
import { getRepo } from "@/server/repo";
import { TEAM_ROLES, type TeamRole } from "@/types/domain";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const roleOf = (fd: FormData): TeamRole => TEAM_ROLES.find((r) => r === str(fd, "role")) ?? "member";

function done(path: string, query: Record<string, string>): never {
  revalidatePath("/app", "layout");
  redirect(`${path}?${new URLSearchParams(query)}`);
}

// --- Mailbox ------------------------------------------------------------------------

export async function setMailboxModeAction(formData: FormData) {
  const exec = await getCurrentExec();
  const box = await getRepo().getMailbox(exec.id);
  const mode = str(formData, "mode") === "ask_first" ? "ask_first" : "auto";
  if (box && box.mode !== mode) {
    await getRepo().updateMailbox(box.id, { mode });
    await audit(exec, "mailbox.mode");
  }
  done("/app/settings/mailbox", { saved: "1" });
}

export async function checkMailboxAction() {
  const exec = await getCurrentExec();
  const box = await getRepo().getMailbox(exec.id);
  if (box && (await hasPro(exec))) await syncMailbox(box, 20_000);
  done("/app/settings/mailbox", {});
}

export async function disconnectMailboxAction() {
  await disconnectMailbox(await getCurrentExec());
  done("/app/settings/mailbox", { disconnected: "1" });
}

export async function askFindAction(formData: FormData) {
  const exec = await getCurrentExec();
  const result = await askFind(exec, str(formData, "findId"));
  done("/app/finds", { result, company: str(formData, "company") });
}

export async function ignoreFindAction(formData: FormData) {
  const exec = await getCurrentExec();
  await ignoreFind(exec.id, str(formData, "findId"));
  done("/app/finds", { result: "ignored" });
}

// --- Team ---------------------------------------------------------------------------

type TeamResult = Awaited<ReturnType<typeof inviteMember>>;
const teamDone = (result: TeamResult, success: Record<string, string>) => done("/app/team", result.ok ? success : { error: result.error });

export async function inviteAction(formData: FormData) {
  const exec = await getCurrentExec();
  if (!(await withinLimit("invite:org", exec.orgId))) done("/app/team", { error: "rate_limited" });
  const email = str(formData, "email");
  teamDone(await inviteMember(exec, email, roleOf(formData)), { invited: email });
}

export async function cancelInviteAction(formData: FormData) {
  teamDone(await cancelInvite(await getCurrentExec(), str(formData, "inviteId")), { done: "1" });
}

export async function acceptInviteAction(formData: FormData) {
  teamDone(await acceptInvite(await getCurrentExec(), str(formData, "inviteId")), { joined: "1" });
}

export async function declineInviteAction(formData: FormData) {
  await declineInvite(await getCurrentExec(), str(formData, "inviteId"));
  done("/app", {});
}

export async function removeMemberAction(formData: FormData) {
  teamDone(await removeMember(await getCurrentExec(), str(formData, "memberId")), { done: "1" });
}

export async function changeRoleAction(formData: FormData) {
  teamDone(await changeRole(await getCurrentExec(), str(formData, "memberId"), roleOf(formData)), { done: "1" });
}

// --- Subscription -------------------------------------------------------------------

async function adminAndOrg() {
  const exec = await getCurrentExec();
  const org = await getRepo().getOrganization(exec.orgId);
  if (exec.role !== "admin" || !org) redirect("/app/settings/billing");
  return { exec, org };
}

export async function startProAction() {
  const { exec, org } = await adminAndOrg();
  if (!features.subscriptions()) redirect("/app/settings/billing");
  redirect(hasSubscription(org) ? await createPortalSession(org, exec.locale) : await createSubscriptionCheckout(exec, org));
}

export async function manageSubscriptionAction() {
  const { exec, org } = await adminAndOrg();
  if (!features.stripe() || !org.stripeCustomerId) redirect("/app/settings/billing");
  redirect(await createPortalSession(org, exec.locale));
}

export async function switchDemoPlanAction(formData: FormData) {
  if (!isDemoMode()) throw new Error("Demo only");
  const { exec, org } = await adminAndOrg();
  await getRepo().updateOrganization(org.id, { plan: str(formData, "plan") === "pro" ? "pro" : "free" });
  await audit(exec, "plan.changed", str(formData, "plan"));
  done("/app/settings/billing", {});
}

// --- Personal data ------------------------------------------------------------------

export async function deleteAccountAction(formData: FormData) {
  if (formData.get("confirm") !== "on") redirect("/app/settings/data?error=confirm");
  if (isDemoMode()) {
    await getRepo().reset?.();
    done("/app", { reset: "1" });
  }
  const result = await deleteAccount(await getCurrentExec());
  if (!result.ok) redirect(`/app/settings/data?error=${result.error}`);
  await signOut();
}
