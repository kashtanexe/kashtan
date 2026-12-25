"use server";

import { cookies } from "next/headers";
import { matchLocale, LOCALE_COOKIE } from "./locale";

export async function setLocaleAction(value: string) {
  const locale = matchLocale(value);
  if (!locale) return;
  // Setting a cookie in a server action re-renders the current page in the new language.
  (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}
