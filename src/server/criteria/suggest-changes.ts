import { isPriceCriterion } from "@/lib/criteria/questions";
import type { Criterion, PitchView } from "@/types/domain";

/** What past decisions say about the criteria. Nothing changes until the client confirms. */
export type CriteriaChange =
  | { kind: "lower_ceiling"; criterionId: string; text: string; from: number; to: number; count: number }
  | { kind: "make_must"; criterionId: string; text: string; count: number }
  | { kind: "make_nice"; criterionId: string; text: string; count: number };

const MIN_BUDGET_PASSES = 2;
const MIN_ACCEPTED_AGAINST_MUST = 2;
const MIN_DECLINED_FOR_WISH = 3;

export function suggestCriteriaChanges(criteria: Criterion[], views: PitchView[]): CriteriaChange[] {
  const accepted = views.filter((v) => v.decision?.action === "accept" && v.score && v.answers);
  const declined = views.filter((v) => v.decision?.action === "pass" && v.score && v.answers);
  const verdict = (v: PitchView, id: string) => v.score!.verdicts.find((x) => x.criterionId === id)?.verdict;
  const changes: CriteriaChange[] = [];

  for (const c of criteria) {
    if (isPriceCriterion(c)) {
      if (!c.maxEur) continue;
      const tooExpensive = declined.filter((v) => v.decision!.reasonCode === "budget" && v.answers!.priceEur <= c.maxEur!).map((v) => v.answers!.priceEur);
      const highestAccepted = Math.max(0, ...accepted.map((v) => v.answers!.priceEur));
      if (tooExpensive.length < MIN_BUDGET_PASSES) continue;
      const to = roundDown(Math.min(...tooExpensive) - 1);
      if (to >= highestAccepted && to > 0) changes.push({ kind: "lower_ceiling", criterionId: c.id, text: c.text, from: c.maxEur, to, count: tooExpensive.length });
    } else if (c.level === "nice") {
      const missing = declined.filter((v) => ["not_met", "unproven"].includes(verdict(v, c.id) ?? ""));
      const alwaysMet = accepted.length > 0 && accepted.every((v) => verdict(v, c.id) === "met");
      if (missing.length >= MIN_DECLINED_FOR_WISH && alwaysMet) changes.push({ kind: "make_must", criterionId: c.id, text: c.text, count: missing.length });
    } else if (c.level === "must") {
      const against = accepted.filter((v) => verdict(v, c.id) === "not_met");
      if (against.length >= MIN_ACCEPTED_AGAINST_MUST) changes.push({ kind: "make_nice", criterionId: c.id, text: c.text, count: against.length });
    }
  }
  return changes;
}

/** Two significant digits: 47,999 becomes 47,000. */
function roundDown(n: number): number {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1);
  return Math.floor(n / step) * step;
}

export function applyChange(criteria: Criterion[], change: CriteriaChange, priceText: (max: number) => string): Criterion[] {
  return criteria.map((c) => {
    if (c.id !== change.criterionId) return c;
    if (change.kind === "lower_ceiling") return { ...c, maxEur: change.to, text: priceText(change.to), sourceQuote: null, sourcePage: null };
    return { ...c, level: change.kind === "make_must" ? "must" : "nice" };
  });
}
