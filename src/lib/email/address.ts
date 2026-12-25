const FREE_MAIL = /^(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|aol|proton|protonmail|pm|gmx|web|mail|orange|wanadoo|free|sfr|laposte|neuf|bbox)\.[a-z.]{2,6}$/;

export const domainOf = (email: string): string => email.trim().toLowerCase().split("@")[1] ?? "";

/** What identifies a company from an address: its domain, or the whole address for gmail.com and the like. */
export function correspondentKey(email: string): string {
  const domain = domainOf(email);
  return FREE_MAIL.test(domain) ? email.trim().toLowerCase() : domain;
}
