import dashboardTexts from "@data/content/dashboard.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof dashboardTexts)["id"]> = dashboardTexts;

/** Words of the dashboard features, from data/content/dashboard.json. */
export const dashboardText = (locale: Locale) => texts[locale];
export type DashboardText = ReturnType<typeof dashboardText>;
