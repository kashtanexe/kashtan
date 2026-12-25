"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Filter, Inbox, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { key: "inbox", href: "/app", icon: Inbox, also: ["/app/pitches", "/app/finds"] },
  { key: "filtered", href: "/app/filtered", icon: Filter, also: [] },
  { key: "activity", href: "/app/activity", icon: Activity, also: ["/app/outbox", "/app/digest"] },
  { key: "team", href: "/app/team", icon: Users, also: [] },
  { key: "settings", href: "/app/settings", icon: Settings, also: ["/app/onboarding"] },
] as const;

/** Side menu on a computer, bar at the bottom on a phone. */
export function AppNav({ waiting, labels, variant }: { waiting: number; labels: Record<(typeof ITEMS)[number]["key"], string>; variant: "side" | "bottom" }) {
  const path = usePathname();
  const bottom = variant === "bottom";
  return (
    <nav className={bottom ? "fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" : "flex flex-col gap-1 px-3"}>
      {ITEMS.map(({ key, href, icon: Icon, also }) => {
        const active = href === "/app" ? path === href || also.some((p) => path.startsWith(p)) : [href, ...also].some((p) => path.startsWith(p));
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "font-medium transition-colors",
              bottom ? "relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px]" : "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
              active ? "text-brand-700" : "text-slate-600 hover:text-slate-900",
              !bottom && (active ? "bg-brand-50" : "hover:bg-slate-100"),
            )}
          >
            <Icon className={bottom ? "h-5 w-5" : "h-4 w-4"} />
            {labels[key]}
            {key === "inbox" && waiting > 0 ? (
              <span className={cn("rounded-full bg-brand-600 px-1.5 text-xs tabular-nums text-white", bottom ? "absolute left-1/2 top-1 ml-2 text-[10px]" : "ml-auto")}>{waiting}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
