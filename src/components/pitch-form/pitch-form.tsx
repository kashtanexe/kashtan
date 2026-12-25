"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { vendorMessages } from "@/i18n/messages/vendor";
import type { FieldError } from "@/server/pitches/submit-brief";
import { ANSWER_CHOICES, type CriterionAnswerType, type Locale } from "@/types/domain";

/** Only what a vendor may see: never the level, the ceiling or the source document. */
export interface VendorQuestion {
  id: string;
  question: string;
  answerType: CriterionAnswerType;
}

export interface PitchFormState {
  /** By field name, or by question id. */
  errors?: Record<string, FieldError>;
  failure?: "not_found" | "already_submitted" | "not_ready" | "too_many";
}

type Action = (state: PitchFormState, formData: FormData) => Promise<PitchFormState>;

/** Submitting by hand keeps what was typed when the server answers with errors. */
function useForm(action: Action) {
  const [state, submit, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.errors) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => submit(data));
  }
  return { state, pending, formProps: { ref: form, onSubmit, noValidate: true } };
}

export function PitchForm(props: {
  locale: Locale;
  action: Action;
  questions: VendorQuestion[];
  defaults: { contactName: string; companyName: string };
  execFirstName: string;
  fastTrackPrice: string | null;
  charityName: string | null;
}) {
  const { locale, questions, execFirstName: first } = props;
  const m = vendorMessages[locale].form;
  const { state, pending, formProps } = useForm(props.action);
  const errors = state.errors ?? {};
  const field = (name: string) => ({ id: name, name, "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `${name}-error` : undefined });

  return (
    <form {...formProps} className="space-y-6">
      <Problem locale={locale} state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contactName">{m.contactName}</Label>
          <Input {...field("contactName")} defaultValue={props.defaults.contactName} autoComplete="name" />
          <ErrorText name="contactName" locale={locale} error={errors.contactName} />
        </div>
        <div>
          <Label htmlFor="companyName">{m.companyName}</Label>
          <Input {...field("companyName")} defaultValue={props.defaults.companyName} autoComplete="organization" />
          <ErrorText name="companyName" locale={locale} error={errors.companyName} />
        </div>
      </div>
      <div>
        <Label htmlFor="oneLiner">{m.oneLiner}</Label>
        <Textarea {...field("oneLiner")} rows={2} maxLength={200} placeholder={m.oneLinerPlaceholder} className="min-h-[64px]" />
        <ErrorText name="oneLiner" locale={locale} error={errors.oneLiner} />
      </div>

      {questions.length > 0 ? (
        <fieldset className="space-y-5">
          <legend className="mb-3 font-semibold">{m.questions}</legend>
          {questions.map((q) => (
            <Question key={q.id} locale={locale} question={q} error={errors[q.id]} />
          ))}
        </fieldset>
      ) : null}

      <div>
        <Label htmlFor="priceEur">{m.price}</Label>
        <Input {...field("priceEur")} inputMode="numeric" autoComplete="off" className="sm:w-56" />
        {errors.priceEur ? <ErrorText name="priceEur" locale={locale} error={errors.priceEur} /> : <p className="field-hint">{m.priceHint}</p>}
      </div>
      <div>
        <Label htmlFor="proofText">{m.proof}</Label>
        <Textarea {...field("proofText")} rows={3} maxLength={600} placeholder={m.proofPlaceholder} />
        <ErrorText name="proofText" locale={locale} error={errors.proofText} />
      </div>
      <div>
        <Label htmlFor="proofUrl">{m.proofUrl}</Label>
        <Input {...field("proofUrl")} type="url" placeholder="https://" />
        <ErrorText name="proofUrl" locale={locale} error={errors.proofUrl} />
      </div>

      {props.fastTrackPrice ? (
        <fieldset>
          <legend className="field-label">{m.route}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { value: "free", title: m.free, body: m.freeBody(first) },
              { value: "fast_track", title: m.fast(props.fastTrackPrice), body: `${m.fastBody(first)}${props.charityName ? ` ${vendorMessages[locale].start.charity(props.charityName)}` : ""}` },
            ].map((o) => (
              <label key={o.value} className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-4 has-[:checked]:border-brand-500 has-[:checked]:ring-1 has-[:checked]:ring-brand-500">
                <input type="radio" name="choice" value={o.value} defaultChecked={o.value === "free"} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block font-semibold">{o.title}</span>
                  <span className="mt-1 block text-sm text-slate-500">{o.body}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? m.sending : m.submit}
      </Button>
      <p className="text-xs text-slate-500">{m.consent(first)}</p>
    </form>
  );
}

function Question({ locale, question: q, error }: { locale: Locale; question: VendorQuestion; error?: FieldError }) {
  const m = vendorMessages[locale].form;
  const textName = `text-${q.id}`;
  if (q.answerType !== "yes_no") {
    return (
      <div>
        <Label htmlFor={textName}>{q.question}</Label>
        <Textarea id={textName} name={textName} rows={2} maxLength={500} className="min-h-[64px]" aria-invalid={Boolean(error)} aria-describedby={error ? `${q.id}-error` : undefined} />
        <ErrorText name={q.id} locale={locale} error={error} />
      </div>
    );
  }
  return (
    <div role="radiogroup" aria-label={q.question}>
      <div className="field-label">{q.question}</div>
      <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-slate-200 text-sm font-medium sm:w-80">
        {ANSWER_CHOICES.map((c) => (
          <label key={c} className="flex min-h-11 cursor-pointer items-center justify-center border-r border-slate-200 bg-white text-center text-slate-600 last:border-r-0 has-[:checked]:bg-brand-600 has-[:checked]:text-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-brand-500">
            <input type="radio" name={`choice-${q.id}`} value={c} className="sr-only" aria-invalid={Boolean(error)} />
            {m.choices[c]}
          </label>
        ))}
      </div>
      <Input name={textName} maxLength={500} placeholder={m.detail} aria-label={m.detail} className="mt-2" />
      <ErrorText name={q.id} locale={locale} error={error} />
    </div>
  );
}

export function FollowUpForm({ locale, action, items }: { locale: Locale; action: Action; items: { id: string; question: string }[] }) {
  const m = vendorMessages[locale];
  const { state, pending, formProps } = useForm(action);
  return (
    <form {...formProps} className="space-y-6">
      <Problem locale={locale} state={state} />
      {items.map((i) => (
        <div key={i.id}>
          <Label htmlFor={`text-${i.id}`}>{i.question}</Label>
          <Textarea id={`text-${i.id}`} name={`text-${i.id}`} rows={3} maxLength={500} placeholder={m.followUp.placeholder} aria-invalid={Boolean(state.errors?.[i.id])} />
          <ErrorText name={i.id} locale={locale} error={state.errors?.[i.id]} />
        </div>
      ))}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? m.form.sending : m.followUp.submit}
      </Button>
    </form>
  );
}

function Problem({ locale, state }: { locale: Locale; state: PitchFormState }) {
  const m = vendorMessages[locale].form;
  const text = state.failure ? m.failures[state.failure] : state.errors ? m.fix : null;
  return text ? (
    <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
      {text}
    </p>
  ) : null;
}

function ErrorText({ name, locale, error }: { name: string; locale: Locale; error?: FieldError }) {
  return error ? (
    <p id={`${name}-error`} className="mt-1 text-xs text-rose-700">
      {vendorMessages[locale].form.errors[error]}
    </p>
  ) : null;
}
