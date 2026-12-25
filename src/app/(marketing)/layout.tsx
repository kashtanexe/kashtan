import Link from "next/link";
import { LanguageSwitch } from "@/components/language-switch";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";
import { setLocaleAction } from "@/i18n/actions";
import { siteMessages } from "@/i18n/messages/site";
import { getLocale } from "@/i18n/server";
import { company } from "@/lib/company";
import { isDemoMode } from "@/lib/env";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const m = siteMessages[locale].nav;
  const demo = isDemoMode();
  const link = "inline-flex min-h-11 items-center rounded-lg px-2 text-slate-600 hover:text-slate-900 sm:px-3";
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-slate-100">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-1 text-sm">
            <Link href="/pricing" className={`${link} hidden sm:inline-flex`}>
              {m.pricing}
            </Link>
            <Link href="/it" className={`${link} hidden sm:inline-flex`}>
              {m.it}
            </Link>
            <LanguageSwitch locale={locale} action={setLocaleAction} />
            <Link href="/login" className={buttonVariants({ variant: "outline" })}>
              {demo ? m.demo : m.login}
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-slate-100 bg-slate-50">
        <div className="mx-auto max-w-5xl px-4 py-8 text-sm text-slate-600 sm:px-6">
          <nav className="flex flex-wrap gap-x-2">
            {[
              ["/for-vendors", m.vendors],
              ["/pricing", m.pricing],
              ["/it", m.it],
              ["/legal/privacy", m.privacy],
              ["/legal/terms", m.terms],
              ["/legal/dpa", m.dpa],
              ["/legal/notice", m.legal],
            ].map(([href, label]) => (
              <Link key={href} href={href!} className={link}>
                {label}
              </Link>
            ))}
          </nav>
          <p className="mt-3 px-2 text-xs text-slate-500 sm:px-3">
            © {new Date().getFullYear()} {company().name ?? "FILTR"}
          </p>
        </div>
      </footer>
    </div>
  );
}
