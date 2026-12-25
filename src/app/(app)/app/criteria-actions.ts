"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { criteriaMessages, type ExtractError } from "@/i18n/messages/criteria";
import { getLocale } from "@/i18n/server";
import { CriteriaListSchema } from "@/lib/criteria/schema";
import { features } from "@/lib/env";
import { logger } from "@/lib/logger";
import { formatMoney } from "@/lib/utils";
import { audit } from "@/server/account/audit";
import { getCurrentExec } from "@/server/auth";
import { documentFromText, DocumentReadError, readDocument, type ClientDocument } from "@/server/criteria/document";
import { extractFromDocument, extractFromSentence } from "@/server/criteria/extract";
import { applyChange, suggestCriteriaChanges } from "@/server/criteria/suggest-changes";
import { listPitchViews } from "@/server/pitches/views";
import { withinLimit } from "@/server/rate-limit";
import { getRepo } from "@/server/repo";
import type { CriteriaSource, Criterion } from "@/types/domain";

export type ExtractState =
  | { status: "idle" }
  | { status: "error"; error: ExtractError | "scanned_needs_ai" }
  | { status: "ok"; criteria: Criterion[]; source: CriteriaSource; truncated: boolean };

const fail = (error: ExtractError | "scanned_needs_ai"): ExtractState => ({ status: "error", error });

/** Turns a sentence or a requirements document into criteria. Nothing is saved here. */
export async function extractCriteriaAction(_prev: ExtractState, formData: FormData): Promise<ExtractState> {
  const exec = await getCurrentExec();
  if (!(await withinLimit("criteria:person", exec.id))) return fail("rate_limited");
  const locale = await getLocale();
  try {
    if (formData.get("mode") === "sentence") {
      const sentence = String(formData.get("sentence") ?? "").trim().slice(0, 2_000);
      if (sentence.length < 8) return fail("short");
      const { criteria } = await extractFromSentence(sentence, locale);
      return criteria.length > 0 ? { status: "ok", criteria, source: "sentence", truncated: false } : fail("nothing_found");
    }

    const file = formData.get("file");
    const pasted = String(formData.get("pasted") ?? "").trim();
    let doc: ClientDocument;
    if (file instanceof File && file.size > 0) doc = await readDocument(Buffer.from(await file.arrayBuffer()), file.name);
    else if (pasted.length >= 20) doc = documentFromText(pasted);
    else return fail("short");

    if (doc.scannedPdf && !features.anthropic()) return fail("scanned_needs_ai");
    const { criteria, via } = await extractFromDocument(doc, locale);
    if (criteria.length === 0) return fail(doc.scannedPdf && via === "heuristic" ? "failed" : "nothing_found");
    return { status: "ok", criteria, source: "document", truncated: doc.truncated };
  } catch (err) {
    if (err instanceof DocumentReadError) return fail(err.code);
    logger.error("criteria extraction failed", { err: String(err) });
    return fail("failed");
  }
}

const SOURCES: CriteriaSource[] = ["manual", "template", "sentence", "document"];
const PAGES = ["/app/settings/criteria", "/app/onboarding/criteria"];

export async function saveCriteriaAction(formData: FormData) {
  const exec = await getCurrentExec();
  const back = PAGES.find((p) => p === formData.get("back")) ?? PAGES[0]!;
  let raw: unknown = null;
  try {
    raw = JSON.parse(String(formData.get("criteria") ?? ""));
  } catch {
    // reported as invalid below
  }
  const parsed = CriteriaListSchema.safeParse(raw);
  if (!parsed.success) redirect(`${back}?error=1`);

  const repo = getRepo();
  const dealbreakers = String(formData.get("dealbreakers") ?? "")
    .split(/[\n,]/)
    .map((w) => w.trim().slice(0, 60))
    .filter((w) => w.length >= 2)
    .slice(0, 30);
  await repo.saveCriteria(exec.id, {
    dealbreakers,
    criteria: parsed.data,
    source: SOURCES.find((s) => s === formData.get("source")) ?? "manual",
  });
  await audit(exec, "criteria.saved");
  revalidatePath("/app", "layout");
  redirect(`${back}?saved=1`);
}

/** Applies one suggestion. It is computed again here, so only a current one can be applied. */
export async function applySuggestionAction(formData: FormData) {
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const repo = getRepo();
  const [current, views] = await Promise.all([repo.getCurrentCriteria(exec.id), listPitchViews({ execId: exec.id })]);
  const change = current && suggestCriteriaChanges(current.criteria, views).find((c) => c.criterionId === formData.get("criterionId") && c.kind === formData.get("kind"));
  if (!current || !change) redirect("/app/settings/criteria");
  await repo.saveCriteria(exec.id, {
    dealbreakers: current.dealbreakers,
    source: current.source,
    criteria: applyChange(current.criteria, change, (max) => criteriaMessages[locale].suggestions.priceText(formatMoney(max * 100, "EUR", locale))),
  });
  revalidatePath("/app", "layout");
  redirect("/app/settings/criteria?saved=1");
}
