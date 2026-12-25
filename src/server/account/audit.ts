import { logger } from "@/lib/logger";
import { getRepo } from "@/server/repo";
import type { ExecProfile } from "@/types/domain";

export type AuditAction =
  | "criteria.saved"
  | "mailbox.connected"
  | "mailbox.disconnected"
  | "mailbox.mode"
  | "invite.sent"
  | "invite.cancelled"
  | "member.joined"
  | "member.left"
  | "member.removed"
  | "member.role"
  | "plan.changed"
  | "data.exported";

/** Never stops the action it records. */
export async function audit(exec: Pick<ExecProfile, "id" | "orgId" | "fullName">, action: AuditAction, detail = ""): Promise<void> {
  try {
    await getRepo().addAudit({ orgId: exec.orgId, execId: exec.id, actor: exec.fullName, action, detail: detail.slice(0, 200) });
  } catch (err) {
    logger.error("activity log failed", { action, err: String(err) });
  }
}
