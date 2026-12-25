import { criteriaToAsk } from "@/lib/criteria/questions";
import { models } from "@/lib/env";
import type { CriteriaSet, CriterionVerdict, FilterReason, Locale, PitchAnswers, PitchScore, RecommendedAction } from "@/types/domain";
import { detectInjection } from "./injection";
import { judgeWithClaude, PROMPT_VERSION } from "./judge";
import { dealbreakerHits, heuristicVerdict, ruleVerdict, toVerdict, type ActiveCriterion } from "./rules";
import { computeTotal } from "./total";
import { vendorTexts } from "./vendor-text";

export interface ScoreInput {
  pitchId: string;
  criteriaSet: Pick<CriteriaSet, "criteria" | "dealbreakers" | "version">;
  answers: PitchAnswers;
  /** The email the vendor first sent, if any. */
  originalEmail?: string;
  /** Language of the summary. */
  locale: Locale;
  threshold: number;
  now?: Date;
}

/**
 * Three steps: rules settle the facts, the AI judges each remaining criterion with a quote,
 * and code computes the total. Without the AI, simple rules replace it.
 */
export async function scorePitch(input: ScoreInput): Promise<PitchScore> {
  const { answers, criteriaSet, locale } = input;
  const email = input.originalEmail ?? "";
  const asked = new Set(criteriaToAsk(criteriaSet.criteria).map((c) => c.id));
  const active = criteriaSet.criteria.filter((c): c is ActiveCriterion => c.level !== "ignore");

  const settled = new Map(active.map((c) => [c.id, ruleVerdict(c, answers)]));
  const open = active.filter((c) => !settled.get(c.id));
  const judged = await judgeWithClaude({ criteria: open, answers, originalEmail: email, locale });

  const verdicts = active
    .map((c) => toVerdict(c, settled.get(c.id) ?? (judged ? (judged.verdicts.get(c.id) ?? { verdict: "unproven", evidence: null }) : heuristicVerdict(c, answers, email))))
    // A wish the vendor was never asked about must not count against them.
    .filter((v) => v.verdict !== "unproven" || asked.has(v.criterionId));

  const filterReasons: FilterReason[] = [
    ...(judged?.injection || detectInjection([answers.companyName, answers.proofUrl, ...vendorTexts(answers, email)].join("\n")) ? [{ kind: "injection" } as const] : []),
    ...dealbreakerHits(criteriaSet.dealbreakers, answers, email).map((word) => ({ kind: "dealbreaker", word }) as const),
    ...verdicts.filter((v) => v.level === "must" && v.verdict === "not_met").map((v) => ({ kind: "must_not_met", criterionId: v.criterionId, text: v.text }) as const),
  ];
  const total = filterReasons.some((r) => r.kind === "injection") ? 0 : computeTotal(verdicts);

  return {
    pitchId: input.pitchId,
    total,
    verdicts,
    filterReasons,
    tldr: judged && judged.summary.length === 2 ? judged.summary : plainSummary(answers, verdicts, locale),
    recommendedAction: recommend(total, filterReasons, input.threshold),
    scorer: judged ? "claude" : "heuristic",
    model: judged ? models().scoring : "rules-v2",
    promptVersion: PROMPT_VERSION,
    criteriaVersion: criteriaSet.version,
    createdAt: (input.now ?? new Date()).toISOString(),
  };
}

function recommend(total: number, reasons: FilterReason[], threshold: number): RecommendedAction {
  if (reasons.length > 0) return "pass";
  return total >= threshold ? "accept" : total >= threshold - 20 ? "review" : "pass";
}

function plainSummary(answers: PitchAnswers, verdicts: CriterionVerdict[], locale: Locale): string[] {
  const met = verdicts.filter((v) => v.verdict === "met").length;
  const gap = [...verdicts].sort((a, b) => (a.level === b.level ? 0 : a.level === "must" ? -1 : 1)).find((v) => v.verdict !== "met");
  const counts = locale === "fr" ? `${met} critères remplis sur ${verdicts.length}` : `${met} of ${verdicts.length} criteria met`;
  const missing = gap ? (locale === "fr" ? `. À vérifier : ${gap.text}` : `. To check: ${gap.text}`) : "";
  return [answers.oneLiner, `${counts}${missing}`];
}
