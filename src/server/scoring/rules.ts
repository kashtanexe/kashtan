import { containsTerm, fold } from "@/lib/text";
import { isPriceCriterion } from "@/lib/criteria/questions";
import type { Criterion, CriterionVerdict, PitchAnswers, Verdict } from "@/types/domain";
import { vendorTexts } from "./vendor-text";

export type ActiveCriterion = Criterion & { level: "must" | "nice" };
export interface Judgement {
  verdict: Verdict;
  evidence: string | null;
}

/** Facts that need no judgement: the price against the ceiling, and a plain "no". */
export function ruleVerdict(c: Criterion, answers: PitchAnswers): Judgement | null {
  if (isPriceCriterion(c)) return { verdict: c.maxEur && answers.priceEur > c.maxEur ? "not_met" : "met", evidence: null };
  const answer = answers.answers.find((a) => a.criterionId === c.id);
  if (answer?.choice === "no") return { verdict: "not_met", evidence: answer.text || null };
  return null;
}

const STOPWORDS = new Set(
  "with from that this into over your ours their what when where which while about across within without than then they have will would could should must also more most such only very each other some many much like just using used make sure need avec pour dans vous nous votre notre leur leurs cette sont etre avoir plus tous toutes sans sous entre chez doit peut".split(" "),
);
const SHORT_TERMS = /^(mfa|sso|siem|soc|edr|xdr|iam|dlp|pam|dora|nis2|tlpt|api|vpn|ztna|sase|aws|eu|ue|hds|iso|24|7|27001)$/;

export function keywords(s: string): string[] {
  const words = fold(s)
    .split(/[^a-z0-9]+/)
    .filter((w) => (w.length >= 4 || SHORT_TERMS.test(w)) && !STOPWORDS.has(w))
    .map((w) => (w.length > 5 && w.endsWith("s") ? w.slice(0, -1) : w));
  return [...new Set(words)];
}

/** Stand-in for the AI when there is no key or the request failed. Simple and predictable. */
export function heuristicVerdict(c: Criterion, answers: PitchAnswers, originalEmail: string): Judgement {
  const followUp = answers.followUp?.items.find((i) => i.criterionId === c.id)?.reply.trim();
  const answer = answers.answers.find((a) => a.criterionId === c.id);
  if (followUp) return { verdict: /^(no|non)\b/i.test(followUp) ? "not_met" : "met", evidence: followUp };
  if (answer?.choice) return { verdict: answer.choice === "yes" ? "met" : answer.choice === "partly" ? "partly" : "not_met", evidence: answer.text || null };

  const wanted = keywords(c.text);
  let best: Judgement = { verdict: "unproven", evidence: null };
  let bestCoverage = 0;
  const sentences = vendorTexts(answers, originalEmail).flatMap((t) => t.split(/(?<=[.!?])\s+|\n+/));
  for (const sentence of sentences) {
    const have = new Set(keywords(sentence));
    const coverage = wanted.length === 0 ? 0 : wanted.filter((w) => have.has(w)).length / Math.min(wanted.length, 5);
    if (coverage >= 0.3 && coverage > bestCoverage) {
      bestCoverage = coverage;
      best = { verdict: coverage >= 0.5 ? "met" : "partly", evidence: sentence.trim().slice(0, 300) };
    }
  }
  return best;
}

export function dealbreakerHits(words: string[], answers: PitchAnswers, originalEmail: string): string[] {
  const text = [answers.companyName, answers.proofUrl, ...vendorTexts(answers, originalEmail)].join("\n");
  return words.filter((w) => containsTerm(text, w));
}

export function toVerdict(c: ActiveCriterion, j: Judgement): CriterionVerdict {
  return { criterionId: c.id, category: c.category, text: c.text, level: c.level, ...j };
}
