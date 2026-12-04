import type { Metadata } from "next";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";

type Pages = ReturnType<typeof pageText>;
/** Sections of pages.json that carry a page title and description. */
export type PageSection = {
  [K in keyof Pages]: Pages[K] extends { description: string; title: string }
    ? K
    : never;
}[keyof Pages];

/** Metadata of a workspace page in the language of its `[locale]` segment; workspace pages stay out of search. */
export async function pageMetadata(
  params: Promise<{ locale: string }>,
  section: PageSection,
): Promise<Metadata> {
  const { title, description } = pageText(await pageLocale(params))[section];
  return { title, description, robots: { follow: false, index: false } };
}
