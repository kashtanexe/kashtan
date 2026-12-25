import Link from "next/link";
import { Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { accountMessages } from "@/i18n/messages/account";
import type { Locale, TeamRole } from "@/types/domain";

/** Shown in place of a Pro feature. */
export function ProNotice({ locale, role, children }: { locale: Locale; role: TeamRole; children?: React.ReactNode }) {
  const m = accountMessages[locale].pro;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-4 border-brand-200 bg-brand-50 p-5">
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-2 font-semibold">
          <Sparkles className="h-4 w-4 text-brand-600" /> {m.needed}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {children} {role === "admin" ? null : m.askAdmin}
        </p>
      </div>
      {role === "admin" ? (
        <Link href="/app/settings/billing" className={buttonVariants()}>
          {m.see}
        </Link>
      ) : null}
    </Card>
  );
}
