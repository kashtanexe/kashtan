import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { appMessages } from "@/i18n/messages/app";
import { pitchMessages } from "@/i18n/messages/pitch";
import { titled } from "@/i18n/metadata";
import { getLocale } from "@/i18n/server";
import { relativeTime } from "@/lib/utils";
import { hasPro } from "@/server/account/plan";
import { getCurrentExec } from "@/server/auth";
import { buildVendorDatabase } from "@/server/vendors/team-history";
import type { PitchStatus } from "@/types/domain";
import { PageHeader } from "../../page-header";

export const generateMetadata = titled((m) => m.team.vendors);

const tone = (s: PitchStatus) => (s === "accepted" ? "success" : s === "surfaced" ? "brand" : "outline");

export default async function VendorListPage() {
  const [exec, locale] = await Promise.all([getCurrentExec(), getLocale()]);
  if (!(await hasPro(exec))) redirect("/app/team");
  const { rows } = await buildVendorDatabase(exec.orgId, exec.id);
  const m = appMessages[locale].team;
  return (
    <div>
      <Link href="/app/team" className="mb-4 inline-flex min-h-9 items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> {appMessages[locale].nav.team}
      </Link>
      <PageHeader title={m.vendors} description={m.vendorsDescription} />
      <Card className="divide-y divide-slate-100">
        {rows.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">{m.noVendors}</p> : null}
        {rows.map((r) => (
          <div key={r.vendor.id} className="space-y-2 p-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <div>
                <span className="font-medium text-slate-900">{r.vendor.name}</span> <span className="text-slate-500">{r.vendor.domain}</span>
              </div>
              <span className="text-xs text-slate-500">{m.last(relativeTime(r.lastPitchedAt, locale))}</span>
            </div>
            {r.execs.length > 1 || r.anyAccepted ? (
              <p className="text-slate-600">{[r.execs.length > 1 ? m.several(r.execs.length) : null, r.anyAccepted ? m.met : null].filter(Boolean).join(". ")}</p>
            ) : null}
            <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
              {r.execs.map((e) => (
                <li key={e.id} className="flex items-center gap-1.5">
                  {e.name} <Badge variant={tone(e.status)}>{pitchMessages[locale].status[e.status]}</Badge>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Card>
    </div>
  );
}
