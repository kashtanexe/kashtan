"use client";

import { useTransition } from "react";
import { cn } from "@/lib/utils";
import { LOCALES, type Locale } from "@/types/domain";

const NAME: Record<Locale, string> = { en: "English", fr: "Français" };

export function LanguageSwitch({ locale, action, className }: { locale: Locale; action: (locale: string) => Promise<void>; className?: string }) {
  const [pending, start] = useTransition();
  return (
    <div className={cn("flex gap-1 text-xs font-medium", className)}>
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-label={NAME[l]}
          aria-pressed={l === locale}
          disabled={pending}
          onClick={() => start(() => action(l))}
          className={cn("min-h-9 min-w-9 rounded-lg uppercase", l === locale ? "bg-slate-200 text-slate-900" : "text-slate-500 hover:text-slate-900")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
