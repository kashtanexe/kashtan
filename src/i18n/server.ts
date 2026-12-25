import { cookies, headers } from "next/headers";
import type { Locale } from "@/types/domain";
import { LOCALE_COOKIE, matchLocale } from "./locale";

/** Visitor's language: explicit choice first, then the browser's preference. */
export async function getLocale(): Promise<Locale> {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  return matchLocale(chosen) ?? matchLocale((await headers()).get("accept-language")) ?? "en";
}
