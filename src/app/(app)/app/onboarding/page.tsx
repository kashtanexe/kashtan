import Link from "next/link";
import { CheckCircle2, ChevronRight, Circle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { PageHeader } from "../page-header";
import { ONBOARDING_STEPS, onboardingDone } from "./steps";

export const generateMetadata = titled((m) => m.onboarding.title);

export default async function OnboardingPage() {
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const done = onboardingDone(exec, await getRepo().getCurrentCriteria(exec.id));
  const m = appMessages[locale].onboarding;
  const next = ONBOARDING_STEPS.find((s) => !done[s]) ?? "profile";
  return (
    <div>
      <PageHeader title={m.title} description={m.description} />
      <Card className="divide-y divide-slate-100">
        {ONBOARDING_STEPS.map((step) => (
          <Link key={step} href={`/app/onboarding/${step}`} className="flex items-center gap-4 px-5 py-4 hover:bg-slate-50">
            {done[step] ? <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" /> : <Circle className="h-6 w-6 shrink-0 text-slate-300" />}
            <span className="flex-1 font-medium">{m.items[step]}</span>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </Link>
        ))}
      </Card>
      <Link href={`/app/onboarding/${next}`} className={buttonVariants({ size: "lg", className: "mt-6 w-full sm:w-auto" })}>
        {m.start}
      </Link>
    </div>
  );
}
