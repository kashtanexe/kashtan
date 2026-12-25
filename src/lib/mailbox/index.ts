import { features } from "@/lib/env";
import type { MailboxProvider } from "@/types/domain";
import { demo } from "./demo";
import { gmail } from "./gmail";
import { outlook } from "./outlook";
import type { OAuthProvider } from "./types";

const PROVIDERS: Record<MailboxProvider, OAuthProvider> = { outlook, gmail, demo };

export const oauthProvider = (provider: MailboxProvider): OAuthProvider => PROVIDERS[provider];

/** What this installation can connect to. */
export function availableProviders(): MailboxProvider[] {
  if (!features.supabase()) return ["demo"];
  return [...(features.outlook() ? (["outlook"] as const) : []), ...(features.gmail() ? (["gmail"] as const) : [])];
}
