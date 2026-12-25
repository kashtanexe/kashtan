import type { CardData } from "@emails/components/layout";
import type { ExecProfile, Pitch, PitchAnswers, PitchScore } from "@/types/domain";
import { cardUrl } from "./links";

export function cardData(exec: ExecProfile, pitch: Pitch, answers: PitchAnswers, score: PitchScore): CardData {
  return { company: answers.companyName, oneLiner: answers.oneLiner, score: score.total, threshold: exec.threshold, tldr: score.tldr, fastTrack: pitch.fastTrack, url: cardUrl(pitch.id) };
}
