/** Lower-case, without accents: for comparing words. */
export function fold(s: string): string {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Ignores case, spacing, line breaks and curly quotes: for checking that a quote is genuine. */
export function squash(s: string): string {
  return s.normalize("NFKC").replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[\s\u00ad]+/g, "").toLowerCase();
}

/** Whole-word / whole-phrase match, whatever the case and accents. */
export function containsTerm(haystack: string, term: string): boolean {
  const t = fold(term).trim();
  if (!t) return false;
  const pattern = t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "[\\s-]+");
  return new RegExp(`(^|[^a-z0-9])${pattern}($|[^a-z0-9])`).test(fold(haystack));
}

export function escapeHtml(s: string | null | undefined): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
