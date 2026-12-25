import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { PostmarkInboundPayload } from "@/lib/email/types";

// Isolated demo store, no external keys: exercises the full demo-mode pipeline.
const storeFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "gk-")), "store.json");
process.env.DEMO_STORE_PATH = storeFile;
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "POSTMARK_SERVER_TOKEN", "STRIPE_SECRET_KEY", "ANTHROPIC_API_KEY"]) delete process.env[k];

const load = (name: string) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, "../fixtures/inbound", name), "utf8")) as PostmarkInboundPayload;

const EXEC = "exec_claire";
const text = (t: string) => ({ choice: null, text: t });
const yes = { choice: "yes" as const, text: "" };
const brief = {
  contactName: "Katrin Weber",
  companyName: "Logwerk",
  oneLiner: "We cut SIEM cost by 30-40% by moving detections to your own data lake.",
  priceEur: 60_000,
  proofUrl: "https://logwerk.de/case",
  proofText: "Migrated two German payment institutions off Splunk in 9 weeks; SIEM cost down 38%.",
  answers: { crt_need: text("SIEM cost for payment companies."), crt_iso: yes, crt_gdpr: yes, crt_ref: yes, crt_sso: yes, crt_eu: yes, crt_live: yes },
};

const to = (address: string) => ({ To: address, ToFull: [{ Email: address }], OriginalRecipient: address });
const vendorMail = (id: string, from: string, body: string): PostmarkInboundPayload =>
  ({ MessageID: id, From: from, FromFull: { Email: from, Name: "" }, Subject: "Démo", TextBody: body, Headers: [], ...to("claire.dubois@in.filtr.example") }) as PostmarkInboundPayload;

