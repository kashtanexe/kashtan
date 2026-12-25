import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { isDemoMode } from "@/lib/env";
import { formatDate } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { ActivityTabs } from "../activity/tabs";
import { EmailFrame } from "../email-frame";
import { Notice, PageHeader } from "../page-header";

export const generateMetadata = titled((m) => m.activity.tabs.sent);

export default async function SentEmailsPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const sp = await searchParams;
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const emails = await getRepo().listOutbox(exec.id, 60);
  const m = appMessages[locale].activity;
  return (
    <div>
      <PageHeader title={m.title} />
      <ActivityTabs active="sent" locale={locale} />
      {sp.sent === "digest" ? <Notice>{m.digestSent}</Notice> : null}
      {isDemoMode() ? <Notice tone="info">{m.demoSent}</Notice> : null}
      <div className="space-y-3">
        {emails.length === 0 ? <Card className="p-8 text-center text-sm text-slate-500">{m.sentEmpty}</Card> : null}
        {emails.map((e, idx) => (
          <Card key={e.id} className="overflow-hidden">
            <details open={idx === 0}>
              <summary className="cursor-pointer list-none space-y-1 px-4 py-3 hover:bg-slate-50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge>{m.kinds[e.kind] ?? e.kind}</Badge>
                  <span className="text-xs text-slate-500">{formatDate(e.createdAt, locale, exec.timezone)}</span>
                </div>
                <div className="font-medium text-slate-900">{e.subject}</div>
                <div className="break-all text-sm text-slate-500">
                  {m.to} {e.to}
                </div>
              </summary>
              <div className="border-t border-slate-100 p-3">
                <EmailFrame title={e.subject} html={e.html} />
              </div>
            </details>
          </Card>
        ))}
      </div>
    </div>
  );
}
