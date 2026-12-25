import { notFound } from "next/navigation";
import { LEGAL_DOCS, LEGAL_UPDATED, legalText } from "@/i18n/messages/legal";
import { getLocale } from "@/i18n/server";
import { company } from "@/lib/company";
import { formatDate } from "@/lib/utils";

interface Props {
  params: Promise<{ doc: string }>;
}

async function load(params: Props["params"]) {
  const wanted = (await params).doc;
  const doc = LEGAL_DOCS.find((d) => d === wanted);
  if (!doc) notFound();
  const locale = await getLocale();
  return { doc, locale, text: legalText(doc, locale, company()) };
}

export async function generateMetadata({ params }: Props) {
  return { title: (await load(params)).text.title };
}

export default async function LegalPage({ params }: Props) {
  const { doc, locale, text } = await load(params);
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">{text.title}</h1>
      <p className="mt-4 leading-relaxed text-slate-700">{text.intro}</p>
      {text.sections.map((s) => (
        <section key={s.title} className="mt-8">
          <h2 className="text-lg font-semibold">{s.title}</h2>
          {s.body.map((line) => (
            <p key={line} className="mt-2 break-words leading-relaxed text-slate-700">
              {line}
            </p>
          ))}
        </section>
      ))}
      {doc === "notice" ? null : (
        <p className="mt-10 text-sm text-slate-500">
          {locale === "fr" ? "Mis à jour le" : "Updated on"} {formatDate(LEGAL_UPDATED, locale, "UTC")}
        </p>
      )}
    </article>
  );
}
