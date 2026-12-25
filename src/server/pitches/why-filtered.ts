import { pitchMessages } from "@/i18n/messages/pitch";
import type { Locale, PitchScore } from "@/types/domain";

/** Every reason a pitch was kept out, most important first. Never empty. */
export function whyFiltered(score: Pick<PitchScore, "filterReasons" | "verdicts" | "total">, threshold: number, locale: Locale): string[] {
  const m = pitchMessages[locale];
  if (score.filterReasons.length > 0) return score.filterReasons.map(m.filterReason);
  const unclear = score.verdicts.filter((v) => v.level === "must" && v.verdict === "unproven").map((v) => m.unclear(v.text));
  return unclear.length > 0 ? unclear : [m.belowThreshold(score.total, threshold)];
}
