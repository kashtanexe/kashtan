import Link from "next/link";
import { Logo } from "@/components/logo";
import { errorMessages } from "@/i18n/messages/errors";
import { getLocale } from "@/i18n/server";

export default async function NotFound() {
  const m = errorMessages[await getLocale()].notFound;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo />
      <h1 className="text-xl font-bold">{m.title}</h1>
      <p className="text-sm text-slate-600">{m.body}</p>
      <Link href="/" className="inline-flex min-h-11 items-center font-medium text-brand-700 underline">
        {m.home}
      </Link>
    </main>
  );
}
