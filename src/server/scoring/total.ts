import type { CriterionVerdict, Verdict } from "@/types/domain";

/** An indispensable criterion counts three times a wished one. */
const WEIGHT = { must: 3, nice: 1 } as const;
const POINTS: Record<Verdict, number> = { met: 1, partly: 0.5, not_met: 0, unproven: 0 };

/** 0-100. The AI never sees or sets this number. */
export function computeTotal(verdicts: Pick<CriterionVerdict, "level" | "verdict">[]): number {
  const possible = verdicts.reduce((n, v) => n + WEIGHT[v.level], 0);
  if (possible === 0) return 0;
  return Math.round((100 * verdicts.reduce((n, v) => n + WEIGHT[v.level] * POINTS[v.verdict], 0)) / possible);
}

/** Total if every unclear indispensable criterion turned out to be met. */
export function bestCaseTotal(verdicts: CriterionVerdict[]): number {
  return computeTotal(verdicts.map((v) => (v.level === "must" && v.verdict === "unproven" ? { ...v, verdict: "met" } : v)));
}
