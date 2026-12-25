"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { appMessages } from "@/i18n/messages/app";
import { cn, formatDate } from "@/lib/utils";
import type { Locale } from "@/types/domain";

export function SlaCountdown({ deadline, locale, timeZone }: { deadline: string; locale: Locale; timeZone: string }) {
  const m = appMessages[locale].decide;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const ms = now === null ? null : new Date(deadline).getTime() - now;
  const h = ms === null ? 0 : Math.floor(ms / 3_600_000);
  const text =
    ms === null
      ? `${m.due} ${formatDate(deadline, locale, timeZone)}`
      : ms <= 0
        ? m.timeLeft.over
        : h >= 48
          ? m.timeLeft.days(Math.floor(h / 24), h % 24)
          : m.timeLeft.hours(h, String(Math.floor((ms % 3_600_000) / 60_000)).padStart(2, "0"));
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", ms !== null && h < 36 ? "text-rose-700" : "text-brand-800")}>
      <Timer className="h-3.5 w-3.5" />
      {text}
    </span>
  );
}
