import { appUrl } from "@/lib/env";

/** Shows an email exactly as sent, without letting it run scripts. Links open in a new tab. */
export function EmailFrame({ html, title }: { html: string; title: string }) {
  const withBase = html.replace(/<head>/i, `<head><base href="${appUrl()}/" target="_blank">`);
  return <iframe title={title} srcDoc={withBase} sandbox="allow-popups allow-popups-to-escape-sandbox" loading="lazy" className="h-[560px] w-full rounded-lg bg-white" />;
}
