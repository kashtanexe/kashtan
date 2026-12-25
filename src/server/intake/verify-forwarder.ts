import { getHeaders, type PostmarkHeader } from "@/lib/email/types";

/**
 * Postmark checks each incoming email and reports the result in its own headers:
 * X-Spam-Tests lists what passed (DKIM_VALID_AU = signed by the domain in From), and
 * Received-SPF names the address the sending server was allowed to use.
 * https://postmarkapp.com/developer/user-guide/inbound/parse-an-email
 *
 * Postmark does not write Authentication-Results. That header comes from the sender, who can
 * put anything in it, so it is never read. A sender could also add copies of Postmark's own
 * headers: a check only counts when every copy agrees.
 */
export interface SenderChecks {
  /** False when Postmark's headers are missing, for example if its spam checks are off. */
  present: boolean;
  signedByDomain: boolean;
  /** The sending server is allowed for this same domain. */
  serverAllowed: boolean;
  /** The domain says that this server may not send for it. */
  serverRefused: boolean;
}

export function checkSender(fromEmail: string, headers: PostmarkHeader[] | undefined): SenderChecks {
  const domain = fromEmail.split("@")[1] ?? "";
  const tests = getHeaders(headers, "X-Spam-Tests").map((v) => new Set(v.toUpperCase().split(/[\s,]+/)));
  const spf = getHeaders(headers, "Received-SPF");
  const all = (test: string) => tests.length > 0 && tests.every((t) => t.has(test));
  const allowedFor = (value: string) => /^\s*pass\b/i.test(value) && domainsAlign(/envelope-from="?<?([^;\s">]+)/i.exec(value)?.[1]?.split("@")[1] ?? "", domain);
  return {
    present: tests.length > 0,
    signedByDomain: all("DKIM_VALID_AU"),
    serverAllowed: all("SPF_PASS") && spf.length > 0 && spf.every(allowedFor),
    serverRefused: tests.some((t) => t.has("SPF_FAIL")),
  };
}

/** Equal, or one is a subdomain of the other. */
export function domainsAlign(a: string, b: string): boolean {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  if (!x || !y) return false;
  return x === y || x.endsWith(`.${y}`) || y.endsWith(`.${x}`);
}

export type ForwarderVerdict = { verified: true; via: "dkim" | "spf"; detail: string } | { verified: false; reason: "not_exec_address" | "auth_failed" | "no_auth_results"; detail: string };

/**
 * A forward is trusted only if it comes from one of the client's own addresses and really from that
 * domain: signed by it, or sent by an allowed server to the forwarding address with the right secret.
 * Many small Microsoft 365 companies have no signature of their own, hence the second way.
 * Without this, anyone could make FILTR write to strangers.
 */
export function verifyForwarder(input: { fromEmail: string; headers?: PostmarkHeader[]; verifiedAddresses: string[]; secretMatches: boolean }): ForwarderVerdict {
  const from = input.fromEmail.trim().toLowerCase();
  if (!input.verifiedAddresses.some((a) => a.trim().toLowerCase() === from)) return { verified: false, reason: "not_exec_address", detail: `${from} is not one of the client's addresses` };
  const checks = checkSender(from, input.headers);
  if (!checks.present) return { verified: false, reason: "no_auth_results", detail: "No X-Spam-Tests header from Postmark" };
  if (checks.signedByDomain) return { verified: true, via: "dkim", detail: "Signed by the sender's domain" };
  if (checks.serverAllowed && input.secretMatches) return { verified: true, via: "spf", detail: "Allowed server and correct forwarding address" };
  return { verified: false, reason: "auth_failed", detail: "Neither signed by the sender's domain nor sent by an allowed server to the secret address" };
}
