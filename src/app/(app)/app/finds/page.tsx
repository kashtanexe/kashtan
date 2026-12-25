import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { accountMessages } from "@/i18n/messages/account";
import { getLocale } from "@/i18n/server";
import { formatDate } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { waitingFinds } from "@/server/mailbox/sync";
import { askFindAction, ignoreFindAction } from "../account-actions";
import { Notice, PageHeader } from "../page-header";

export async function generateMetadata() {
  return { title: accountMessages[await getLocale()].finds.title };
}

export default async function FindsPage({ searchParams }: { searchParams: Promise<{ result?: string; company?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const finds = await waitingFinds(exec.id);
  const m = accountMessages[locale].finds;
  return (
    <div>
      <PageHeader title={m.title} description={m.description} />
      {sp.result === "asked" ? <Notice>{m.asked(sp.company ?? "")}</Notice> : null}
      {sp.result === "ignored" ? <Notice tone="info">{m.ignored}</Notice> : null}
      {sp.result === "blocked" ? <Notice tone="warning">{m.blocked}</Notice> : null}
      <Card className="divide-y divide-slate-100">
        {finds.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">{m.empty}</p> : null}
        {finds.map((f) => (
          <article key={f.id} className="space-y-3 p-4 sm:p-5">
            <div>
              <h2 className="break-words font-semibold">{f.subject}</h2>
              <p className="break-words text-sm text-slate-500">
                {[f.senderName, f.senderEmail, formatDate(f.receivedAt, locale, exec.timezone), f.emailCount > 1 ? m.emails(f.emailCount) : null].filter(Boolean).join(", ")}
              </p>
            </div>
            <div className="text-sm">
              <p className={f.matched.length > 0 ? "font-medium text-emerald-700" : "text-slate-500"}>
                {f.criteriaTotal === 0 ? m.noCriteria : f.matched.length > 0 ? m.match(f.matched.length, f.criteriaTotal) : m.noMatch}
              </p>
              {f.matched.length > 0 ? (
                <ul className="mt-1 list-disc pl-5 text-slate-600">
                  {f.matched.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              ) : null}
            </div>
            {f.snippet ? (
              <details className="text-sm">
                <summary className="inline-flex min-h-9 cursor-pointer items-center font-medium text-brand-700">{m.read}</summary>
                <p className="whitespace-pre-line break-words rounded-lg bg-slate-50 p-3 text-slate-700">{f.snippet}</p>
              </details>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <form action={askFindAction}>
                <input type="hidden" name="findId" value={f.id} />
                <input type="hidden" name="company" value={f.companyName} />
                <Button type="submit">{m.ask}</Button>
              </form>
              <form action={ignoreFindAction}>
                <input type="hidden" name="findId" value={f.id} />
                <Button type="submit" variant="outline">
                  {m.ignore}
                </Button>
              </form>
            </div>
          </article>
        ))}
      </Card>
      {finds.length > 0 ? <p className="mt-4 text-sm text-slate-500">{m.first}</p> : null}
    </div>
  );
}
