import { cn } from "@/lib/utils";

/** Green at or above the client's own limit, amber close to it, red below. */
export function ScoreBadge({ score, threshold, label, size = "md" }: { score: number; threshold: number; label?: string; size?: "sm" | "md" }) {
  const tone = score >= threshold ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : score >= threshold - 20 ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-rose-50 text-rose-700 ring-rose-200";
  return (
    <div className={cn("flex shrink-0 flex-col items-center justify-center rounded-2xl font-bold tabular-nums ring-1 ring-inset", tone, size === "sm" ? "h-11 w-11 text-sm" : "h-16 w-16 text-xl")}>
      <span className="leading-none">{score}%</span>
      {label && size !== "sm" ? <span className="mt-1 text-[10px] font-medium">{label}</span> : null}
    </div>
  );
}
