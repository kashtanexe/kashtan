"use server";

import { redirect } from "next/navigation";
import { appUrl, isDemoMode } from "@/lib/env";
import { logger } from "@/lib/logger";
import { safeNext } from "@/lib/safe-next";
import { getSupabaseServer } from "@/lib/supabase/server";
import { visitorIp, withinLimit } from "@/server/rate-limit";

export async function requestMagicLink(formData: FormData) {
  if (isDemoMode()) redirect("/app");
  const next = safeNext(String(formData.get("next") ?? ""));
  const fail = (error: string): never => redirect(`/login?${new URLSearchParams({ error, next })}`);
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("email");
  if (!(await withinLimit("login:ip", await visitorIp())) || !(await withinLimit("login:email", email))) fail("rate_limited");
  const supabase = await getSupabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${appUrl()}/auth/callback?${new URLSearchParams({ next })}` },
  });
  if (error) {
    logger.warn("sign-in link not sent", { err: error.message });
    fail("failed");
  }
  redirect(`/login?${new URLSearchParams({ sent: email })}`);
}

export async function signOut() {
  if (!isDemoMode()) {
    const supabase = await getSupabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/");
}
