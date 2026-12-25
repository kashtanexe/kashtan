import Link from "next/link";
import { CriteriaBuilder } from "@/components/criteria-builder";
import { criteriaMessages } from "@/i18n/messages/criteria";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { Notice, PageHeader } from "../../page-header";
import { onboardingDone, OnboardingSteps } from "../steps";

export const generateMetadata = titled((m) => m.onboarding.steps.criteria);
/** Reading a long requirements document takes a while. */
export const maxDuration = 120;

export default async function CriteriaStep({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const m = criteriaMessages[locale];
  const current = await getRepo().getCurrentCriteria(exec.id);
  return (
    <div>
      <OnboardingSteps active="criteria" done={onboardingDone(exec, current)} locale={locale} />
      <PageHeader title={m.title} />
      {sp.saved ? (
        <Notice>
          {m.saved}{" "}
          <Link className="font-medium underline" href="/app/onboarding/address">
            {m.next}
          </Link>
        </Notice>
      ) : null}
      {sp.error ? <Notice tone="error">{m.invalid}</Notice> : null}
      <CriteriaBuilder key={current?.version ?? 0} locale={locale} initial={current?.criteria ?? []} initialSource={current?.source ?? "manual"} dealbreakers={current?.dealbreakers ?? []} back="/app/onboarding/criteria" />
    </div>
  );
}
