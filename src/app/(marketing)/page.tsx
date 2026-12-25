import Link from "next/link";
import { ArrowRight, Check, X } from "lucide-react";
import { ScoreBadge } from "@/components/score-badge";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { siteMessages } from "@/i18n/messages/site";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { DEMO_SLUG } from "@/server/repo/demo-seed";
import { DEFAULT_THRESHOLD } from "@/server/scoring/threshold";

export default async function HomePage() {
  const locale = await getLocale();
  const { home: m, nav } = siteMessages[locale];
  const demo = isDemoMode();
  const start = (
    <Link href="/login" className={buttonVariants({ size: "lg" })}>
      {demo ? nav.demo : nav.start} <ArrowRight className="h-4 w-4" />
    </Link>
  );
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6">
      <section className="grid items-center gap-10 py-12 lg:grid-cols-[1.1fr_1fr] lg:py-20">
        <div>
          <h1 className="text-balance text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">{m.title}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">{m.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {start}
            <Link href={demo ? `/in/${DEMO_SLUG}` : "/for-vendors"} className={buttonVariants({ size: "lg", variant: "outline" })}>
              {m.seeVendor}
            </Link>
          </div>
        </div>
        <ExampleCard m={m.example} />
      </section>

      <section className="border-t border-slate-200 py-14">
        <h2 className="text-2xl font-bold tracking-tight">{m.how}</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {m.steps.map((s, i) => (
            <li key={s.title}>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 font-semibold text-white">{i + 1}</div>
              <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-slate-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-slate-200 py-14">
        <h2 className="text-2xl font-bold tracking-tight">{m.points}</h2>
        <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {m.pointList.map((p) => (
            <div key={p.title}>
              <dt className="font-semibold">{p.title}</dt>
              <dd className="mt-1 leading-relaxed text-slate-600">{p.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-t border-slate-200 py-14">
        <h2 className="text-2xl font-bold tracking-tight">{m.faq}</h2>
        <div className="mt-6 divide-y divide-slate-200">
          {m.faqs.map((f) => (
            <details key={f.q} className="py-4">
              <summary className="cursor-pointer font-medium">{f.q}</summary>
              <p className="mt-2 max-w-2xl leading-relaxed text-slate-600">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mb-14 flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-slate-100 p-8">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{m.end}</h2>
          <p className="mt-1 text-slate-600">{m.endBody}</p>
        </div>
        {start}
      </section>
    </div>
  );
}

function ExampleCard({ m }: { m: (typeof siteMessages)["en"]["home"]["example"] }) {
  return (
    <figure>
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
        <div className="flex gap-4">
          <ScoreBadge score={94} threshold={DEFAULT_THRESHOLD} label={m.match} />
          <div>
            <div className="text-lg font-semibold">{m.company}</div>
            <div className="text-sm text-slate-500">{m.contact}</div>
            <div className="mt-1 text-sm font-medium text-slate-700">{m.price}</div>
          </div>
        </div>
        <p className="leading-relaxed text-slate-800">{m.offer}</p>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="success">{m.must}</Badge>
          <Badge>{m.nice}</Badge>
        </div>
        <div className="flex flex-wrap gap-2 text-sm font-medium" aria-hidden>
          <span className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-white">
            <Check className="h-4 w-4 shrink-0" /> {m.accept}
          </span>
          <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-4">
            <X className="h-4 w-4" /> {m.decline}
          </span>
        </div>
      </div>
      <figcaption className="mt-2 text-center text-xs text-slate-500">{m.caption}</figcaption>
    </figure>
  );
}
