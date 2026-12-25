"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Check, X } from "lucide-react";
import { acceptAction, passAction } from "@/app/(app)/app/actions";
import { Button } from "@/components/ui/button";
import { appMessages } from "@/i18n/messages/app";
import { pitchMessages } from "@/i18n/messages/pitch";
import { PASS_REASONS, type Locale } from "@/types/domain";

function Submit({ children, ...props }: React.ComponentProps<typeof Button>) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} {...props}>
      {children}
    </Button>
  );
}

export function DecisionButtons({ pitchId, locale, hasCalendar, back }: { pitchId: string; locale: Locale; hasCalendar: boolean; back?: "inbox" }) {
  const [open, setOpen] = useState(false);
  const m = appMessages[locale].decide;
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <form action={acceptAction} className="flex-1">
          <input type="hidden" name="pitchId" value={pitchId} />
          <Submit variant="success" className="min-h-11 w-full whitespace-normal">
            <Check className="h-4 w-4 shrink-0" /> {hasCalendar ? m.accept : m.acceptNoCalendar}
          </Submit>
        </form>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <X className="h-4 w-4" /> {m.pass}
        </Button>
      </div>
      {open ? (
        <form action={passAction} className="space-y-2 rounded-lg bg-slate-50 p-3">
          <input type="hidden" name="pitchId" value={pitchId} />
          {back ? <input type="hidden" name="back" value={back} /> : null}
          <p className="text-xs text-slate-600">{m.why}</p>
          <div className="flex flex-wrap gap-2">
            {PASS_REASONS.map((r) => (
              <Submit key={r} name="reason" value={r} variant="outline">
                {pitchMessages[locale].passReasons[r]}
              </Submit>
            ))}
          </div>
        </form>
      ) : null}
    </div>
  );
}
