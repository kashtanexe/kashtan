import { localTime } from "@/server/digest/select-due-execs";

export function currentQuarter(now: Date, timeZone: string): string {
  const { year, month } = localTime(now, timeZone);
  return `Q${Math.ceil(month / 3)} ${year}`;
}
