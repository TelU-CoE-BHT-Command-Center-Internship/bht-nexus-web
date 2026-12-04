import activitiesTexts from "@data/content/activities.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof activitiesTexts)["id"]> = activitiesTexts;

/** Words of this feature, from data/content/activities.json. */
export const activitiesText = (locale: Locale) => texts[locale];
export type ActivitiesText = ReturnType<typeof activitiesText>;
