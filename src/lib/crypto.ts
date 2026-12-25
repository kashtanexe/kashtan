import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { tokenSecret } from "@/lib/tokens";

const key = (use: string) => Buffer.from(hkdfSync("sha256", tokenSecret(), "", `filtr:${use}`, 32));

/** AES-256-GCM: nonce, tag and text in one base64url string. */
export function encrypt(plain: string): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key("mailbox-token"), nonce);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64url");
}

export function decrypt(sealed: string): string {
  const raw = Buffer.from(sealed, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key("mailbox-token"), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
}

/** Lets us recognise an address again without storing it. */
export function keyedHash(value: string): string {
  return createHmac("sha256", key("known-contacts")).update(value.toLowerCase()).digest("base64url").slice(0, 16);
}
