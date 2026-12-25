import Link from "next/link";
import { CriteriaBuilder } from "@/components/criteria-builder";
import { criteriaMessages } from "@/i18n/messages/criteria";
import { getLocale } from "@/i18n/server";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { Notice, PageHeader } from "../../page-header";
import { OnboardingSteps } from "../steps";

export const metadata = { title: "Criteria" };
/** Reading a long requirements document takes a while. */
export const maxDuration = 120;

export default async function CriteriaStep({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const m = criteriaMessages[locale];
  const current = await getRepo().getCurrentPriorities(exec.id);
  return (
    <div>
      <PageHeader title={m.title} />
      <OnboardingSteps active={1} done={[Boolean(exec.title), Boolean(current?.criteria.length), Boolean(exec.onboardedAt)]} />
      {sp.saved ? (
        <Notice>
          {m.saved}{" "}
          <Link className="font-medium underline" href="/app/onboarding/intake">
            {m.next}
          </Link>
        </Notice>
      ) : null}
      {sp.error ? <Notice tone="error">{m.invalid}</Notice> : null}
      <CriteriaBuilder key={current?.version ?? 0} locale={locale} initial={current?.criteria ?? []} initialSource={current?.criteriaSource ?? "manual"} dealbreakers={current?.dealbreakers ?? []} back="/app/onboarding/priorities" />
    </div>
  );
}
