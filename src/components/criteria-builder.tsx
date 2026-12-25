"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { FileText, ListChecks, Loader2, MessageSquareText, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { extractCriteriaAction, saveCriteriaAction, type ExtractState } from "@/app/(app)/app/criteria-actions";
import { criteriaMessages } from "@/i18n/messages/criteria";
import { parseEuroAmount } from "@/lib/criteria/money";
import { defaultQuestion } from "@/lib/criteria/question";
import { MAX_SAVED_CRITERIA } from "@/lib/criteria/schema";
import { buildTemplate, TEMPLATE_KEYS } from "@/lib/criteria/templates";
import { cn, randomId } from "@/lib/utils";
import { CRITERION_CATEGORIES, CRITERION_LEVELS, type CriteriaSource, type Criterion, type CriterionLevel, type Locale } from "@/types/domain";

const MAX_FILE_BYTES = 4 * 1024 * 1024;

interface Props {
  locale: Locale;
  initial: Criterion[];
  initialSource: CriteriaSource;
  dealbreakers: string[];
  back: string;
}

export function CriteriaBuilder({ locale, initial, initialSource, dealbreakers, back }: Props) {
  const m = criteriaMessages[locale];
  const [criteria, setCriteria] = useState<Criterion[] | null>(initial.length > 0 ? initial : null);
  const [source, setSource] = useState<CriteriaSource>(initialSource);
  const [notice, setNotice] = useState<string | null>(null);

  function start(list: Criterion[], from: CriteriaSource, message: string | null) {
    setCriteria(list);
    setSource(from);
    setNotice(message);
    window.scrollTo({ top: 0 });
  }

  if (!criteria) return <StartChoices locale={locale} onReady={start} />;
  return (
    <Review
      locale={locale}
      criteria={criteria}
      source={source}
      dealbreakers={dealbreakers}
      back={back}
      notice={notice}
      onChange={setCriteria}
      onRestart={() => setCriteria(null)}
      m={m}
    />
  );
}

// ---------------------------------------------------------------------------
// Step 1: three ways to start
// ---------------------------------------------------------------------------

