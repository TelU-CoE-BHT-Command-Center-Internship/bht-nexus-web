import membersTexts from "@data/content/members.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof membersTexts)["id"]> = membersTexts;

/** Words of this feature, from data/content/members.json. */
export const membersText = (locale: Locale) => texts[locale];
export type MembersText = ReturnType<typeof membersText>;
