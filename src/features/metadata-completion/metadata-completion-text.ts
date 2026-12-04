import metadataCompletionTexts from "@data/content/metadata-completion.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof metadataCompletionTexts)["id"]> =
  metadataCompletionTexts;

/** Words of this feature, from data/content/metadata-completion.json. */
export const metadataCompletionText = (locale: Locale) => texts[locale];
export type MetadataCompletionText = ReturnType<typeof metadataCompletionText>;
