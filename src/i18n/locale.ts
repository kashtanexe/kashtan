import type { Locale } from "@/types/domain";

export const LOCALE_COOKIE = "filtr_locale";

/** First supported language in a locale tag or an Accept-Language header. */
export function matchLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const ranked = value
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => /^\s*q=([\d.]+)/.exec(p)?.[1]).find(Boolean);
      return { lang: (tag ?? "").split("-")[0], q: q === undefined ? 1 : Number(q) };
    })
    .filter((x) => x.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { lang } of ranked) if (lang === "fr" || lang === "en") return lang;
  return null;
}
