import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/route-auth";
import { hasPro } from "@/server/account/plan";
import { syncMailbox } from "@/server/mailbox/sync";
import { getRepo } from "@/server/repo";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const TOTAL_MS = 240_000;
const AT_ONCE = 5;

/** Every 5 minutes, the mailboxes that waited longest first. What does not fit waits for the next run. */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const deadline = Date.now() + TOTAL_MS;
  const repo = getRepo();
  const queue = (await repo.listMailboxes()).filter((b) => b.status === "active");
  let synced = 0;
  const worker = async () => {
    for (let box = queue.shift(); box && Date.now() < deadline; box = queue.shift()) {
      const exec = await repo.getExec(box.execId);
      if (!exec || !(await hasPro(exec))) continue;
      await syncMailbox(box, Math.min(45_000, deadline - Date.now()));
      synced++;
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return NextResponse.json({ synced, left: queue.length });
}
