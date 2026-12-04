import monitoringDrawersTexts from "@data/content/monitoring-drawers.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof monitoringDrawersTexts)["id"]> =
  monitoringDrawersTexts;

/** Words of the monitoring drawers, session, and toast, from data/content/monitoring-drawers.json. */
export const monitoringDrawersText = (locale: Locale) => texts[locale];
export type MonitoringDrawersText = ReturnType<typeof monitoringDrawersText>;
