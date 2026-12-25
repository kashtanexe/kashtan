import { z } from "zod";
import { CRITERION_ANSWER_TYPES, CRITERION_CATEGORIES, CRITERION_LEVELS } from "@/types/domain";

export const MAX_EXTRACTED_CRITERIA = 25;
export const MAX_SAVED_CRITERIA = 40;

export const CriterionSchema = z.object({
  id: z.string().min(1).max(40),
  category: z.enum(CRITERION_CATEGORIES),
  text: z.string().trim().min(2).max(300),
  level: z.enum(CRITERION_LEVELS),
  question: z.string().trim().max(400),
  answerType: z.enum(CRITERION_ANSWER_TYPES),
  maxEur: z.number().int().positive().max(1_000_000_000).nullable(),
  sourceQuote: z.string().max(600).nullable(),
  sourcePage: z.number().int().positive().nullable(),
});

export const CriteriaListSchema = z
  .array(CriterionSchema)
  .max(MAX_SAVED_CRITERIA)
  .refine((list) => list.some((c) => c.level !== "ignore"), "empty")
  .refine((list) => new Set(list.map((c) => c.id)).size === list.length, "duplicate");
