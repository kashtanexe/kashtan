import type { PostmarkHeader } from "@/lib/email/types";

export interface MailMeta {
  id: string;
  fromEmail: string;
  fromName: string;
  subject: string;
  receivedAt: string;
  headers: PostmarkHeader[];
}

export interface MailPage {
  messages: MailMeta[];
  next: string | null;
}

/** The few things FILTR does in a mailbox. It cannot send or delete. */
export interface MailClient {
  /** Inbox emails received in the period. `cursor` is the `next` of the previous page. */
  listInbox(period: { since: string; until?: string; cursor?: string | null }): Promise<MailPage>;
  /** Plain text of one email. */
  readText(id: string): Promise<string>;
  /**
   * Who this person wrote to. Outlook gives the list, Gmail answers one question at a time,
   * so a client has one of the two.
   */
  sentTo?(since: string): Promise<string[]>;
  hasWrittenTo?(key: string): Promise<boolean>;
  /** Finds or creates the FILTR folder and returns its id. */
  ensureFolder(): Promise<string>;
  /** Moves an email out of the inbox. Does nothing if the email is gone. */
  move(id: string, folderId: string): Promise<void>;
}

export interface TokenSet {
  accessToken: string;
  /** Some providers give a new one at each use. */
  refreshToken: string | null;
}

export interface OAuthProvider {
  authUrl(input: { state: string; challenge: string; redirectUri: string }): string;
  exchange(input: { code: string; verifier: string; redirectUri: string }): Promise<TokenSet>;
  refresh(refreshToken: string): Promise<TokenSet>;
  address(accessToken: string): Promise<string>;
  client(accessToken: string): MailClient;
}

/** The person or their company withdrew the access: only they can fix it. */
export class ReconnectNeeded extends Error {}

export const FOLDER_NAME = "FILTR";
