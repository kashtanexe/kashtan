import { getRepo } from "@/server/repo";
import type { ExecProfile, Organization } from "@/types/domain";

/** Pro: mailbox connection, invitations and the shared vendor list. */
export const isPro = (org: Pick<Organization, "plan"> | null): boolean => org !== null && org.plan !== "free";

export async function hasPro(exec: Pick<ExecProfile, "orgId">): Promise<boolean> {
  return isPro(await getRepo().getOrganization(exec.orgId));
}
