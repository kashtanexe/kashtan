import { escapeHtml as esc } from "@/lib/text";
import type { Locale } from "@/types/domain";

/** Plain HTML email building blocks (table-based, inline styles: renders in Outlook and Gmail). */

export { esc };

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const FOOTER = {
  en: "Sent by FILTR for the person you wrote to. Reply STOP to never hear from FILTR again.",
  fr: "Envoyé par FILTR pour la personne à qui vous avez écrit. Répondez STOP pour ne plus recevoir d'email de FILTR.",
};

export function hello(name: string, locale: Locale): string {
  if (!name.trim()) return locale === "fr" ? "Bonjour," : "Hello,";
  return locale === "fr" ? `Bonjour ${name},` : `Hi ${name},`;
}

export function layout(opts: { locale: Locale; preheader: string; body: string; footer?: string }): string {
  return `<!doctype html>
<html lang="${opts.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FILTR</title></head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;border:1px solid #e5e7eb;">
<tr><td style="padding:28px 24px 8px 24px;font-size:15px;line-height:1.6;">${opts.body}</td></tr>
<tr><td style="padding:12px 24px 24px 24px;font-size:12px;line-height:1.5;color:#64748b;border-top:1px solid #f1f5f9;">
${esc(opts.footer ?? FOOTER[opts.locale])}
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

/** A simple letter: greeting, paragraphs, at most one button. The text version always matches. */
export function letter(p: { locale: Locale; subject: string; to: string; before: string[]; action?: { label: string; url: string; color?: string }; after?: string[]; footer?: string }): RenderedEmail {
  const greeting = hello(p.to, p.locale);
  const para = (t: string) => `<p>${esc(t).replace(/\n/g, "<br>")}</p>`;
  const small = (t: string) => `<p style="color:#475569;font-size:14px;">${esc(t)}</p>`;
  return {
    subject: p.subject,
    html: layout({
      locale: p.locale,
      preheader: p.before[0] ?? p.subject,
      body: [para(greeting), ...p.before.map(para), p.action ? `<p style="margin:22px 0;">${button(p.action.url, p.action.label, p.action.color)}</p>` : "", ...(p.after ?? []).map(small)].join("\n"),
      footer: p.footer,
    }),
    text: [greeting, ...p.before, p.action ? `${p.action.label}: ${p.action.url}` : "", ...(p.after ?? []), p.footer ?? FOOTER[p.locale]].filter(Boolean).join("\n\n"),
  };
}

export function button(href: string, label: string, color = "#254beb"): string {
  return `<a href="${esc(href)}" style="display:inline-block;background:${color};color:#ffffff;text-decoration:none;font-weight:600;padding:11px 20px;border-radius:9px;font-size:14px;">${esc(label)}</a>`;
}

export function ghostButton(href: string, label: string): string {
  return `<a href="${esc(href)}" style="display:inline-block;color:#334155;text-decoration:none;font-weight:500;padding:8px 12px;border-radius:8px;border:1px solid #e2e8f0;font-size:13px;margin:0 6px 6px 0;">${esc(label)}</a>`;
}

export interface CardData {
  company: string;
  oneLiner: string;
  score: number;
  threshold: number;
  tldr: string[];
  fastTrack: boolean;
  url: string;
}

export function cardBlock(c: CardData, locale: Locale): string {
  const good = c.score >= c.threshold;
  const pill = `<span style="display:inline-block;background:${good ? "#ecfdf5" : "#fffbeb"};color:${good ? "#047857" : "#b45309"};font-weight:700;border-radius:999px;padding:2px 10px;font-size:13px;">${c.score}%</span>`;
  const paid = `<span style="background:#eef4ff;color:#1d39d8;border-radius:999px;padding:2px 8px;font-size:12px;font-weight:600;">Fast-Track</span>`;
  const lines = c.tldr.filter((t) => t !== c.oneLiner);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e5e7eb;border-radius:12px;margin:12px 0;">
<tr><td style="padding:16px 18px;">
<div style="font-size:16px;font-weight:700;">${esc(c.company)} ${pill} ${c.fastTrack ? paid : ""}</div>
<div style="color:#334155;margin:6px 0 8px 0;">${esc(c.oneLiner)}</div>
${lines.length > 0 ? `<ul style="margin:0 0 8px 18px;padding:0;color:#0f172a;">${lines.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
<div style="margin-top:10px;"><a href="${esc(c.url)}" style="color:#254beb;font-weight:600;text-decoration:none;font-size:14px;">${locale === "fr" ? "Voir le détail" : "See the details"}</a></div>
</td></tr></table>`;
}
