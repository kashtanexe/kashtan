import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/route-auth";
import { getRepo } from "@/server/repo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Daily: applies the retention periods promised in the privacy policy. */
export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await getRepo().purgeOldData();
  return NextResponse.json({ ok: true });
}
