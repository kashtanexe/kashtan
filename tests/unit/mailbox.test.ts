import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decrypt, encrypt, keyedHash } from "@/lib/crypto";
import { correspondentKey } from "@/lib/email/address";
import { gmail, parseFrom } from "@/lib/mailbox/gmail";
import { outlook } from "@/lib/mailbox/outlook";
import { ReconnectNeeded } from "@/lib/mailbox/types";
import { beginConnection, disconnectMailbox, finishConnection } from "@/server/mailbox/connection";
import { askFind, ignoreFind, syncMailbox, waitingFinds } from "@/server/mailbox/sync";
import { getRepo } from "@/server/repo";
import { DEMO_EXEC_ID } from "@/server/repo/demo-seed";
import type { ExecProfile } from "@/types/domain";

const claire = async () => (await getRepo().getExec(DEMO_EXEC_ID))!;

async function connect(exec: ExecProfile) {
  const { url, verifier } = beginConnection(exec, "demo");
  const state = new URL(url).searchParams.get("state")!;
  return finishConnection(exec, "demo", { code: "demo", state, verifier });
}

beforeEach(async () => getRepo().reset?.());

describe("connecting", () => {
  it("saves the access encrypted", async () => {
    const box = (await connect(await claire()))!;
    expect(box.refreshToken).not.toBe(decrypt(box.refreshToken));
    expect(Number(decrypt(box.refreshToken))).toBeGreaterThan(0);
  });

  it("refuses a state made for someone else, another browser or another provider", async () => {
    const exec = await claire();
    const { url, verifier } = beginConnection(exec, "demo");
    const state = new URL(url).searchParams.get("state")!;
    expect(await finishConnection({ ...exec, id: "exec_other" }, "demo", { code: "demo", state, verifier })).toBeNull();
    expect(await finishConnection(exec, "demo", { code: "demo", state, verifier: "another" })).toBeNull();
    expect(await finishConnection(exec, "outlook", { code: "demo", state, verifier })).toBeNull();
  });

  it("detects a changed secret", () => {
    const sealed = encrypt("token");
    const flipped = `${sealed.slice(0, -2)}${sealed.endsWith("AA") ? "BB" : "AA"}`;
    expect(() => decrypt(flipped)).toThrow();
  });
});

describe("syncing the example mailbox", () => {
  it("asks the new vendor, and only lists the forgotten ones", async () => {
    const repo = getRepo();
    const exec = await claire();
    const before = (await repo.listOutbox(exec.id, 500)).length;
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
    const box = (await connect(exec))!;
    vi.setSystemTime(Date.now() + 5 * 60_000);
    await syncMailbox(box);
    vi.useRealTimers();

    const sent = (await repo.listOutbox(exec.id, 500)).slice(0, -before);
    expect(sent.map((e) => [e.kind, e.to])).toEqual([["challenge", "sofia.lindqvist@keystrand.example"]]);

    const finds = await waitingFinds(exec.id);
    expect(finds.map((f) => f.senderEmail).sort()).toEqual(["hannah.weiss@tidelock.example", "marc.delorme@oriveo-secure.example", "tom@brightdesk-seating.example"]);
    expect(finds.find((f) => f.senderEmail.startsWith("marc"))!.emailCount).toBe(2);
    expect(finds.at(-1)!.senderEmail).toBe("tom@brightdesk-seating.example");
    expect((await repo.getMailbox(exec.id))!.lookback.status).toBe("done");
    expect((await repo.getMailbox(exec.id))!.lockedUntil).toBeNull();
  });

  it("does nothing twice", async () => {
    const repo = getRepo();
    const exec = await claire();
    await syncMailbox((await connect(exec))!);
    const [pitches, finds] = [(await repo.listPitches({ execId: exec.id })).length, (await repo.listFinds(exec.id)).length];
    await syncMailbox((await repo.getMailbox(exec.id))!);
    expect((await repo.listPitches({ execId: exec.id })).length).toBe(pitches);
    expect((await repo.listFinds(exec.id)).length).toBe(finds);
  });

  it("lists new vendors too when the person wants to be asked first", async () => {
    const repo = getRepo();
    const exec = await claire();
    const box = (await connect(exec))!;
    await repo.updateMailbox(box.id, { mode: "ask_first" });
    const pitches = (await repo.listPitches({ execId: exec.id })).length;
    await syncMailbox({ ...box, mode: "ask_first" });
    expect((await repo.listPitches({ execId: exec.id })).length).toBe(pitches);
    expect((await waitingFinds(exec.id)).some((f) => f.origin === "new")).toBe(true);
  });

  it("sends the questions once, after a yes", async () => {
    const repo = getRepo();
    const exec = await claire();
    await syncMailbox((await connect(exec))!);
    const [find, other] = await waitingFinds(exec.id);
    expect(await askFind(exec, find!.id)).toBe("asked");
    expect(await askFind(exec, find!.id)).toBe("gone");
    expect(await askFind({ ...exec, id: "exec_other" }, other!.id)).toBe("gone");
    const asked = (await repo.getFind(find!.id))!;
    expect((await repo.getPitch(asked.pitchId!))!).toMatchObject({ source: "mailbox", status: "challenged" });
    await ignoreFind(exec.id, other!.id);
    expect((await waitingFinds(exec.id)).map((f) => f.id)).not.toContain(other!.id);
  });

  it("never contacts a vendor who said stop", async () => {
    const exec = await claire();
    await syncMailbox((await connect(exec))!);
    const [find] = await waitingFinds(exec.id);
    await getRepo().addSuppression(find!.senderEmail, "opt_out");
    expect(await askFind(exec, find!.id)).toBe("blocked");
  });

  it("forgets the mailbox on request", async () => {
    const exec = await claire();
    await connect(exec);
    await disconnectMailbox(exec);
    expect(await getRepo().getMailbox(exec.id)).toBeNull();
  });
});

