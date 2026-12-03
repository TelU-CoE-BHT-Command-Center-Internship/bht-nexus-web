import { workspaceText } from "@/components/workspace/workspace-text";
import type { Locale } from "@/i18n/locales";

export type NexusOfficialKpiResolutionStatus =
  | "not_applicable"
  | "resolved"
  | "undetermined";

export function officialKpiEmptyCopy(
  locale: Locale,
  status?: NexusOfficialKpiResolutionStatus,
) {
  const { kpi } = workspaceText(locale);
  if (status === "not_applicable") return kpi.notApplicable;
  if (status === "undetermined") return kpi.undetermined;
  return kpi.unlinked;
}

/**
 * Content of the KM Indicator cell in the official records table. The column is narrow, so a record
 * without an indicator uses a quiet compact marker; the full sentence stays in the record detail
 * and mobile card.
 */
export function officialKpiTableSignal(
  locale: Locale,
  kmLinks: readonly { indicator: { id: string } }[],
  status?: NexusOfficialKpiResolutionStatus,
) {
  if (kmLinks.length === 0) {
    const copy = officialKpiEmptyCopy(locale, status);
    return {
      primary: copy.shortLabel,
      subdued: true,
      title: copy.label,
      tone: "neutral" as const,
    };
  }
  return {
    primary: kmLinks.map((link) => link.indicator.id).join(", "),
    subdued: false,
    tone: "info" as const,
  };
}
