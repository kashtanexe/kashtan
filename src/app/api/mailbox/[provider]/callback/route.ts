import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/lib/env";
import { enqueue } from "@/lib/jobs";
import { logger } from "@/lib/logger";
import { availableProviders } from "@/lib/mailbox";
import { hasPro } from "@/server/account/plan";
import { getCurrentExec } from "@/server/auth";
import { finishConnection } from "@/server/mailbox/connection";
import { syncMailbox } from "@/server/mailbox/sync";
import { MAILBOX_COOKIE } from "../../cookie";

export const maxDuration = 300;

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const wanted = (await params).provider;
  const provider = availableProviders().find((p) => p === wanted);
  const back = (query: string) => {
    const res = NextResponse.redirect(`${appUrl()}/app/settings/mailbox?${query}`);
    res.cookies.set(MAILBOX_COOKIE, "", { path: "/api/mailbox", maxAge: 0 });
    return res;
  };
  const query = req.nextUrl.searchParams;
  if (query.get("error")) return back("error=refused");
  const [code, state, verifier] = [query.get("code"), query.get("state"), req.cookies.get(MAILBOX_COOKIE)?.value];
  if (!provider || !code || !state || !verifier) return back("error=failed");
  const exec = await getCurrentExec();
  if (!(await hasPro(exec))) return back("error=not_pro");
  try {
    const box = await finishConnection(exec, provider, { code, state, verifier });
    if (!box) return back("error=failed");
    // The example mailbox answers at once, so its result can be shown straight away.
    if (provider === "demo") await syncMailbox(box);
    else enqueue("first mailbox sync", () => syncMailbox(box, 240_000));
    return back("connected=1");
  } catch (err) {
    logger.error("mailbox connection failed", { provider, err: String(err) });
    return back("error=failed");
  }
}
