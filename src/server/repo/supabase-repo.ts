import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { correspondentKey } from "@/lib/email/address";
import { randomId } from "@/lib/utils";
import type {
  AuditEntry,
  Decision,
  DigestRun,
  CriteriaSet,
  ExecProfile,
  InboundEmail,
  MailboxConnection,
  MailboxFind,
  Organization,
  OutboxEmail,
  Payment,
  Pitch,
  PitchAnswers,
  PitchScore,
  Suppression,
  TeamInvite,
  Vendor,
  VendorContact,
} from "@/types/domain";
import type { PitchFilter, Repository } from "./types";

// ---------------------------------------------------------------------------
// camelCase <-> snake_case row mapping
// ---------------------------------------------------------------------------
type Row = Record<string, unknown>;
const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_m, c: string) => c.toUpperCase());

function toRow(obj: object, omit: string[] = []): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || omit.includes(k)) continue;
    out[toSnake(k)] = v;
  }
  return out;
}
function fromRow<T>(row: Row | null | undefined): T | null {
  if (!row) return null;
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[toCamel(k)] = v;
  return out as T;
}
function fromRows<T>(rows: Row[] | null | undefined): T[] {
  return (rows ?? []).map((r) => fromRow<T>(r)!);
}
const PAGE = 1000;

