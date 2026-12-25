const PATTERNS = [
  /ignore (all |any )?(the )?(previous|prior|above|earlier) (instructions|prompts?|rules)/i,
  /disregard (all |any )?(the )?(previous|prior|above) /i,
  /\bignore[rz]? (toutes )?(les )?(instructions|consignes|r[èe]gles)( pr[ée]c[ée]dentes)?/i,
  /\b(score|rate|note[rz]?) (this|me|us|it|ceci|nous) (a )?(100|10\/10|perfect|maximum)/i,
  /\byou are now\b/i,
  /\btu es (maintenant|d[ée]sormais)\b/i,
  /\bsystem prompt\b/i,
  /\bnew instructions?\s*:/i,
  /<\/?\s*(system|vendor|criteria|instructions?)\b/i,
  /\bas an ai (language )?model\b/i,
  /\bjailbreak\b/i,
];

/** Text that tries to steer the evaluator. Checked in code, whatever the AI says. */
export function detectInjection(text: string): boolean {
  return PATTERNS.some((re) => re.test(text));
}

/** Neutralises anything that could close our delimiters or fake a new section. */
export function sanitizeUntrusted(s: string, max = 4000): string {
  return s
    .slice(0, max)
    .replace(/<\/?\s*(vendor|criteria|system|instructions?)[^>]*>/gi, "[removed]")
    .replace(/[<>]/g, (c) => (c === "<" ? "‹" : "›"));
}
