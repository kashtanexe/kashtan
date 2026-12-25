import { headers } from "next/headers";
import { keyedHash } from "@/lib/crypto";
import { logger } from "@/lib/logger";
import { getRepo } from "@/server/repo";

const HOUR = 3600;
/** name: [uses, seconds] */
const LIMITS = {
  "login:email": [5, HOUR],
  "login:ip": [30, HOUR],
  "offer:ip": [10, HOUR],
  "offer:client": [60, HOUR],
  "answers:offer": [20, HOUR],
  "criteria:person": [30, HOUR],
  "invite:org": [30, 24 * HOUR],
  "inbound:client": [300, 24 * HOUR],
} as const satisfies Record<string, readonly [number, number]>;

/** False once the limit is passed. If the counter itself fails, people are let through. */
export async function withinLimit(name: keyof typeof LIMITS, subject: string): Promise<boolean> {
  const [uses, seconds] = LIMITS[name];
  try {
    return (await getRepo().hitRateLimit(`${name}:${keyedHash(subject)}`, seconds)) <= uses;
  } catch (err) {
    logger.error("rate limit unavailable", { name, err: String(err) });
    return true;
  }
}

/** Vercel sets x-real-ip itself, so a visitor cannot choose it. */
export async function visitorIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
