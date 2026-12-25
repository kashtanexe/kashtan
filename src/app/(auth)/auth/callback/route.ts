import { NextResponse, type NextRequest } from "next/server";
import { appUrl, isDemoMode } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";
import { getSupabaseServer } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  if (isDemoMode()) return NextResponse.redirect(`${appUrl()}/app`);
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await getSupabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${appUrl()}${safeNext(searchParams.get("next"))}`);
  }
  return NextResponse.redirect(`${appUrl()}/login?error=link`);
}
