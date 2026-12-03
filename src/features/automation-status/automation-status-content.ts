import statusTexts from "@data/content/automation-status.json";
import type { AutomationJobStatus } from "@/features/automation-status/automation-status-types";
import type { Locale } from "@/i18n/locales";

// The words are in data/content/automation-status.json, one set per language with the same keys.
const automationStatusLabels: Record<
  Locale,
  Record<AutomationJobStatus, string>
> = statusTexts;

export function getAutomationStatusLabel(
  locale: Locale,
  status: AutomationJobStatus,
): string {
  return automationStatusLabels[locale][status];
}
