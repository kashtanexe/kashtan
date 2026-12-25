import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { siteMessages } from "@/i18n/messages/site";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { DEMO_SLUG } from "@/server/repo/demo-seed";

export async function generateMetadata() {
  return { title: siteMessages[await getLocale()].nav.vendors };
}

export default async function ForVendorsPage() {
  const m = siteMessages[await getLocale()].vendors;
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-4xl font-bold tracking-tight">{m.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-600">{m.intro}</p>
      <dl className="mt-10 grid gap-8 sm:grid-cols-2">
        {m.points.map((p) => (
          <div key={p.title}>
            <dt className="font-semibold">{p.title}</dt>
            <dd className="mt-1 leading-relaxed text-slate-600">{p.body}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-10 border-t border-slate-200 pt-6 leading-relaxed text-slate-600">{m.paid}</p>
      {isDemoMode() ? (
        <Link href={`/in/${DEMO_SLUG}`} className={buttonVariants({ size: "lg", variant: "outline", className: "mt-8" })}>
          {m.example}
        </Link>
      ) : null}
    </div>
  );
}
