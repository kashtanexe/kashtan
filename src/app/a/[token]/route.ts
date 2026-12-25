import { NextResponse, type NextRequest } from "next/server";
import { appMessages } from "@/i18n/messages/app";
import { pitchMessages } from "@/i18n/messages/pitch";
import { escapeHtml } from "@/lib/text";
import { appUrl } from "@/lib/env";
import { verifyToken } from "@/lib/tokens";
import { acceptPitch, passPitch } from "@/server/pitches/decide";
import { getRepo } from "@/server/repo";
import { PASS_REASONS, type Locale, type PassReason } from "@/types/domain";

/**
 * Signed one-click actions from emails (no login): /a/<token>.
 * GET only shows a confirmation, so that link scanners cannot take a decision. POST acts.
 */
function page(locale: Locale, title: string, body: string, confirm?: { label: string; color: string }) {
  const button = confirm
    ? `<form method="post"><button style="background:${confirm.color};color:#fff;border:0;border-radius:9px;min-height:44px;padding:0 24px;font-weight:600;font-size:16px;cursor:pointer">${escapeHtml(confirm.label)}</button></form>`
    : "";
  return new NextResponse(
    `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title></head>
<body style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#f8fafc;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px;box-sizing:border-box">
<main style="background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:28px;max-width:420px;width:100%;text-align:center;box-sizing:border-box">
<h1 style="font-size:20px;margin:0 0 8px">${escapeHtml(title)}</h1><p style="color:#475569;font-size:15px;line-height:1.5;margin:0 0 20px">${escapeHtml(body)}</p>${button}
<p style="margin:20px 0 0"><a href="${appUrl()}/app" style="color:#254beb;font-size:14px">${escapeHtml(appMessages[locale].oneClick.open)}</a></p></main></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } },
  );
}

type Params = { params: Promise<{ token: string }> };

/** Either the page that ends the visit, or everything needed to act. */
async function resolve({ params }: Params) {
  const payload = verifyToken((await params).token);
  const repo = getRepo();
  const pitch = payload && (payload.p === "accept" || payload.p === "pass") ? await repo.getPitch(payload.s) : null;
  const exec = pitch ? await repo.getExec(pitch.execId) : null;
  if (!payload || !pitch || !exec) {
    const [title, body] = appMessages.fr.oneClick.expired;
    const [titleEn, bodyEn] = appMessages.en.oneClick.expired;
    return { done: page("en", `${titleEn} / ${title}`, `${bodyEn} ${body}`) };
  }
  const m = appMessages[exec.locale].oneClick;
  if (pitch.status !== "surfaced" && pitch.status !== "filtered") return { done: page(exec.locale, m.decided[0]!, m.decided[1]!) };
  const [answers, vendor] = await Promise.all([repo.getAnswers(pitch.id), repo.getVendor(pitch.vendorId)]);
  const reason: PassReason = PASS_REASONS.find((r) => r === payload.x) ?? "not_priority";
  return { action: payload.p as "accept" | "pass", pitch, m, locale: exec.locale, company: answers?.companyName ?? vendor?.name ?? "", reason };
}

export async function GET(_req: NextRequest, ctx: Params) {
  const r = await resolve(ctx);
  if (r.done) return r.done;
  return r.action === "accept"
    ? page(r.locale, r.m.acceptTitle, r.m.acceptBody(r.company), { label: r.m.confirm, color: "#047857" })
    : page(r.locale, r.m.passTitle, r.m.passBody(r.company, pitchMessages[r.locale].passReasons[r.reason]), { label: r.m.confirm, color: "#334155" });
}

export async function POST(_req: NextRequest, ctx: Params) {
  const r = await resolve(ctx);
  if (r.done) return r.done;
  if (r.action === "accept") await acceptPitch(r.pitch.execId, r.pitch.id, "via email");
  else await passPitch(r.pitch.execId, r.pitch.id, r.reason, "via email");
  const [title, body] = r.action === "accept" ? r.m.accepted : r.m.passed;
  return page(r.locale, title!, body!);
}
