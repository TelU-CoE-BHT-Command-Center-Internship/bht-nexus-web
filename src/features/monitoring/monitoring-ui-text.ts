import monitoringUiTexts from "@data/content/monitoring-ui.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof monitoringUiTexts)["id"]> =
  monitoringUiTexts;

/** Words of the Monitoring UI, from data/content/monitoring-ui.json. */
export const monitoringUiText = (locale: Locale) => texts[locale];
export type MonitoringUiText = ReturnType<typeof monitoringUiText>;
