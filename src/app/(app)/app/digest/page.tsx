import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { getCurrentExec } from "@/server/auth";
import { renderDigestForExec } from "@/server/digest/build-digest";
import { ActivityTabs } from "../activity/tabs";
import { sendDigestNowAction } from "../actions";
import { EmailFrame } from "../email-frame";
import { PageHeader } from "../page-header";

export const generateMetadata = titled((m) => m.activity.tabs.summary);

export default async function FridaySummaryPage() {
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const { email } = await renderDigestForExec(exec);
  const m = appMessages[locale].activity;
  return (
    <div>
      <PageHeader title={m.title} />
      <ActivityTabs active="summary" locale={locale} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">{m.summaryIntro(exec.timezone)}</p>
        <form action={sendDigestNowAction}>
          <Button type="submit" variant="outline">
            <Send className="h-4 w-4" /> {m.sendNow}
          </Button>
        </form>
      </div>
      <Card className="p-3">
        <p className="mb-2 px-1 text-sm">
          <span className="text-slate-500">{m.subject}</span> <span className="font-medium">{email.subject}</span>
        </p>
        <EmailFrame title={email.subject} html={email.html} />
      </Card>
    </div>
  );
}
