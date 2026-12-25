// Core domain types. Field names mirror the Supabase columns (camelCase <-> snake_case).

export const LOCALES = ["en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];

export type Plan = "free" | "pro" | "enterprise";

export interface Organization {
  id: string;
  name: string;
  domain: string;
  plan: Plan;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  /** Stripe's own word: "active", "past_due", "canceled"... "none" before the first subscription. */
  subscriptionStatus: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
}

export const TEAM_ROLES = ["admin", "member"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

export interface ExecProfile {
  id: string;
  orgId: string;
  userId: string | null;
  /** Admins invite people and manage the subscription. */
  role: TeamRole;
  slug: string;
  fullName: string;
  title: string;
  email: string;
  companyName: string;
  companySize: string;
  timezone: string;
  /** Language of the app and of the emails this exec receives. */
  locale: Locale;
  bio: string;
  threshold: number;
  autoUnlock: boolean;
  autoUnlockDailyCap: number;
  calendarUrl: string;
  fastTrackEnabled: boolean;
  fastTrackPriceCents: number;
  currency: string;
  charityEnabled: boolean;
  charityName: string;
  aliasLocalPart: string;
  aliasSecret: string;
  verifiedAddresses: string[];
  onboardedAt: string | null;
  createdAt: string;
}

export const CRITERION_CATEGORIES = ["need", "technical", "security", "budget", "timing"] as const;
export type CriterionCategory = (typeof CRITERION_CATEGORIES)[number];

export const CRITERION_LEVELS = ["must", "nice", "ignore"] as const;
export type CriterionLevel = (typeof CRITERION_LEVELS)[number];

export const CRITERION_ANSWER_TYPES = ["yes_no", "text", "amount"] as const;
export type CriterionAnswerType = (typeof CRITERION_ANSWER_TYPES)[number];

/** One thing the client wants from a vendor. The client only ever picks its level. */
export interface Criterion {
  id: string;
  category: CriterionCategory;
  text: string;
  level: CriterionLevel;
  /** What the vendor is asked. */
  question: string;
  answerType: CriterionAnswerType;
  /** Yearly ceiling, for budget criteria that state one. */
  maxEur: number | null;
  /** Verbatim sentence of the client's document this comes from, when there is one. */
  sourceQuote: string | null;
  sourcePage: number | null;
}

export type CriteriaSource = "manual" | "template" | "sentence" | "document";

/** Everything a pitch is checked against. Each save creates a new version. */
export interface CriteriaSet {
  id: string;
  execId: string;
  version: number;
  criteria: Criterion[];
  source: CriteriaSource;
  /** Words that rule a vendor out wherever they appear. */
  dealbreakers: string[];
  createdAt: string;
}

export interface Vendor {
  id: string;
  domain: string;
  name: string;
  createdAt: string;
}

export interface VendorContact {
  id: string;
  vendorId: string;
  email: string;
  name: string;
  suppressed: boolean;
  createdAt: string;
}

export const PITCH_STATUSES = [
  "received",
  "challenged",
  "brief_submitted",
  "awaiting_payment",
  "scoring",
  "needs_info",
  "surfaced",
  "filtered",
  "accepted",
  "passed",
  "expired",
  "refunded",
] as const;
export type PitchStatus = (typeof PITCH_STATUSES)[number];

export type PitchSource = "alias" | "forward" | "link" | "mailbox";

export interface Pitch {
  id: string;
  execId: string;
  vendorId: string;
  contactId: string;
  source: PitchSource;
  status: PitchStatus;
  token: string;
  /** Language used with this vendor. */
  locale: Locale;
  fastTrack: boolean;
  subject: string;
  originalSnippet: string;
  inboundEmailId: string | null;
  slaDeadline: string | null;
  reminderSentAt: string | null;
  challengedAt: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export const ANSWER_CHOICES = ["yes", "partly", "no"] as const;
export type AnswerChoice = (typeof ANSWER_CHOICES)[number];

export interface CriterionAnswer {
  criterionId: string;
  /** The question as the vendor saw it. */
  question: string;
  choice: AnswerChoice | null;
  text: string;
}

export interface PitchAnswers {
  pitchId: string;
  contactName: string;
  companyName: string;
  oneLiner: string;
  /** Estimated yearly price. */
  priceEur: number;
  proofUrl: string;
  proofText: string;
  answers: CriterionAnswer[];
  /** One round of extra questions, when an indispensable point stayed unclear. */
  followUp: FollowUp | null;
  createdAt: string;
}

export interface FollowUp {
  items: { criterionId: string; question: string; reply: string }[];
  askedAt: string;
  answeredAt: string | null;
}

export const VERDICTS = ["met", "partly", "not_met", "unproven"] as const;
export type Verdict = (typeof VERDICTS)[number];

export interface CriterionVerdict {
  criterionId: string;
  category: CriterionCategory;
  text: string;
  level: "must" | "nice";
  verdict: Verdict;
  /** The vendor's own words, copied exactly. Never written by the AI. */
  evidence: string | null;
}

export type FilterReason =
  | { kind: "must_not_met"; criterionId: string; text: string }
  | { kind: "dealbreaker"; word: string }
  | { kind: "injection" };

export type RecommendedAction = "accept" | "review" | "pass";

export interface PitchScore {
  pitchId: string;
  total: number;
  verdicts: CriterionVerdict[];
  /** Any entry here keeps the pitch out of the inbox, whatever the total. */
  filterReasons: FilterReason[];
  /** Two short lines in the exec's language. */
  tldr: string[];
  recommendedAction: RecommendedAction;
  scorer: "claude" | "heuristic";
  model: string;
  promptVersion: string;
  criteriaVersion: number;
  createdAt: string;
}

export const PASS_REASONS = ["not_priority", "have_solution", "budget", "wrong_person", "not_credible"] as const;
export type PassReason = (typeof PASS_REASONS)[number];

export interface Decision {
  id: string;
  pitchId: string;
  execId: string;
  action: "accept" | "pass";
  reasonCode: PassReason | null;
  note: string;
  decidedAt: string;
}

export type PaymentStatus = "pending" | "paid" | "refunded" | "failed";

export interface Payment {
  id: string;
  pitchId: string;
  provider: "stripe" | "demo";
  checkoutSessionId: string;
  paymentIntentId: string | null;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  charity: boolean;
  slaDeadline: string | null;
  refundId: string | null;
  createdAt: string;
  paidAt: string | null;
  refundedAt: string | null;
}

export type RouteType = "exec_forward" | "direct_to_alias" | "vendor_reply" | "mailbox" | "unknown";

export interface InboundEmail {
  id: string;
  providerMessageId: string;
  execId: string | null;
  routeType: RouteType;
  fromEmail: string;
  toEmail: string;
  subject: string;
  originalSenderEmail: string | null;
  extractionMethod: string | null;
  authVerdict: string;
  outcome: string; // e.g. "challenge_sent", "dropped:loop_guard"
  note: string;
  receivedAt: string;
}

export interface OutboxEmail {
  id: string;
  kind: string;
  pitchId: string | null;
  execId: string | null;
  from: string;
  to: string;
  replyTo: string | null;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
  stream: string;
  provider: "postmark" | "demo";
  providerMessageId: string | null;
  createdAt: string;
}

export interface DigestRun {
  id: string;
  execId: string;
  weekKey: string;
  sentAt: string;
  stats: Record<string, number>;
}

export interface Suppression {
  email: string;
  reason: string;
  createdAt: string;
}

/** A pitch with everything the UI needs. */
export interface PitchView {
  pitch: Pitch;
  vendor: Vendor;
  contact: VendorContact;
  answers: PitchAnswers | null;
  score: PitchScore | null;
  decision: Decision | null;
  payment: Payment | null;
}

export interface TeamInvite {
  id: string;
  orgId: string;
  email: string;
  role: TeamRole;
  invitedBy: string | null;
  expiresAt: string;
  createdAt: string;
}

export type MailboxProvider = "outlook" | "gmail" | "demo";

/** Progress of the one-time search for forgotten vendor emails. */
export interface LookbackState {
  status: "running" | "done";
  /** Provider's page marker. */
  cursor: string | null;
  since: string;
  until: string;
  read: number;
  triaged: number;
  estimated: number;
}

export interface MailboxConnection {
  id: string;
  execId: string;
  provider: MailboxProvider;
  email: string;
  /** Encrypted. */
  refreshToken: string;
  status: "active" | "needs_reconnect";
  /** auto: send the questions to new vendors. ask_first: list them and wait. */
  mode: "auto" | "ask_first";
  folderId: string | null;
  lastSyncAt: string | null;
  recentIds: string[];
  /** Keyed hashes of the people this person already wrote to. */
  knownContacts: string[];
  knownUntil: string | null;
  lookback: LookbackState;
  lockedUntil: string | null;
  createdAt: string;
}

/** A vendor email found in the mailbox. Nobody is contacted until the person says so. */
export interface MailboxFind {
  id: string;
  execId: string;
  origin: "lookback" | "new";
  messageId: string;
  senderEmail: string;
  senderName: string;
  companyName: string;
  subject: string;
  snippet: string;
  receivedAt: string;
  emailCount: number;
  /** Text of the criteria this email seems to match. */
  matched: string[];
  criteriaTotal: number;
  status: "new" | "asked" | "ignored";
  pitchId: string | null;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  orgId: string;
  execId: string | null;
  /** Name at the time, kept if the person leaves. */
  actor: string;
  action: string;
  detail: string;
  createdAt: string;
}
