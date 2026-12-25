import type Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { logger } from "@/lib/logger";
import { getAnthropic } from "./anthropic";

export interface StructuredRequest<T extends z.ZodType> {
  /** Name used in logs. */
  job: string;
  model: string;
  effort: "low" | "medium" | "high";
  system: string;
  content: Anthropic.Beta.Messages.BetaContentBlockParam[];
  schema: T;
  maxTokens?: number;
  timeoutMs?: number;
}

/**
 * One request that must answer with JSON matching `schema`. Returns null on any failure
 * (refusal, cut-off, schema mismatch, network) so callers can use their own fallback.
 * If the model's safety system declines, the API retries on another Claude model.
 */
export async function askStructured<T extends z.ZodType>(req: StructuredRequest<T>): Promise<z.infer<T> | null> {
  try {
    const { betaZodOutputFormat } = await import("@anthropic-ai/sdk/helpers/beta/zod");
    const res = await getAnthropic().beta.messages.parse(
      {
        model: req.model,
        max_tokens: req.maxTokens ?? 16_000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: req.system,
        messages: [{ role: "user", content: req.content }],
        output_config: { format: betaZodOutputFormat(req.schema), effort: req.effort },
      },
      { timeout: req.timeoutMs ?? 60_000 },
    );
    if (res.stop_reason !== "end_turn" || res.parsed_output == null) {
      logger.warn("claude gave no usable output", { job: req.job, stop: res.stop_reason });
      return null;
    }
    return req.schema.parse(res.parsed_output) as z.infer<T>;
  } catch (err) {
    logger.error("claude request failed", { job: req.job, err: String(err) });
    return null;
  }
}