describe("addresses", () => {
  it("groups by company, except on free mail", () => {
    expect(correspondentKey("Ann@Vendor.com")).toBe("vendor.com");
    expect(correspondentKey("ann@gmail.com")).toBe("ann@gmail.com");
    expect(correspondentKey("ann@yahoo.co.uk")).toBe("ann@yahoo.co.uk");
    expect(keyedHash("Vendor.com")).toBe(keyedHash("vendor.com"));
  });
  it("reads From headers", () => {
    expect(parseFrom('"Dupont, Marie" <Marie@Vendor.fr>')).toEqual({ name: "Dupont, Marie", email: "marie@vendor.fr" });
    expect(parseFrom("marie@vendor.fr")).toEqual({ name: "", email: "marie@vendor.fr" });
  });
});

describe("provider calls", () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const answer = (...replies: [number, unknown][]) =>
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const [status, body] = replies.shift() ?? [200, {}];
      return new Response(status === 204 ? null : JSON.stringify(body), { status });
    });
  afterEach(() => {
    vi.unstubAllGlobals();
    calls.length = 0;
  });

  it("Outlook: reads the inbox page by page, never outside Microsoft Graph", async () => {
    answer([200, { value: [{ id: "a", subject: "Hi", receivedDateTime: "2026-01-02T00:00:00Z", from: { emailAddress: { address: "A@V.com", name: "A" } }, internetMessageHeaders: [{ name: "List-Id", value: "x" }] }], "@odata.nextLink": "https://graph.microsoft.com/v1.0/next" }]);
    const client = outlook.client("t");
    const page = await client.listInbox({ since: "2026-01-01T00:00:00Z" });
    expect(page.messages[0]).toMatchObject({ fromEmail: "a@v.com", headers: [{ Name: "List-Id", Value: "x" }] });
    expect(page.next).toBe("https://graph.microsoft.com/v1.0/next");
    expect(new URL(calls[0]!.url).searchParams.get("$filter")).toBe("receivedDateTime ge 2026-01-01T00:00:00Z");
    await expect(client.listInbox({ since: "", cursor: "https://evil.example/next" })).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  it("Outlook: ignores an email that is gone", async () => {
    answer([404, {}]);
    await expect(outlook.client("t").move("x", "folder")).resolves.toBeUndefined();
  });

  it("asks to reconnect when the access was withdrawn", async () => {
    answer([400, { error: "invalid_grant" }]);
    await expect(gmail.refresh("old")).rejects.toBeInstanceOf(ReconnectNeeded);
  });

  it("Gmail: files with a label and reads plain text first", async () => {
    const data = (s: string) => ({ data: Buffer.from(s).toString("base64url") });
    answer([200, { id: "m", payload: { mimeType: "multipart/alternative", parts: [{ mimeType: "text/html", body: data("<p>html</p>") }, { mimeType: "text/plain", body: data("plain é") }] } }], [200, {}]);
    const client = gmail.client("t");
    expect(await client.readText("m")).toBe("plain é");
    await client.move("m", "Label_1");
    expect(JSON.parse(String(calls[1]!.init.body))).toEqual({ addLabelIds: ["Label_1"], removeLabelIds: ["INBOX"] });
  });
});