describe("end-to-end demo flow", () => {
  let mods: {
    handleInbound: typeof import("@/server/intake/handle-inbound").handleInbound;
    submitBrief: typeof import("@/server/pitches/submit-brief").submitBrief;
    acceptPitch: typeof import("@/server/pitches/decide").acceptPitch;
    createFastTrackCheckout: typeof import("@/server/payments/create-checkout").createFastTrackCheckout;
    completeDemoCheckout: typeof import("@/server/payments/create-checkout").completeDemoCheckout;
    enforceSla: typeof import("@/server/payments/sla").enforceSla;
    getRepo: typeof import("@/server/repo").getRepo;
  };

  beforeAll(async () => {
    mods = {
      ...(await import("@/server/intake/handle-inbound")),
      ...(await import("@/server/pitches/submit-brief")),
      ...(await import("@/server/pitches/decide")),
      ...(await import("@/server/payments/create-checkout")),
      ...(await import("@/server/payments/sla")),
      ...(await import("@/server/repo")),
    };
  });

  it("forward → challenge → free brief → scored → accept → vendor gets calendar link", async () => {
    const res = await mods.handleInbound(load("outlook-desktop-de.json"));
    expect(res.outcome).toBe("challenge_sent");
    const repo = mods.getRepo();
    const pitch = (await repo.getPitch(res.pitchId!))!;
    expect(pitch.status).toBe("challenged");
    const outbox = await repo.listOutbox(EXEC, 5);
    const challenge = outbox.find((e) => e.kind === "challenge" && e.pitchId === pitch.id)!;
    expect(challenge.to).toBe("k.weber@logwerk.de");
    expect(challenge.headers["Auto-Submitted"]).toBe("auto-replied");
    expect(challenge.replyTo).toMatch(/^r\+.+@in\.filtr\.example$/);
    expect(challenge.from).toContain("FILTR");

    // Replaying the same Postmark message is a no-op
    expect((await mods.handleInbound(load("outlook-desktop-de.json"))).duplicate).toBe(true);

    const submitted = await mods.submitBrief(pitch.id, { ...brief, choice: "free" });
    expect(submitted).toMatchObject({ ok: true, next: "submitted", outcome: "surfaced" });
    const after = (await repo.getPitch(pitch.id))!;
    const score = (await repo.getScore(pitch.id))!;
    expect(score.scorer).toBe("heuristic");
    expect(score.filterReasons).toEqual([]);

    const { bookingUrl } = await mods.acceptPitch(after.execId, pitch.id);
    expect(bookingUrl).toContain("cal.com");
    expect((await repo.getPitch(pitch.id))!.status).toBe("accepted");
    expect((await repo.listOutbox(EXEC, 3)).some((e) => e.kind === "pitch_accepted" && e.to === "k.weber@logwerk.de")).toBe(true);
  });

  it("asks a German vendor in English and tells them what is missing", async () => {
    const repo = mods.getRepo();
    const pitch = (await repo.listPitches({ execId: EXEC, statuses: ["challenged"] }))[0]!;
    const r = await mods.submitBrief(pitch.id, { ...brief, choice: "free", answers: { crt_need: text("DORA") } });
    expect(r).toMatchObject({ ok: false, error: "missing", fields: { crt_iso: "choice" } });
  });

  it("unclear must have → one follow-up by email → answered by reply → shown", async () => {
    const repo = mods.getRepo();
    const res = await mods.handleInbound(vendorMail("m-follow", "paul@secureparis.fr", "Bonjour Claire, nous proposons une plateforme de sécurité pour les entreprises. Seriez-vous disponible pour une démo ?"));
    expect(res.outcome).toBe("challenge_sent");
    const pitch = (await repo.getPitch(res.pitchId!))!;
    expect(pitch.locale).toBe("fr");
    const vague = { ...brief, companyName: "SecureParis", oneLiner: "La plateforme de référence pour les entreprises modernes.", proofText: "De nombreuses équipes nous font confiance.", answers: { ...brief.answers, crt_need: text("Tous vos enjeux.") } };
    expect(await mods.submitBrief(pitch.id, { ...vague, choice: "free" })).toMatchObject({ ok: true, outcome: "needs_info" });
    const question = (await repo.listOutbox(EXEC, 5)).find((e) => e.kind === "follow_up" && e.pitchId === pitch.id)!;
    expect(question.html).toContain('lang="fr"');
    const reply = { ...vendorMail("m-reply", "paul@secureparis.fr", "Nous réduisons le coût du SIEM des banques."), ...to(question.replyTo!) };
    expect((await mods.handleInbound(reply)).outcome).toBe("follow_up_answered");
    expect((await repo.getPitch(pitch.id))!.status).toBe("surfaced");
  });

  it("STOP: the vendor is never contacted again", async () => {
    const repo = mods.getRepo();
    const res = await mods.handleInbound(vendorMail("m-stop1", "lea@stopme.fr", "Bonjour, je propose une démo de notre solution, avez-vous 20 minutes cette semaine ?"));
    const pitch = (await repo.getPitch(res.pitchId!))!;
    const before = (await repo.listOutbox(EXEC, 500)).length;
    const mail = (await repo.listOutbox(EXEC, 5)).find((e) => e.pitchId === pitch.id)!;
    expect((await mods.handleInbound({ ...vendorMail("m-stop2", "lea@stopme.fr", "STOP merci"), ...to(mail.replyTo!) })).outcome).toBe("opted_out");
    expect(await repo.isSuppressed("lea@stopme.fr")).toBe(true);
    expect((await repo.listOutbox(EXEC, 500)).length).toBe(before);
  });

  it("fast-track: pay → surfaced with SLA → missed SLA → automatic refund", async () => {
    const res = await mods.handleInbound(load("outlook-es-forward.json"));
    expect(res.outcome).toBe("challenge_sent");
    const repo = mods.getRepo();
    const r = await mods.submitBrief(res.pitchId!, { ...brief, contactName: "Lucía Fernández", companyName: "Guardia IA", choice: "fast_track" });
    expect(r).toMatchObject({ ok: true, next: "checkout" });
    expect((await repo.getPitch(res.pitchId!))!.status).toBe("awaiting_payment");

    const { url } = await mods.createFastTrackCheckout(res.pitchId!);
    const session = new URL(url, "http://x").searchParams.get("session")!;
    await mods.completeDemoCheckout(session);
    const paid = (await repo.getPitch(res.pitchId!))!;
    expect(paid.status).toBe("surfaced");
    expect(paid.fastTrack).toBe(true);
    expect(paid.slaDeadline).not.toBeNull();

    const result = await mods.enforceSla(new Date(Date.now() + 8 * 86_400_000));
    expect(result.refunded).toContain(res.pitchId);
    expect((await repo.getPitch(res.pitchId!))!.status).toBe("refunded");
    expect((await repo.getPaymentByPitch(res.pitchId!))!.status).toBe("refunded");
  });

  it("spoofed forwards and OOO replies contact nobody", async () => {
    const repo = mods.getRepo();
    const before = (await repo.listOutbox(EXEC, 500)).length;
    expect((await mods.handleInbound(load("spoofed-exec.json"))).outcome).toBe("dropped:spoofed_forward");
    expect((await mods.handleInbound({ ...load("ooo-autoreply.json"), To: "claire.dubois@in.filtr.example", ToFull: [{ Email: "claire.dubois@in.filtr.example" }], OriginalRecipient: "claire.dubois@in.filtr.example" })).outcome).toBe(
      "dropped:auto_submitted",
    );
    expect((await repo.listOutbox(EXEC, 500)).length).toBe(before);
  });
});
