import { NextResponse } from "next/server";
import { availableProviders } from "@/lib/mailbox";
import { appUrl } from "@/lib/env";
import { hasPro } from "@/server/account/plan";
import { getCurrentExec } from "@/server/auth";
import { beginConnection } from "@/server/mailbox/connection";
import { MAILBOX_COOKIE } from "../../cookie";

/** POST, so that a link on another site cannot start a connection. */
export async function POST(_req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const wanted = (await params).provider;
  const provider = availableProviders().find((p) => p === wanted);
  const page = `${appUrl()}/app/settings/mailbox`;
  if (!provider) return NextResponse.redirect(page, 303);
  const exec = await getCurrentExec();
  if (!(await hasPro(exec))) return NextResponse.redirect(`${page}?error=not_pro`, 303);
  const { url, verifier } = beginConnection(exec, provider);
  const res = NextResponse.redirect(url, 303);
  res.cookies.set(MAILBOX_COOKIE, verifier, { httpOnly: true, secure: appUrl().startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/mailbox" });
  return res;
}