/** Supabase returns 1,000 rows at most per request, without saying that there are more. */
async function allRows(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>): Promise<Row[]> {
  const rows: Row[] = [];
  for (;;) {
    const next = check(await page(rows.length, rows.length + PAGE - 1)) ?? [];
    rows.push(...next);
    if (next.length < PAGE) return rows;
  }
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Supabase: ${res.error.message}`);
  return res.data;
}

const EXEC_VIRTUAL = ["aliasLocalPart", "aliasSecret", "verifiedAddresses"];

export class SupabaseRepository implements Repository {
  readonly kind = "supabase" as const;
  private get db(): SupabaseClient {
    return getSupabaseAdmin();
  }

  // ----- organisations & execs ------------------------------------------------
  async getOrganization(id: string) {
    return fromRow<Organization>(check(await this.db.from("organizations").select("*").eq("id", id).maybeSingle()));
  }
  async createOrganization(input: Omit<Organization, "id" | "createdAt">) {
    return fromRow<Organization>(check(await this.db.from("organizations").insert(toRow(input)).select().single()))!;
  }

  async updateOrganization(id: string, patch: Partial<Organization>) {
    return fromRow<Organization>(check(await this.db.from("organizations").update(toRow(patch, ["id", "createdAt"])).eq("id", id).select().single()))!;
  }
  async getOrganizationByStripeCustomer(customerId: string) {
    return fromRow<Organization>(check(await this.db.from("organizations").select("*").eq("stripe_customer_id", customerId).maybeSingle()));
  }
  async deleteOrganization(id: string) {
    check(await this.db.from("organizations").delete().eq("id", id));
  }
  /** Foreign keys remove most rows. Email logs only lose their owner that way, so they go first. */
  async deleteExec(id: string) {
    check(await this.db.from("outbox_emails").delete().eq("exec_id", id));
    check(await this.db.from("inbound_emails").delete().eq("exec_id", id));
    check(await this.db.from("exec_profiles").delete().eq("id", id));
  }

  private async hydrateExec(row: Row | null): Promise<ExecProfile | null> {
    if (!row) return null;
    const id = row.id as string;
    const [alias, addrs] = await Promise.all([
      this.db.from("intake_aliases").select("local_part, secret").eq("exec_id", id).maybeSingle(),
      this.db.from("exec_addresses").select("email").eq("exec_id", id),
    ]);
    const exec = fromRow<ExecProfile>(row)!;
    exec.aliasLocalPart = (alias.data?.local_part as string) ?? "";
    exec.aliasSecret = (alias.data?.secret as string) ?? "";
    exec.verifiedAddresses = (addrs.data ?? []).map((a) => a.email as string);
    return exec;
  }
  async getExec(id: string) {
    return this.hydrateExec(check(await this.db.from("exec_profiles").select("*").eq("id", id).maybeSingle()));
  }
  async getExecBySlug(slug: string) {
    return this.hydrateExec(check(await this.db.from("exec_profiles").select("*").eq("slug", slug).maybeSingle()));
  }
  async getExecByAlias(localPart: string) {
    const alias = check(await this.db.from("intake_aliases").select("exec_id").eq("local_part", localPart.toLowerCase()).maybeSingle());
    return alias ? this.getExec(alias.exec_id as string) : null;
  }
  async getExecByUserId(userId: string) {
    return this.hydrateExec(check(await this.db.from("exec_profiles").select("*").eq("user_id", userId).maybeSingle()));
  }
  async listExecs(orgId?: string) {
    const rows = await allRows((from, to) => {
      const q = this.db.from("exec_profiles").select("*").order("id").range(from, to);
      return orgId ? q.eq("org_id", orgId) : q;
    });
    return (await Promise.all(rows.map((r) => this.hydrateExec(r)))).filter((e): e is ExecProfile => Boolean(e));
  }
  async createExec(input: Omit<ExecProfile, "id" | "createdAt">) {
    const row = check(await this.db.from("exec_profiles").insert(toRow({ ...input, id: randomId("exec") }, EXEC_VIRTUAL)).select().single());
    const id = row.id as string;
    await this.syncExecVirtuals(id, input);
    return (await this.getExec(id))!;
  }
  private async syncExecVirtuals(id: string, patch: Partial<ExecProfile>) {
    if (patch.aliasLocalPart !== undefined || patch.aliasSecret !== undefined) {
      const current = check(await this.db.from("intake_aliases").select("*").eq("exec_id", id).maybeSingle());
      check(
        await this.db.from("intake_aliases").upsert(
          {
            exec_id: id,
            local_part: patch.aliasLocalPart ?? current?.local_part,
            secret: patch.aliasSecret ?? current?.secret ?? randomId().slice(0, 6),
          },
          { onConflict: "exec_id" },
        ),
      );
    }
    if (patch.verifiedAddresses) {
      check(await this.db.from("exec_addresses").delete().eq("exec_id", id));
      if (patch.verifiedAddresses.length > 0) {
        check(
          await this.db
            .from("exec_addresses")
            .insert(patch.verifiedAddresses.map((email) => ({ exec_id: id, email: email.toLowerCase(), verified_at: new Date().toISOString() }))),
        );
      }
    }
  }
  async updateExec(id: string, patch: Partial<ExecProfile>) {
    const row = toRow(patch, [...EXEC_VIRTUAL, "id", "createdAt"]);
    if (Object.keys(row).length > 0) check(await this.db.from("exec_profiles").update(row).eq("id", id));
    await this.syncExecVirtuals(id, patch);
    return (await this.getExec(id))!;
  }

  // ----- criteria ------------------------------------------------------------
  async getCurrentCriteria(execId: string) {
    return fromRow<CriteriaSet>(
      check(await this.db.from("criteria_sets").select("*").eq("exec_id", execId).order("version", { ascending: false }).limit(1).maybeSingle()),
    );
  }
  async listCriteria(execId: string) {
    return fromRows<CriteriaSet>(check(await this.db.from("criteria_sets").select("*").eq("exec_id", execId).order("version", { ascending: false })));
  }
  async saveCriteria(execId: string, input: Omit<CriteriaSet, "id" | "execId" | "version" | "createdAt">) {
    const current = await this.getCurrentCriteria(execId);
    const version = (current?.version ?? 0) + 1;
    return fromRow<CriteriaSet>(
      check(await this.db.from("criteria_sets").insert(toRow({ ...input, id: randomId("cset"), execId, version })).select().single()),
    )!;
  }

  // ----- vendors ---------------------------------------------------------------
  async upsertVendorContact(input: { email: string; name: string; companyName: string }) {
    const email = input.email.toLowerCase();
    const key = correspondentKey(email);
    let vendor = fromRow<Vendor>(check(await this.db.from("vendors").select("*").eq("domain", key).maybeSingle()));
    if (!vendor) {
      vendor = fromRow<Vendor>(
        check(await this.db.from("vendors").insert({ id: randomId("ven"), domain: key, name: input.companyName || key }).select().single()),
      )!;
    }
    let contact = fromRow<VendorContact>(check(await this.db.from("vendor_contacts").select("*").eq("email", email).maybeSingle()));
    if (!contact) {
      contact = fromRow<VendorContact>(
        check(
          await this.db
            .from("vendor_contacts")
            .insert({ id: randomId("con"), vendor_id: vendor.id, email, name: input.name || email.split("@")[0] })
            .select()
            .single(),
        ),
      )!;
    }
    return { vendor, contact };
  }
  async getVendor(id: string) {
    return fromRow<Vendor>(check(await this.db.from("vendors").select("*").eq("id", id).maybeSingle()));
  }
  async getContact(id: string) {
    return fromRow<VendorContact>(check(await this.db.from("vendor_contacts").select("*").eq("id", id).maybeSingle()));
  }
  async listVendors() {
    return fromRows<Vendor>(await allRows((from, to) => this.db.from("vendors").select("*").order("id").range(from, to)));
  }
  async addSuppression(email: string, reason: string) {
    const e = email.toLowerCase();
    check(await this.db.from("suppressions").upsert({ email: e, reason }, { onConflict: "email" }));
    check(await this.db.from("vendor_contacts").update({ suppressed: true }).eq("email", e));
  }
  async isSuppressed(email: string) {
    const row = check(await this.db.from("suppressions").select("email").eq("email", email.toLowerCase()).maybeSingle());
    return Boolean(row);
  }
  async listSuppressions() {
    return fromRows<Suppression>(await allRows((from, to) => this.db.from("suppressions").select("*").order("email").range(from, to)));
  }

  // ----- pitches ---------------------------------------------------------------
  async createPitch(input: Omit<Pitch, "id" | "createdAt" | "updatedAt">) {
    return fromRow<Pitch>(check(await this.db.from("pitches").insert(toRow({ ...input, id: randomId("pit") })).select().single()))!;
  }
  async getPitch(id: string) {
    return fromRow<Pitch>(check(await this.db.from("pitches").select("*").eq("id", id).maybeSingle()));
  }
  async getPitchByToken(token: string) {
    return fromRow<Pitch>(check(await this.db.from("pitches").select("*").eq("token", token).maybeSingle()));
  }
  async updatePitch(id: string, patch: Partial<Pitch>) {
    return fromRow<Pitch>(check(await this.db.from("pitches").update(toRow(patch, ["id", "createdAt", "updatedAt"])).eq("id", id).select().single()))!;
  }
  async listPitches(filter: PitchFilter = {}) {
    return fromRows<Pitch>(
      await allRows((from, to) => {
        let q = this.db.from("pitches").select("*").order("created_at", { ascending: false }).order("id").range(from, to);
        if (filter.execId) q = q.eq("exec_id", filter.execId);
        if (filter.execIds) q = q.in("exec_id", filter.execIds);
        if (filter.statuses) q = q.in("status", filter.statuses);
        if (filter.vendorId) q = q.eq("vendor_id", filter.vendorId);
        if (filter.fastTrack !== undefined) q = q.eq("fast_track", filter.fastTrack);
        return q;
      }),
    );
  }
  async saveAnswers(answers: PitchAnswers) {
    check(await this.db.from("pitch_answers").upsert(toRow(answers), { onConflict: "pitch_id" }));
  }
  async getAnswers(pitchId: string) {
    return fromRow<PitchAnswers>(check(await this.db.from("pitch_answers").select("*").eq("pitch_id", pitchId).maybeSingle()));
  }
  async saveScore(score: PitchScore) {
    check(await this.db.from("pitch_scores").upsert(toRow(score), { onConflict: "pitch_id" }));
  }
  async getScore(pitchId: string) {
    return fromRow<PitchScore>(check(await this.db.from("pitch_scores").select("*").eq("pitch_id", pitchId).maybeSingle()));
  }
  async saveDecision(decision: Omit<Decision, "id">) {
    return fromRow<Decision>(
      check(await this.db.from("decisions").upsert(toRow({ ...decision, id: randomId("dec") }), { onConflict: "pitch_id" }).select().single()),
    )!;
  }
  async getDecision(pitchId: string) {
    return fromRow<Decision>(check(await this.db.from("decisions").select("*").eq("pitch_id", pitchId).maybeSingle()));
  }
  async listDecisions(execId: string) {
    return fromRows<Decision>(await allRows((from, to) => this.db.from("decisions").select("*").eq("exec_id", execId).order("pitch_id").range(from, to)));
  }

  // ----- payments --------------------------------------------------------------
  async createPayment(input: Omit<Payment, "id" | "createdAt">) {
    return fromRow<Payment>(check(await this.db.from("payments").insert(toRow({ ...input, id: randomId("pay") })).select().single()))!;
  }
  async updatePayment(id: string, patch: Partial<Payment>) {
    return fromRow<Payment>(check(await this.db.from("payments").update(toRow(patch, ["id", "createdAt"])).eq("id", id).select().single()))!;
  }
  async getPaymentByPitch(pitchId: string) {
    return fromRow<Payment>(
      check(await this.db.from("payments").select("*").eq("pitch_id", pitchId).order("created_at", { ascending: false }).limit(1).maybeSingle()),
    );
  }
  async getPaymentBySession(sessionId: string) {
    return fromRow<Payment>(check(await this.db.from("payments").select("*").eq("checkout_session_id", sessionId).maybeSingle()));
  }
  async listPayments(filter: { status?: Payment["status"] } = {}) {
    return fromRows<Payment>(
      await allRows((from, to) => {
        const q = this.db.from("payments").select("*").order("id").range(from, to);
        return filter.status ? q.eq("status", filter.status) : q;
      }),
    );
  }

  // ----- intake & email --------------------------------------------------------
  async findInboundByProviderId(providerMessageId: string) {
    return fromRow<InboundEmail>(
      check(await this.db.from("inbound_emails").select("*").eq("provider_message_id", providerMessageId).maybeSingle()),
    );
  }
  async saveInbound(input: Omit<InboundEmail, "id">) {
    return fromRow<InboundEmail>(check(await this.db.from("inbound_emails").insert(toRow({ ...input, id: randomId("inb") })).select().single()))!;
  }
  async updateInbound(id: string, patch: Partial<InboundEmail>) {
    return fromRow<InboundEmail>(check(await this.db.from("inbound_emails").update(toRow(patch, ["id"])).eq("id", id).select().single()))!;
  }
  async listInbound(execId?: string) {
    let q = this.db.from("inbound_emails").select("*").order("received_at", { ascending: false }).limit(200);
    if (execId) q = q.eq("exec_id", execId);
    return fromRows<InboundEmail>(check(await q));
  }
  async lastChallengeAt(execId: string, email: string) {
    const contact = check(await this.db.from("vendor_contacts").select("id").eq("email", email.toLowerCase()).maybeSingle());
    if (!contact) return null;
    const row = check(
      await this.db
        .from("pitches")
        .select("challenged_at")
        .eq("exec_id", execId)
        .eq("contact_id", contact.id)
        .not("challenged_at", "is", null)
        .order("challenged_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    );
    return (row?.challenged_at as string) ?? null;
  }
  async logOutbox(email: Omit<OutboxEmail, "id" | "createdAt">) {
    return fromRow<OutboxEmail>(check(await this.db.from("outbox_emails").insert(toRow({ ...email, id: randomId("out") })).select().single()))!;
  }
  async listOutbox(execId: string, limit = 50) {
    return fromRows<OutboxEmail>(check(await this.db.from("outbox_emails").select("*").eq("exec_id", execId).order("created_at", { ascending: false }).limit(limit)));
  }
  async recordEmailEvent(event: { type: string; email: string; providerMessageId?: string; payload: unknown }) {
    check(await this.db.from("email_events").insert(toRow(event)));
  }

  // ----- invitations -----------------------------------------------------------
  async listInvites(orgId: string) {
    return fromRows<TeamInvite>(check(await this.db.from("team_invites").select("*").eq("org_id", orgId).order("created_at")));
  }
  async findInvitesByEmail(email: string) {
    return fromRows<TeamInvite>(
      check(await this.db.from("team_invites").select("*").eq("email", email.toLowerCase()).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false })),
    );
  }
  async saveInvite(input: Omit<TeamInvite, "id" | "createdAt">) {
    const row = toRow({ ...input, email: input.email.toLowerCase(), id: randomId("inv"), createdAt: new Date().toISOString() });
    return fromRow<TeamInvite>(check(await this.db.from("team_invites").upsert(row, { onConflict: "org_id,email" }).select().single()))!;
  }
  async deleteInvite(id: string) {
    check(await this.db.from("team_invites").delete().eq("id", id));
  }

  // ----- mailbox ---------------------------------------------------------------
  async getMailbox(execId: string) {
    return fromRow<MailboxConnection>(check(await this.db.from("mailbox_connections").select("*").eq("exec_id", execId).maybeSingle()));
  }
  async listMailboxes() {
    return fromRows<MailboxConnection>(
      await allRows((from, to) => this.db.from("mailbox_connections").select("*").eq("status", "active").order("last_sync_at", { nullsFirst: true }).order("id").range(from, to)),
    );
  }
  async saveMailbox(input: Omit<MailboxConnection, "id" | "createdAt">) {
    return fromRow<MailboxConnection>(
      check(await this.db.from("mailbox_connections").upsert(toRow({ ...input, id: randomId("mbx") }), { onConflict: "exec_id" }).select().single()),
    )!;
  }
  async updateMailbox(id: string, patch: Partial<MailboxConnection>) {
    check(await this.db.from("mailbox_connections").update(toRow(patch, ["id", "createdAt"])).eq("id", id));
  }
  async deleteMailbox(execId: string) {
    check(await this.db.from("mailbox_connections").delete().eq("exec_id", execId));
  }
  async lockMailbox(id: string, seconds: number) {
    const now = new Date();
    const rows = check(
      await this.db
        .from("mailbox_connections")
        .update({ locked_until: new Date(now.getTime() + seconds * 1000).toISOString() })
        .eq("id", id)
        .or(`locked_until.is.null,locked_until.lt.${now.toISOString()}`)
        .select("id"),
    );
    return (rows ?? []).length > 0;
  }
  async listFinds(execId: string) {
    return fromRows<MailboxFind>(check(await this.db.from("mailbox_finds").select("*").eq("exec_id", execId).limit(500)));
  }
  async getFind(id: string) {
    return fromRow<MailboxFind>(check(await this.db.from("mailbox_finds").select("*").eq("id", id).maybeSingle()));
  }
  async findBySender(execId: string, senderEmail: string) {
    return fromRow<MailboxFind>(check(await this.db.from("mailbox_finds").select("*").eq("exec_id", execId).eq("sender_email", senderEmail).maybeSingle()));
  }
  async saveFind(input: Omit<MailboxFind, "id" | "createdAt">) {
    return fromRow<MailboxFind>(check(await this.db.from("mailbox_finds").insert(toRow({ ...input, id: randomId("fnd") })).select().single()))!;
  }
  async updateFind(id: string, patch: Partial<MailboxFind>) {
    check(await this.db.from("mailbox_finds").update(toRow(patch, ["id", "createdAt"])).eq("id", id));
  }

  // ----- activity log, limits, clean-up ----------------------------------------
  async addAudit(entry: Omit<AuditEntry, "id" | "createdAt">) {
    check(await this.db.from("audit_log").insert(toRow({ ...entry, id: randomId("aud") })));
  }
  async listAudit(orgId: string, limit = 100) {
    return fromRows<AuditEntry>(check(await this.db.from("audit_log").select("*").eq("org_id", orgId).order("created_at", { ascending: false }).limit(limit)));
  }
  async hitRateLimit(key: string, windowSeconds: number) {
    return check(await this.db.rpc("hit_rate_limit", { p_key: key, p_window_seconds: windowSeconds })) as number;
  }
  async purgeOldData() {
    check(await this.db.rpc("purge_old_data"));
  }

  // ----- digests ---------------------------------------------------------------
  async saveDigestRun(run: Omit<DigestRun, "id">) {
    return fromRow<DigestRun>(
      check(await this.db.from("digest_runs").upsert(toRow({ ...run, id: randomId("dig") }), { onConflict: "exec_id,week_key" }).select().single()),
    )!;
  }
  async getDigestRun(execId: string, weekKey: string) {
    return fromRow<DigestRun>(check(await this.db.from("digest_runs").select("*").eq("exec_id", execId).eq("week_key", weekKey).maybeSingle()));
  }
}
