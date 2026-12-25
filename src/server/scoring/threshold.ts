import type { PitchScore } from "@/types/domain";
import { bestCaseTotal } from "./total";

export const DEFAULT_THRESHOLD = 70;

export type Outcome = "surfaced" | "filtered" | "needs_info";

/**
 * surfaced = shown to the exec. A paid review is always shown. When an indispensable point is
 * only unclear, and the answer could change the result, the vendor gets one follow-up question.
 */
export function decideOutcome(score: Pick<PitchScore, "total" | "filterReasons" | "verdicts">, opts: { threshold: number; fastTrackPaid: boolean; canAskFollowUp: boolean }): Outcome {
  if (opts.fastTrackPaid) return "surfaced";
  if (score.filterReasons.length > 0) return "filtered";
  const unclear = score.verdicts.some((v) => v.level === "must" && v.verdict === "unproven");
  if (unclear) return opts.canAskFollowUp && bestCaseTotal(score.verdicts) >= opts.threshold ? "needs_info" : "filtered";
  return score.total >= opts.threshold ? "surfaced" : "filtered";
}

/** Threshold that would have shown about `targetPerWeek` pitches over the scored history. */
export function suggestThreshold(totals: number[], weeks: number, targetPerWeek = 2): number {
  if (totals.length === 0 || weeks <= 0) return DEFAULT_THRESHOLD;
  const sorted = [...totals].sort((a, b) => b - a);
  const k = Math.max(1, Math.round(targetPerWeek * weeks));
  return Math.max(50, Math.min(95, sorted[Math.min(sorted.length, k) - 1]!));
}
