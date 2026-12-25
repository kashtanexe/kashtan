import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { itMessages } from "@/i18n/messages/it";
import { getLocale } from "@/i18n/server";
import { appUrl, features } from "@/lib/env";
import { outlookAdminConsentUrl } from "@/lib/mailbox/outlook";

export async function generateMetadata() {
  return { title: itMessages[await getLocale()].title };
}

/** Microsoft sends the administrator back here. The answer is only a message: it grants nothing in FILTR. */
export default async function ItPage({ searchParams }: { searchParams: Promise<{ admin_consent?: string; error?: string }> }) {
  const sp = await searchParams;
  const m = itMessages[await getLocale()];
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      {sp.error ? <p className="mb-8 rounded-lg bg-amber-50 px-4 py-3 text-amber-900">{m.refused}</p> : sp.admin_consent ? <p className="mb-8 rounded-lg bg-emerald-50 px-4 py-3 text-emerald-800">{m.approved}</p> : null}
      <h1 className="text-3xl font-bold tracking-tight">{m.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-600">{m.intro}</p>
      {m.sections.map((s) => (
        <section key={s.title} className="mt-8">
          <h2 className="text-lg font-semibold">{s.title}</h2>
          {s.body.map((line) => (
            <p key={line} className="mt-2 leading-relaxed text-slate-700">
              {line}
            </p>
          ))}
        </section>
      ))}
      <h2 className="mt-10 text-lg font-semibold">{m.permissions}</h2>
      <dl className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
        {m.permissionList.map(([name, why]) => (
          <div key={name} className="p-4">
            <dt className="font-medium">{name}</dt>
            <dd className="mt-1 text-slate-600">{why}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mt-10 text-lg font-semibold">{m.security}</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-slate-700">
        {m.securityList.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <Link href="/legal/dpa" className="mt-4 inline-flex min-h-11 items-center font-medium text-brand-700 underline">
        {m.dpa}
      </Link>
      <div className="mt-8 space-y-4 rounded-2xl bg-slate-50 p-6 text-slate-700">
        {features.outlook() ? (
          <div>
            <a href={outlookAdminConsentUrl(`${appUrl()}/it`, "it")} className={buttonVariants({ size: "lg", className: "h-auto min-h-12 whitespace-normal py-2 text-center" })}>
              {m.approve}
            </a>
            <p className="mt-2 text-sm text-slate-500">{m.approveHint}</p>
          </div>
        ) : null}
        <p>{m.google}</p>
        <p>{m.noAccess}</p>
      </div>
    </div>
  );
}
