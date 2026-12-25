import type { Metadata } from "next";
import { getLocale } from "@/i18n/server";
import "./globals.css";

const DESCRIPTION = {
  en: "FILTR asks every vendor a few questions, compares the answers with your criteria, and shows you only the offers that match.",
  fr: "FILTR pose quelques questions à chaque fournisseur, compare les réponses à vos critères et ne vous montre que les offres qui correspondent.",
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: { default: "FILTR", template: "%s · FILTR" }, description: DESCRIPTION[await getLocale()] };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={await getLocale()}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
