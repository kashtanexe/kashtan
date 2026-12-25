import type { PitchAnswers } from "@/types/domain";

/** Everything the vendor wrote. Evidence must be found word for word in one of these. */
export function vendorTexts(answers: PitchAnswers, originalEmail: string): string[] {
  return [
    answers.oneLiner,
    answers.proofText,
    ...answers.answers.map((a) => a.text),
    ...(answers.followUp?.items.map((i) => i.reply) ?? []),
    originalEmail,
  ].filter((t) => t.trim());
}
