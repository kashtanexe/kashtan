const FREE_MAIL = /^(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|aol|proton|protonmail|pm|gmx|web|mail|orange|wanadoo|free|sfr|laposte|neuf|bbox)\.[a-z.]{2,6}$/;

export const domainOf = (email: string): string => email.trim().toLowerCase().split("@")[1] ?? "";

/** What identifies a company from an address: its domain, or the whole address for gmail.com and the like. */
export function correspondentKey(email: string): string {
  const domain = domainOf(email);
  return FREE_MAIL.test(domain) ? email.trim().toLowerCase() : domain;
}

/** "ann@blue-harbor.com" gives "Blue Harbor": a readable name until the vendor gives the real one. */
export function companyNameOf(email: string): string {
  const key = correspondentKey(email);
  if (key.includes("@")) return key;
  const parts = key.split(".");
  // The name comes before the ending, which has two parts in co.uk and the like.
  const ending = parts.length > 2 && /^(co|com|org|net|gouv|gov|ac)$/.test(parts.at(-2)!) ? 2 : 1;
  return (parts.at(-1 - ending) ?? key).replace(/(^|-)(\p{L})/gu, (_m, dash: string, c: string) => `${dash ? " " : ""}${c.toUpperCase()}`);
}
