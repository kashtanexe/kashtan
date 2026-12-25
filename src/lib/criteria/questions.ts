import type { Criterion } from "@/types/domain";

/** Enough to judge a vendor in about two minutes. Indispensable criteria always come first. */
const TARGET_QUESTIONS = 10;
const MAX_QUESTIONS = 15;

const active = (criteria: Criterion[], level: "must" | "nice") => criteria.filter((c) => c.level === level && !isPriceCriterion(c));

/** The form always asks for one yearly price, so a price criterion needs no question of its own. */
export function isPriceCriterion(c: Pick<Criterion, "category" | "answerType">): boolean {
  return c.category === "budget" && c.answerType === "amount";
}

/** The criteria a vendor is asked about, in the order shown. */
export function criteriaToAsk(criteria: Criterion[]): Criterion[] {
  const musts = active(criteria, "must").slice(0, MAX_QUESTIONS);
  return [...musts, ...active(criteria, "nice").slice(0, Math.max(0, TARGET_QUESTIONS - musts.length))];
}