function StartChoices({ locale, onReady }: { locale: Locale; onReady: (list: Criterion[], from: CriteriaSource, message: string | null) => void }) {
  const m = criteriaMessages[locale];
  const [state, submit, pending] = useActionState<ExtractState, FormData>(extractCriteriaAction, { status: "idle" });
  const [fileName, setFileName] = useState("");
  const [tooLarge, setTooLarge] = useState(false);
  const handled = useRef<ExtractState | null>(null);

  useEffect(() => {
    if (state.status !== "ok" || handled.current === state) return;
    handled.current = state;
    onReady(state.criteria, state.source, [m.review.found(state.criteria.length), state.truncated ? m.truncated : ""].filter(Boolean).join(" "));
  }, [state, onReady, m]);

  // Submitting by hand keeps what was typed when the server answers with an error.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => submit(data));
  }

  const error = tooLarge ? m.errors.too_large : state.status === "error" ? (state.error === "scanned_needs_ai" ? m.scannedNeedsAi : m.errors[state.error]) : null;

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">{m.intro}</p>
      <div aria-live="polite">
        {pending ? (
          <div className="flex items-center gap-2 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> {m.working}
          </div>
        ) : error ? (
          <div role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        ) : null}
      </div>

      <Card className="p-5">
        <form onSubmit={onSubmit} className="space-y-3">
          <input type="hidden" name="mode" value="document" />
          <h2 className="flex items-center gap-2 font-semibold">
            <FileText className="h-5 w-5 text-brand-600" /> {m.document.title}
          </h2>
          <label className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-slate-300 px-4 py-6 text-center hover:border-brand-400 focus-within:ring-2 focus-within:ring-brand-500">
            <span className="break-all text-sm font-medium text-brand-700">{fileName || m.document.choose}</span>
            <span className="text-xs text-slate-500">{m.document.hint}</span>
            <input
              type="file"
              name="file"
              accept=".pdf,.docx,.txt,.md"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setTooLarge(Boolean(f && f.size > MAX_FILE_BYTES));
                setFileName(f?.name ?? "");
              }}
            />
          </label>
          <div>
            <Label htmlFor="pasted">{m.document.paste}</Label>
            <Textarea id="pasted" name="pasted" rows={3} />
          </div>
          <Button type="submit" disabled={pending || tooLarge} className="w-full sm:w-auto">
            {m.document.submit}
          </Button>
          <p className="text-xs text-slate-500">{m.document.privacy}</p>
        </form>
      </Card>

      <Card className="p-5">
        <form onSubmit={onSubmit} className="space-y-3">
          <input type="hidden" name="mode" value="sentence" />
          <h2 className="flex items-center gap-2 font-semibold">
            <MessageSquareText className="h-5 w-5 text-brand-600" />
            <label htmlFor="sentence">{m.sentence.title}</label>
          </h2>
          <Textarea id="sentence" name="sentence" rows={2} maxLength={2000} placeholder={m.sentence.placeholder} className="min-h-[64px]" />
          <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            {m.sentence.submit}
          </Button>
        </form>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="flex items-center gap-2 font-semibold">
          <ListChecks className="h-5 w-5 text-brand-600" /> {m.template.title}
        </h2>
        <p className="text-sm text-slate-500">{m.template.hint}</p>
        <div className="flex flex-wrap gap-2">
          {TEMPLATE_KEYS.map((key) => (
            <Button key={key} type="button" variant="outline" disabled={pending} onClick={() => onReady(buildTemplate(key, locale), "template", null)}>
              {m.templates[key]}
            </Button>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2: one line per criterion, three buttons
// ---------------------------------------------------------------------------

function Review(props: {
  locale: Locale;
  criteria: Criterion[];
  source: CriteriaSource;
  dealbreakers: string[];
  back: string;
  notice: string | null;
  onChange: (list: Criterion[]) => void;
  onRestart: () => void;
  m: (typeof criteriaMessages)[Locale];
}) {
  const { locale, criteria, m, onChange } = props;
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const count = (level: CriterionLevel) => criteria.filter((c) => c.level === level).length;
  const usable = count("must") + count("nice") > 0 && criteria.every((c) => c.text.trim().length >= 2);
  const update = (id: string, patch: Partial<Criterion>) => onChange(criteria.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  function add() {
    const text = draft.trim();
    if (text.length < 2 || criteria.length >= MAX_SAVED_CRITERIA) return;
    const maxEur = parseEuroAmount(text);
    const base = { category: maxEur ? ("budget" as const) : ("need" as const), text };
    onChange([
      ...criteria,
      { ...base, id: randomId("crt"), level: "must", question: defaultQuestion(base, locale), answerType: maxEur ? "amount" : "yes_no", maxEur, sourceQuote: null, sourcePage: null },
    ]);
    setDraft("");
  }

  return (
    <form action={saveCriteriaAction} className="space-y-6">
      <input type="hidden" name="back" value={props.back} />
      <input type="hidden" name="source" value={props.source} />
      <input type="hidden" name="criteria" value={JSON.stringify(criteria)} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">{props.notice ?? m.review.summary(count("must"), count("nice"))}</p>
        <Button type="button" variant="ghost" size="sm" onClick={props.onRestart}>
          <RotateCcw className="h-4 w-4" /> {m.review.restart}
        </Button>
      </div>

      {CRITERION_CATEGORIES.map((category) => {
        const items = criteria.filter((c) => c.category === category);
        if (items.length === 0) return null;
        return (
          <section key={category} aria-label={m.categories[category]}>
            <h2 className="mb-2 text-sm font-semibold text-slate-500">{m.categories[category]}</h2>
            <Card className="divide-y divide-slate-100">
              {items.map((c) => (
                <div key={c.id} className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-sm font-medium", c.level === "ignore" ? "text-slate-400 line-through" : "text-slate-900")}>{c.text}</p>
                      {c.sourceQuote && c.sourceQuote !== c.text ? (
                        <p className="mt-1 text-xs text-slate-500">
                          “{c.sourceQuote}”{c.sourcePage ? ` (${m.review.page(c.sourcePage)})` : ""}
                        </p>
                      ) : c.sourcePage ? (
                        <p className="mt-1 text-xs text-slate-500">{m.review.page(c.sourcePage)}</p>
                      ) : null}
                      <button type="button" className="mt-1 inline-flex min-h-8 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900" aria-expanded={editing === c.id} onClick={() => setEditing(editing === c.id ? null : c.id)}>
                        <Pencil className="h-3 w-3" /> {editing === c.id ? m.review.done : m.review.edit}
                      </button>
                    </div>
                    <LevelPicker name={`level-${c.id}`} label={c.text} value={c.level} labels={m.levels} onChange={(level) => update(c.id, { level })} />
                  </div>
                  {editing === c.id ? (
                    <div className="mt-3 space-y-3 rounded-lg bg-slate-50 p-3">
                      <div>
                        <Label htmlFor={`text-${c.id}`}>{m.review.criterion}</Label>
                        <Input id={`text-${c.id}`} value={c.text} maxLength={300} onChange={(e) => update(c.id, { text: e.target.value })} />
                      </div>
                      <div>
                        <Label htmlFor={`question-${c.id}`}>{m.review.question}</Label>
                        <Textarea id={`question-${c.id}`} value={c.question} maxLength={400} rows={2} className="min-h-[56px]" onChange={(e) => update(c.id, { question: e.target.value })} />
                      </div>
                      {c.category === "budget" ? (
                        <div>
                          <Label htmlFor={`max-${c.id}`}>{m.review.ceiling}</Label>
                          <Input id={`max-${c.id}`} type="number" inputMode="numeric" min={1} max={1_000_000_000} value={c.maxEur ?? ""} onChange={(e) => update(c.id, { maxEur: Math.min(1_000_000_000, Math.round(Number(e.target.value))) || null })} />
                        </div>
                      ) : null}
                      <Button type="button" variant="ghost" size="sm" className="text-rose-700" onClick={() => onChange(criteria.filter((x) => x.id !== c.id))}>
                        <Trash2 className="h-4 w-4" /> {m.review.remove}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </Card>
          </section>
        );
      })}

      <div>
        <Label htmlFor="add-criterion">{m.review.add}</Label>
        <div className="flex gap-2">
          <Input
            id="add-criterion"
            value={draft}
            maxLength={300}
            placeholder={m.review.addPlaceholder}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              add();
            }}
          />
          <Button type="button" variant="outline" onClick={add}>
            <Plus className="h-4 w-4" /> {m.review.addButton}
          </Button>
        </div>
      </div>

      <div>
        <Label htmlFor="dealbreakers">{m.review.dealbreakers}</Label>
        <Input id="dealbreakers" name="dealbreakers" defaultValue={props.dealbreakers.join(", ")} />
        <p className="field-hint">{m.review.dealbreakersHint}</p>
      </div>

      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] -mx-4 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0 lg:bottom-0">
        <Button type="submit" size="lg" disabled={!usable} className="w-full sm:w-auto">
          {m.review.save}
        </Button>
        <span className="mt-2 block text-xs text-slate-500 sm:ml-3 sm:mt-0 sm:inline">{usable ? m.review.summary(count("must"), count("nice")) : m.review.needOne}</span>
      </div>
    </form>
  );
}

const LEVEL_STYLE: Record<CriterionLevel, string> = {
  must: "has-[:checked]:bg-brand-600 has-[:checked]:text-white",
  nice: "has-[:checked]:bg-brand-100 has-[:checked]:text-brand-900",
  ignore: "has-[:checked]:bg-slate-200 has-[:checked]:text-slate-700",
};

function LevelPicker({ name, label, value, labels, onChange }: { name: string; label: string; value: CriterionLevel; labels: Record<CriterionLevel, string>; onChange: (level: CriterionLevel) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid shrink-0 grid-cols-3 overflow-hidden rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 sm:w-80">
      {CRITERION_LEVELS.map((level) => (
        <label
          key={level}
          className={cn("flex min-h-10 cursor-pointer items-center justify-center border-r border-slate-200 px-1 text-center last:border-r-0 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-brand-500", LEVEL_STYLE[level])}
        >
          <input type="radio" name={name} value={level} checked={value === level} onChange={() => onChange(level)} className="sr-only" />
          {labels[level]}
        </label>
      ))}
    </div>
  );
}
