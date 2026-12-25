import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getLocale } from "@/i18n/server";
import { features } from "@/lib/env";
import { slugify } from "@/lib/utils";
import { getSupabaseServer } from "@/lib/supabase/server";
import { newOrganization } from "@/server/account/team";
import { getRepo } from "@/server/repo";
import { DEMO_EXEC_ID } from "@/server/repo/demo-seed";
import { DEFAULT_THRESHOLD } from "@/server/scoring/threshold";
import type { ExecProfile } from "@/types/domain";

/**
 * The signed-in exec. Demo mode: the seeded demo exec (no login).
 * Supabase mode: the magic-link user; their exec profile is claimed by email
 * (e.g. the seeded one) or created on first visit. Kept for the request, because a page and
 * its layout ask at the same time and would each create a profile.
 */
export const getCurrentExec = cache(async (): Promise<ExecProfile> => {
  const repo = getRepo();
  if (!features.supabase()) {
    const exec = (await repo.getExec(DEMO_EXEC_ID)) ?? (await repo.listExecs())[0];
    if (!exec) throw new Error("Demo store is empty");
    return exec;
  }
  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const mine = await repo.getExecByUserId(user.id);
  if (mine) return mine;

  const email = (user.email ?? "").toLowerCase();
  const unclaimed = (await repo.listExecs()).find((e) => !e.userId && e.email.toLowerCase() === email);
  if (unclaimed) return repo.updateExec(unclaimed.id, { userId: user.id });

  const domain = email.split("@")[1] ?? "example.com";
  const org = await repo.createOrganization(newOrganization(domain, domain));
  const local = email.split("@")[0] ?? "exec";
  let slug = slugify(local) || "exec";
  if ((await repo.getExecBySlug(slug)) || (await repo.getExecByAlias(slug.replace(/-/g, ".")))) slug = `${slug}-${randomLetters(4)}`;
  return repo.createExec({
    orgId: org.id,
    userId: user.id,
    role: "admin",
    slug,
    fullName: local.replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    title: "",
    email,
    companyName: "",
    companySize: "",
    timezone: "Europe/Paris",
    locale: await getLocale(),
    bio: "",
    threshold: DEFAULT_THRESHOLD,
    autoUnlock: false,
    autoUnlockDailyCap: 2,
    calendarUrl: "",
    fastTrackEnabled: false,
    fastTrackPriceCents: 3000,
    currency: "EUR",
    charityEnabled: false,
    charityName: "",
    aliasLocalPart: slug.replace(/-/g, "."),
    aliasSecret: randomLetters(8),
    verifiedAddresses: [email],
    onboardedAt: null,
  });
});

/** The alias secret decides who may forward mail in, so it must not be guessable. */
function randomLetters(length: number): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from({ length }, () => alphabet[randomInt(alphabet.length)]).join("");
}
