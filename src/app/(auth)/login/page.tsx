import Link from "next/link";
import { MailCheck } from "lucide-react";
import { LanguageSwitch } from "@/components/language-switch";
import { Logo } from "@/components/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { setLocaleAction } from "@/i18n/actions";
import { siteMessages } from "@/i18n/messages/site";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { requestMagicLink } from "./actions";

export async function generateMetadata() {
  return { title: siteMessages[await getLocale()].nav.login };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string; next?: string; email?: string }> }) {
  const sp = await searchParams;
  const locale = await getLocale();
  const { login: m, nav } = siteMessages[locale];
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <LanguageSwitch locale={locale} action={setLocaleAction} />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
          {isDemoMode() ? (
            <>
              <h1 className="text-xl font-semibold">{m.demoTitle}</h1>
              <p className="mt-2 text-slate-600">{m.demoBody}</p>
              <Link href="/app" className={buttonVariants({ size: "lg", className: "mt-6 w-full" })}>
                {m.demoSubmit}
              </Link>
            </>
          ) : sp.sent ? (
            <div className="text-center" role="status">
              <MailCheck className="mx-auto h-10 w-10 text-brand-600" />
              <h1 className="mt-4 text-xl font-semibold">{m.sentTitle}</h1>
              <p className="mt-2 break-words text-slate-600">{m.sentBody(sp.sent)}</p>
            </div>
          ) : (
            <form action={requestMagicLink} className="space-y-4">
              <input type="hidden" name="next" value={sp.next ?? ""} />
              <div>
                <h1 className="text-xl font-semibold">{m.title}</h1>
                <p className="mt-1 text-slate-600">{m.intro}</p>
              </div>
              {sp.error ? (
                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
                  {m.errors[sp.error] ?? m.errors.failed}
                </p>
              ) : null}
              <div>
                <Label htmlFor="email">{m.email}</Label>
                <Input id="email" name="email" type="email" required autoComplete="email" defaultValue={sp.email} />
              </div>
              <Button type="submit" size="lg" className="w-full">
                {m.submit}
              </Button>
              <p className="text-xs text-slate-500">
                {m.agree}{" "}
                <Link href="/legal/terms" className="underline">
                  {nav.terms.toLowerCase()}
                </Link>{" "}
                {m.and}{" "}
                <Link href="/legal/privacy" className="underline">
                  {nav.privacy.toLowerCase()}
                </Link>
                .
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
