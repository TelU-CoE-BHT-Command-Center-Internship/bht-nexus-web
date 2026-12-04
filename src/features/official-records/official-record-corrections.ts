import type { NexusKmIndicatorId } from "@data/content/nexus-km-indicators";
import type { NexusActivityView } from "@/features/activities/activities-content";
import type { NexusIntellectualPropertyView } from "@/features/intellectual-property/intellectual-property-content";
import { officialRecordsText } from "@/features/official-records/official-records-text";
import type { NexusPublicationView } from "@/features/publications/publications-content";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";

export type OfficialRecordQuarter = 1 | 2 | 3 | 4;

/**
 * Official record fields that can be corrected directly from KM Monitoring. Only fields that decide
 * whether and when a record is counted are available. A field that is left out is unchanged; a
 * `null` reported quarter empties the quarter on purpose.
 */
export type OfficialRecordCorrectionValues = {
  /** Business date `YYYY-MM-DD` on the data home's own date field. */
  businessDate?: string;
  kmIds?: NexusKmIndicatorId[];
  protection?: NexusIntellectualPropertyView["protection"];
  publicationType?: NexusPublicationView["type"];
  quartile?: NonNullable<NexusPublicationView["quartile"]> | null;
  registrationNumber?: string;
  reportedQuarter?: OfficialRecordQuarter | null;
  year?: number | null;
};

export type OfficialRecordCorrectionField =
  keyof OfficialRecordCorrectionValues;

export type OfficialRecordCorrectionChange = {
  after: string;
  before: string;
  field: OfficialRecordCorrectionField;
  label: string;
};

/** Label of each correctable field, in the page language. */
export const officialRecordCorrectionLabels = (locale: Locale) =>
  officialRecordsText(locale).correctionFields;

/**
 * A community service proposal records its submission date, other activities their implementation
 * date.
 */
export function activityUsesSubmissionDate(activity: NexusActivityView) {
  return activity.kind.startsWith("Proposal");
}

/**
 * "Reported quarter" detail row for the Official Data home. Shown only when the record carries a
 * reported quarter, with its origin.
 */
export function officialReportedQuarterItems(
  record: {
    reportedQuarter?: OfficialRecordQuarter;
    reportedQuarterSource?: string;
  },
  locale: Locale,
) {
  if (!record.reportedQuarter) return [];
  const text = officialRecordsText(locale);
  return [
    {
      key: "reportedQuarter",
      label: text.reportedQuarter,
      value: `${fill(text.quarter, { value: record.reportedQuarter })}${record.reportedQuarterSource ? ` · ${record.reportedQuarterSource}` : ""}`,
    },
  ];
}
