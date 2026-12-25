import { AddressSetup } from "@/components/address-setup";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { Notice, PageHeader } from "../../page-header";
import { onboardingDone, OnboardingSteps } from "../steps";

export const generateMetadata = titled((m) => m.onboarding.address.title);

export default async function AddressStep({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const m = appMessages[locale].onboarding.address;
  return (
    <div>
      <OnboardingSteps active="address" done={onboardingDone(exec, await getRepo().getCurrentCriteria(exec.id))} locale={locale} />
      <PageHeader title={m.title} description={m.description} />
      {sp.saved ? <Notice>{m.live}</Notice> : null}
      {sp.error ? <Notice tone="error">{sp.error === "alias" ? m.aliasTaken : m.sendersInvalid}</Notice> : null}
      <AddressSetup exec={exec} locale={locale} back="/app/onboarding/address" />
    </div>
  );
}
