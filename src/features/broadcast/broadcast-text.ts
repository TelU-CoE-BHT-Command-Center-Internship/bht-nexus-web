import broadcastTexts from "@data/content/broadcast.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof broadcastTexts)["id"]> = broadcastTexts;

/** Words of this feature, from data/content/broadcast.json. */
export const broadcastText = (locale: Locale) => texts[locale];
export type BroadcastText = ReturnType<typeof broadcastText>;
