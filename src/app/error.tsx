"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { errorMessages } from "@/i18n/messages/errors";
import type { Locale } from "@/types/domain";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const [locale, setLocale] = useState<Locale>("en");
  // The page's language is already on <html>; it is read after mount because this also renders on the server.
  useEffect(() => setLocale(document.documentElement.lang === "fr" ? "fr" : "en"), []);
  const m = errorMessages[locale].failed;
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold">{m.title}</h1>
      <p className="text-sm text-slate-600">{m.body}</p>
      <Button type="button" onClick={reset}>
        {m.retry}
      </Button>
    </main>
  );
}
