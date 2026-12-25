import type { Metadata } from "next";
import { appMessages } from "./messages/app";
import { getLocale } from "./server";

/** generateMetadata for a page whose title is translated. */
export function titled(pick: (m: (typeof appMessages)["en"]) => string) {
  return async (): Promise<Metadata> => ({ title: pick(appMessages[await getLocale()]) });
}
