/**
 * Largest euro amount written in a sentence, in French or English notation:
 * "€200k", "200 k€", "200 000 €", "EUR 1.5m", "1,5 M€". Null when no amount is stated.
 */
export function parseEuroAmount(text: string): number | null {
  const re = /(€|\beur(?:os?)?\b)?\s*(\d[\d\s.,\u00a0\u202f]*)\s*(k|m|mio|millions?)?\s*(€|\beur(?:os?)?\b)?/gi;
  let best: number | null = null;
  for (const m of text.matchAll(re)) {
    if (!m[1] && !m[4]) continue;
    const value = parseNumber(m[2]!);
    if (value === null) continue;
    const unit = m[3]?.toLowerCase();
    const eur = Math.round(value * (unit === "k" ? 1_000 : unit ? 1_000_000 : 1));
    if (eur > 0 && (best === null || eur > best)) best = eur;
  }
  return best;
}

function parseNumber(raw: string): number | null {
  let s = raw.replace(/[\s\u00a0\u202f]/g, "").replace(/[.,]+$/, "");
  // A separator followed by exactly three digits groups thousands; otherwise it is a decimal mark.
  s = s.replace(/[.,](?=\d{3}(?:[.,]|$))/g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
