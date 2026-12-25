import type { Criterion, Locale } from "@/types/domain";

/** Vendor question for a criterion the client typed, or one that came without a question. */
export function defaultQuestion(c: Pick<Criterion, "category" | "text">, locale: Locale): string {
  const text = c.text.replace(/[.\s]+$/, "");
  if (locale === "fr") {
    if (c.category === "budget") return "Quel est votre prix annuel estimé pour ce besoin ?";
    if (c.category === "timing") return `Pouvez-vous tenir ce délai : « ${text} » ?`;
    return `Répondez-vous à cette exigence : « ${text} » ?`;
  }
  if (c.category === "budget") return "What is your estimated yearly price for this need?";
  if (c.category === "timing") return `Can you meet this timing: "${text}"?`;
  return `Do you meet this requirement: "${text}"?`;
}
