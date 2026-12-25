import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { siteMessages } from "@/i18n/messages/site";
import { getLocale } from "@/i18n/server";
import { cn } from "@/lib/utils";

export async function generateMetadata() {
  return { title: siteMessages[await getLocale()].pricing.title };
}

export default async function PricingPage() {
  const m = siteMessages[await getLocale()].pricing;
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight">{m.title}</h1>
      <p className="mt-3 text-lg text-slate-600">{m.intro}</p>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {[
          { ...m.free, href: "/login", main: false },
          { ...m.pro, href: "/login?next=/app/settings/billing", main: true },
        ].map((t) => (
          <div key={t.name} className={cn("flex flex-col rounded-2xl border p-6 sm:p-8", t.main ? "border-brand-600 ring-1 ring-brand-600" : "border-slate-200")}>
            <h2 className="text-lg font-semibold">{t.name}</h2>
            <p className="mt-2 text-4xl font-bold">{t.price}</p>
            <p className="min-h-5 text-sm text-slate-500">{t.unit}</p>
            <p className="mt-3 text-slate-600">{t.body}</p>
            <ul className="mt-5 flex-1 space-y-2">
              {t.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600" /> {f}
                </li>
              ))}
            </ul>
            <Link href={t.href} className={cn(buttonVariants({ size: "lg", variant: t.main ? "default" : "outline" }), "mt-8")}>
              {t.cta}
            </Link>
          </div>
        ))}
      </div>
      <p className="mt-6 text-sm text-slate-500">{m.note}</p>
    </div>
  );
}
