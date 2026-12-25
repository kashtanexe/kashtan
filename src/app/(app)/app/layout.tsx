import Link from "next/link";
import { DemoBadge } from "@/components/demo-badge";
import { LanguageSwitch } from "@/components/language-switch";
import { Logo } from "@/components/logo";
import { signOut } from "@/app/(auth)/login/actions";
import { appMessages } from "@/i18n/messages/app";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { initials } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { resetDemoAction, setAppLocaleAction } from "./actions";
import { InviteBanner } from "./invite-banner";
import { AppNav } from "./nav";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const waiting = await getRepo().listPitches({ execId: exec.id, statuses: ["surfaced"] });
  const m = appMessages[locale].nav;
  const demo = isDemoMode();

  return (
    <div className="min-h-screen lg:flex">
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <Logo href="/app" />
        <div className="flex items-center gap-2">
          <DemoBadge label={m.demo} hint={m.demoHint} />
          <LanguageSwitch locale={locale} action={setAppLocaleAction} />
        </div>
      </header>
      <aside className="hidden border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col">
        <div className="px-5 py-5">
          <Logo href="/app" />
        </div>
        <AppNav waiting={waiting.length} labels={m} variant="side" />
        <div className="mt-auto space-y-3 border-t border-slate-100 p-4">
          <DemoBadge label={m.demo} hint={m.demoHint} />
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">{initials(exec.fullName)}</div>
            <div className="min-w-0 text-sm">
              <div className="truncate font-medium">{exec.fullName}</div>
              <div className="truncate text-xs text-slate-500">{exec.companyName}</div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <AccountLinks demo={demo} labels={m} />
            <LanguageSwitch locale={locale} action={setAppLocaleAction} />
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:py-10">
          <InviteBanner exec={exec} locale={locale} />
          {children}
        </div>
        <div className="px-4 pb-24 text-center text-xs text-slate-500 lg:hidden">
          <AccountLinks demo={demo} labels={m} />
        </div>
      </main>
      <AppNav waiting={waiting.length} labels={m} variant="bottom" />
    </div>
  );
}

function AccountLinks({ demo, labels }: { demo: boolean; labels: { signOut: string; resetDemo: string; website: string } }) {
  return (
    <div className="inline-flex gap-4">
      <form action={demo ? resetDemoAction : signOut}>
        <button type="submit" className="min-h-9 hover:text-slate-900">
          {demo ? labels.resetDemo : labels.signOut}
        </button>
      </form>
      <Link href="/" className="inline-flex min-h-9 items-center hover:text-slate-900">
        {labels.website}
      </Link>
    </div>
  );
}
