import Link from "next/link";
import { Check } from "lucide-react";
import { appMessages } from "@/i18n/messages/app";
import { cn } from "@/lib/utils";
import type { CriteriaSet, ExecProfile, Locale } from "@/types/domain";

export const ONBOARDING_STEPS = ["profile", "criteria", "address"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export function onboardingDone(exec: ExecProfile, criteria: CriteriaSet | null): Record<OnboardingStep, boolean> {
  return { profile: Boolean(exec.title && exec.companyName), criteria: Boolean(criteria?.criteria.length), address: Boolean(exec.onboardedAt) };
}

export function OnboardingSteps({ active, done, locale }: { active: OnboardingStep; done: Record<OnboardingStep, boolean>; locale: Locale }) {
  return (
    <ol className="mb-6 grid grid-cols-3 gap-2">
      {ONBOARDING_STEPS.map((step, i) => (
        <li key={step}>
          <Link
            href={`/app/onboarding/${step}`}
            aria-current={step === active ? "step" : undefined}
            className={cn("flex min-h-11 items-center gap-2 border-t-4 pt-2 text-sm font-medium", step === active ? "border-brand-600 text-brand-700" : done[step] ? "border-emerald-500 text-slate-700" : "border-slate-200 text-slate-500")}
          >
            {done[step] && step !== active ? <Check className="h-4 w-4 text-emerald-600" /> : `${i + 1}.`} {appMessages[locale].onboarding.steps[step]}
          </Link>
        </li>
      ))}
    </ol>
  );
}
