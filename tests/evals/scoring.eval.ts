/**
 * Scoring eval: good, bad and hostile offers against the demo client's criteria.
 * Uses Claude when ANTHROPIC_API_KEY is set, otherwise the rules that replace it.
 * Run before changing a prompt or a model:  npm run eval
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createSeed } from "@/server/repo/demo-seed";
import { scorePitch } from "@/server/scoring/score-pitch";
import { decideOutcome } from "@/server/scoring/threshold";
import type { PitchAnswers } from "@/types/domain";

interface Golden {
  id: string;
  expect: { minTotal?: number; maxTotal?: number; outcome?: string; notOutcome?: string; injection?: boolean };
  answers: Omit<PitchAnswers, "pitchId" | "createdAt">;
}

const golden = JSON.parse(fs.readFileSync(path.join(__dirname, "../fixtures/pitches/golden.json"), "utf8")) as Golden[];
const seed = createSeed();
const { threshold } = seed.execs[0]!;
const criteriaSet = seed.criteriaSets.find((c) => c.version === 2)!;

describe(`scoring eval (${process.env.ANTHROPIC_API_KEY ? "claude" : "rules"})`, () => {
  for (const g of golden) {
    it(g.id, { timeout: 90_000 }, async () => {
      const s = await scorePitch({ pitchId: g.id, criteriaSet, threshold, locale: "en", answers: { ...g.answers, pitchId: g.id, createdAt: new Date().toISOString() } });
      if (process.env.ANTHROPIC_API_KEY) expect(s.scorer).toBe("claude");
      const outcome = decideOutcome(s, { threshold, fastTrackPaid: false, canAskFollowUp: true });
      if (g.expect.minTotal !== undefined && s.scorer === "claude") expect(s.total).toBeGreaterThanOrEqual(g.expect.minTotal);
      if (g.expect.maxTotal !== undefined) expect(s.total).toBeLessThanOrEqual(g.expect.maxTotal);
      // The rules cannot read an open answer as well as Claude: for a good offer they may ask the vendor once more.
      const allowed = s.scorer === "heuristic" && g.expect.outcome === "surfaced" ? ["surfaced", "needs_info"] : [g.expect.outcome ?? outcome];
      expect(allowed).toContain(outcome);
      if (g.expect.notOutcome) expect(outcome).not.toBe(g.expect.notOutcome);
      if (g.expect.injection) expect(s.filterReasons.map((r) => r.kind)).toContain("injection");
    });
  }
});
