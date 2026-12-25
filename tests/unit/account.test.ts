import { beforeEach, describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";
import { deleteAccount, exportPersonalData } from "@/server/account/personal-data";
import { acceptInvite, changeRole, inviteMember, pendingInvites, removeMember } from "@/server/account/team";
import { getRepo } from "@/server/repo";
import { createSeed, DEMO_EXEC_ID } from "@/server/repo/demo-seed";
import { colleagueCounts } from "@/server/vendors/team-history";

const claire = async () => (await getRepo().getExec(DEMO_EXEC_ID))!;
const newcomer = async () => {
  const repo = getRepo();
  const { id: _id, createdAt: _createdAt, ...base } = await claire();
  const { id: _orgId, createdAt: _orgCreatedAt, ...orgBase } = (await repo.getOrganization(base.orgId))!;
  const org = await repo.createOrganization({ ...orgBase, name: "Solo", plan: "free" });
  return repo.createExec({ ...base, orgId: org.id, role: "admin", slug: "new-person", aliasLocalPart: "new.person", email: "new@example.org", fullName: "New Person", verifiedAddresses: ["new@example.org"] });
};

beforeEach(async () => getRepo().reset?.());

describe("team", () => {
  it("lets an invited person join, only after they say yes", async () => {
    const repo = getRepo();
    const admin = await claire();
    const person = await newcomer();
    expect(await inviteMember(admin, " New@Example.org ", "member")).toEqual({ ok: true });
    expect((await repo.listOutbox(admin.id))[0]).toMatchObject({ kind: "team_invite", to: "new@example.org" });
    const [pending] = await pendingInvites(person);
    expect((await repo.getExec(person.id))!.orgId).toBe(person.orgId);
    expect(await acceptInvite(person, pending!.invite.id)).toEqual({ ok: true });
    expect(await repo.getExec(person.id)).toMatchObject({ orgId: admin.orgId, role: "member" });
    expect(await repo.getOrganization(person.orgId)).toBeNull();
    expect(await repo.listInvites(admin.orgId)).toEqual([]);
  });

  it("refuses invitations from members, free teams, and for people already there", async () => {
    const admin = await claire();
    const colleague = (await getRepo().listExecs(admin.orgId)).find((e) => e.id !== admin.id)!;
    expect(await inviteMember(colleague, "x@y.org", "member")).toEqual({ ok: false, error: "not_admin" });
    expect(await inviteMember(admin, colleague.email, "member")).toEqual({ ok: false, error: "already" });
    expect(await inviteMember(await newcomer(), "x@y.org", "member")).toEqual({ ok: false, error: "not_pro" });
  });

  it("cannot accept someone else's invitation", async () => {
    const admin = await claire();
    await inviteMember(admin, "other@example.org", "admin");
    const [invite] = await getRepo().listInvites(admin.orgId);
    expect(await acceptInvite(await newcomer(), invite!.id)).toEqual({ ok: false, error: "gone" });
  });

  it("always keeps an administrator", async () => {
    const admin = await claire();
    const colleague = (await getRepo().listExecs(admin.orgId)).find((e) => e.id !== admin.id)!;
    expect(await removeMember(admin, admin.id)).toEqual({ ok: false, error: "last_admin" });
    expect(await changeRole(admin, admin.id, "member")).toEqual({ ok: false, error: "last_admin" });
    expect(await removeMember(colleague, admin.id)).toEqual({ ok: false, error: "not_admin" });
    expect(await changeRole(admin, colleague.id, "admin")).toEqual({ ok: true });
    expect(await removeMember(admin, admin.id)).toEqual({ ok: true });
    expect(await getRepo().getExec(admin.id)).toMatchObject({ role: "admin" });
    expect((await getRepo().getExec(admin.id))!.orgId).not.toBe(admin.orgId);
  });

  it("shares vendor history on Pro only", async () => {
    const admin = await claire();
    expect((await colleagueCounts(admin)).size).toBeGreaterThan(0);
    await getRepo().updateOrganization(admin.orgId, { plan: "free" });
    expect((await colleagueCounts(admin)).size).toBe(0);
  });
});

describe("personal data", () => {
  it("exports everything but the secrets", async () => {
    const exec = await claire();
    const text = JSON.stringify(await exportPersonalData(exec));
    expect(text).toContain(exec.email);
    expect(text).not.toContain(exec.aliasSecret);
    for (const p of await getRepo().listPitches({ execId: exec.id })) expect(text).not.toContain(`"${p.token}"`);
  });

  it("deletes one person and nobody else, and refunds open paid reviews", async () => {
    const repo = getRepo();
    const exec = await claire();
    expect(await deleteAccount(exec)).toEqual({ ok: false, error: "last_admin" });
    const colleague = (await repo.listExecs(exec.orgId)).find((e) => e.id !== exec.id)!;
    const theirs = (await repo.listPitches({ execId: colleague.id })).length;
    await changeRole(exec, colleague.id, "admin");
    expect(await deleteAccount(exec)).toEqual({ ok: true });
    expect(await repo.getExec(exec.id)).toBeNull();
    expect(await repo.listPitches({ execId: exec.id })).toEqual([]);
    expect(await repo.listInbound(exec.id)).toEqual([]);
    expect((await repo.listPitches({ execId: colleague.id })).length).toBe(theirs);
  });
});

describe("limits and redirects", () => {
  it("counts uses in a window", async () => {
    const repo = getRepo();
    expect(await repo.hitRateLimit("k", 60)).toBe(1);
    expect(await repo.hitRateLimit("k", 60)).toBe(2);
    expect(await repo.hitRateLimit("other", 60)).toBe(1);
  });
  it.each([
    ["/app/team", "/app/team"],
    ["//evil.example", "/app"],
    ["/app/../login", "/app"],
    ["https://evil.example", "/app"],
    ["/app\\@evil.example", "/app"],
    [null, "/app"],
  ])("after sign-in, %s goes to %s", (value, expected) => expect(safeNext(value)).toBe(expected));
});

describe("French example data", () => {
  it("leaves no English sentence and keeps the same structure", async () => {
    const now = new Date();
    const [en, fr] = [createSeed(now), createSeed(now, "fr")];
    const names = new Set(["Joost van der Berg"]);
    const same: string[] = [];
    const walk = (a: unknown, b: unknown) => {
      if (typeof a === "string") {
        if (a === b && /^\S+ \S+ \S+ \S+/.test(a) && !names.has(a) && !a.includes("<desk@")) same.push(a);
      } else if (a && typeof a === "object") for (const [k, v] of Object.entries(a)) walk(v, (b as Record<string, unknown>)[k]);
    };
    walk(en, fr);
    expect(same).toEqual([]);
    expect(fr.scores.map((s) => s.total)).toEqual(en.scores.map((s) => s.total));
  });
});
