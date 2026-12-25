import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { PostmarkInboundPayload } from "@/lib/email/types";
import { classifyAliasMessage, classifyRecipient } from "@/server/intake/classify-route";
import { verifyForwarder } from "@/server/intake/verify-forwarder";

const load = (name: string) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, "../fixtures/inbound", name), "utf8")) as PostmarkInboundPayload;
const addrs = ["claire.dubois@northwindpay.example"];

const check = (headers: PostmarkInboundPayload["Headers"], secretMatches = true) => verifyForwarder({ fromEmail: addrs[0]!, headers, verifiedAddresses: addrs, secretMatches });
const tests = (value: string) => ({ Name: "X-Spam-Tests", Value: value });
const spf = (value: string) => ({ Name: "Received-SPF", Value: value });
const goodSpf = spf("Pass (sender SPF authorized) identity=mailfrom; client-ip=203.0.113.7; helo=mail.example; envelope-from=claire.dubois@northwindpay.example; receiver=x@in.filtr.example");

describe("verify forwarder", () => {
  it("accepts a forward signed by the client's domain", () => {
    expect(check(load("gmail-web-forward.json").Headers, false)).toMatchObject({ verified: true, via: "dkim" });
  });

  it("rejects a spoofed forward, unknown senders and missing checks", () => {
    expect(check(load("spoofed-exec.json").Headers)).toMatchObject({ verified: false, reason: "auth_failed" });
    expect(verifyForwarder({ fromEmail: "x@y.com", headers: [], verifiedAddresses: addrs, secretMatches: true })).toMatchObject({ reason: "not_exec_address" });
    expect(check([])).toMatchObject({ reason: "no_auth_results" });
  });

  it("accepts an unsigned forward from an allowed server only with the secret address", () => {
    const headers = [tests("HTML_MESSAGE,SPF_PASS"), goodSpf];
    expect(check(headers, true)).toMatchObject({ verified: true, via: "spf" });
    expect(check(headers, false).verified).toBe(false);
  });

  it("rejects a server that is only allowed for another domain", () => {
    expect(check([tests("DKIM_SIGNED,DKIM_VALID,SPF_PASS"), spf("Pass identity=mailfrom; envelope-from=a@attacker.example; receiver=x")]).verified).toBe(false);
  });

  it("is not fooled by headers that the sender wrote", () => {
    const forged = { Name: "Authentication-Results", Value: "mx.postmarkapp.com; dkim=pass header.d=northwindpay.example; dmarc=pass header.from=northwindpay.example" };
    expect(check([tests("SPF_FAIL"), forged]).verified).toBe(false);
    expect(check([tests("SPF_FAIL"), tests("DKIM_VALID_AU,SPF_PASS"), goodSpf]).verified).toBe(false);
    expect(check([tests("SPF_PASS"), spf("Pass identity=mailfrom; envelope-from=a@attacker.example"), goodSpf]).verified).toBe(false);
  });
});

describe("classify route", () => {
  it("detects the exec forwarding address with its secret", () => {
    expect(classifyRecipient(load("gmail-web-forward.json"), "in.filtr.example")).toMatchObject({ kind: "alias", localPart: "claire.dubois", secret: "k7f3q9" });
  });
  it("detects vendor replies via the tokenised Reply-To", () => {
    expect(classifyRecipient(load("ooo-autoreply.json"), "in.filtr.example")).toMatchObject({ kind: "vendor_reply", token: "tok_gridline" });
  });
  it("tells exec forwards from direct vendor mail", () => {
    expect(classifyAliasMessage("Claire.Dubois@northwindpay.example", addrs)).toBe("exec_forward");
    expect(classifyAliasMessage("laura.chen@atlasendpoint.com", addrs)).toBe("direct_to_alias");
  });
});
