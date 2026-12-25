import Link from "next/link";
import { LanguageSwitch } from "@/components/language-switch";
import { Logo } from "@/components/logo";
import { vendorMessages } from "@/i18n/messages/vendor";
import { setLocaleAction } from "@/i18n/actions";
import { getLocale } from "@/i18n/server";

export async function VendorShell({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const m = vendorMessages[locale].shell;
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 py-5">
        <Logo />
        <LanguageSwitch locale={locale} action={setLocaleAction} />
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-12">{children}</main>
      <footer className="mx-auto max-w-2xl px-4 pb-10 text-center text-xs text-slate-500">
        {m.poweredBy}.{" "}
        <Link href="/for-vendors" className="underline">
          {m.how}
        </Link>
        . {m.feeNote}
      </footer>
    </div>
  );
}
