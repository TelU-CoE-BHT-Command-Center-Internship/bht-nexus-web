import shellTexts from "@data/content/shell.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof shellTexts)["id"]> = shellTexts;

/** Words of the workspace frame, from data/content/shell.json. */
export const shellText = (locale: Locale) => texts[locale];
export type ShellText = ReturnType<typeof shellText>;
