import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { appMessages, outcomeLabel } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { formatDate, relativeTime } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { listPitchViews } from "@/server/pitches/views";
import { getRepo } from "@/server/repo";
import { PageHeader } from "../page-header";
import { ActivityTabs } from "./tabs";

export const generateMetadata = titled((m) => m.nav.activity);

function outcomeVariant(outcome: string) {
  if (outcome.startsWith("needs_exec")) return "warning" as const;
  if (outcome.startsWith("dropped:spoofed") || outcome.startsWith("dropped:bad_alias")) return "danger" as const;
  return outcome.startsWith("dropped") ? ("default" as const) : ("success" as const);
}

export default async function ActivityPage() {
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const [inbound, waiting] = await Promise.all([getRepo().listInbound(exec.id), listPitchViews({ execId: exec.id, statuses: ["challenged", "needs_info", "awaiting_payment"] })]);
  const m = appMessages[locale].activity;
  return (
    <div>
      <PageHeader title={m.title} />
      <ActivityTabs active="received" locale={locale} />
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{m.waiting}</CardTitle>
          </CardHeader>
          <CardContent>
            {waiting.length === 0 ? <p className="text-sm text-slate-500">{m.noneWaiting}</p> : null}
            <ul className="divide-y divide-slate-100">
              {waiting.map((v) => (
                <li key={v.pitch.id} className="py-3 text-sm">
                  <Link href={`/app/pitches/${v.pitch.id}`} className="font-medium underline-offset-2 hover:underline">
                    {v.vendor.name}
                  </Link>
                  <div className="break-words text-slate-500">
                    {v.contact.email}
                    {v.pitch.challengedAt ? `, ${m.asked(relativeTime(v.answers?.followUp?.askedAt ?? v.pitch.challengedAt, locale))}` : ""}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{m.log}</CardTitle>
          </CardHeader>
          <CardContent>
            {inbound.length === 0 ? <p className="text-sm text-slate-500">{m.noneReceived}</p> : null}
            <ul className="divide-y divide-slate-100">
              {inbound.map((i) => (
                <li key={i.id} className="space-y-1 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 break-words font-medium">{i.subject}</span>
                    <Badge variant={outcomeVariant(i.outcome)}>{outcomeLabel(i.outcome, locale)}</Badge>
                  </div>
                  <div className="break-words text-slate-500">
                    {i.originalSenderEmail ?? i.fromEmail}, {m.routes[i.routeType]?.toLowerCase()}, {formatDate(i.receivedAt, locale, exec.timezone)}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
