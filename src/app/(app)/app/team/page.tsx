import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { initials } from "@/lib/utils";
import { getCurrentExec } from "@/server/auth";
import { getRepo } from "@/server/repo";
import { buildVendorDatabase } from "@/server/vendors/team-history";
import { PageHeader } from "../page-header";

export const generateMetadata = titled((m) => m.nav.team);

export default async function TeamPage() {
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  const repo = getRepo();
  const [org, { rows, execs }] = await Promise.all([repo.getOrganization(exec.orgId), buildVendorDatabase(exec.orgId, exec.id)]);
  const pitches = await repo.listPitches({ execIds: execs.map((e) => e.id) });
  const m = appMessages[locale].team;
  const stats = [
    { label: m.stats.members, value: execs.length },
    { label: m.stats.offers, value: pitches.length },
    { label: m.stats.shared, value: rows.filter((r) => r.execs.length > 1).length },
  ];
  return (
    <div className="space-y-6">
      <PageHeader title={m.title(org?.name ?? exec.companyName)} description={m.description} />
      <dl className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse justify-end p-4">
            <dt className="text-xs text-slate-500">{s.label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>
      <Card>
        <CardHeader>
          <CardTitle>{m.members}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-slate-100">
            {execs.map((e) => {
              const mine = pitches.filter((p) => p.execId === e.id);
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">{initials(e.fullName)}</div>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="font-medium">
                      {e.fullName} {e.id === exec.id ? <span className="text-slate-500">({appMessages[locale].common.you})</span> : null}
                    </div>
                    <div className="text-slate-500">{e.title}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <Badge variant="outline">{m.offers(mine.length)}</Badge>
                    <Badge variant="success">{m.accepted(mine.filter((p) => p.status === "accepted").length)}</Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
      <Link href="/app/team/vendors" className={buttonVariants({ variant: "outline" })}>
        {m.openVendors}
      </Link>
    </div>
  );
}
