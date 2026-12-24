import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import type { NexusKmIndicatorId } from "@/shared/content/nexus-km-indicators";
import type { NexusActivityView } from "@/shared/official-records/activities-content";
import type { NexusIntellectualPropertyView } from "@/shared/official-records/intellectual-property-content";
import { officialRecordsText } from "@/shared/official-records/official-records-text";
import type { NexusPublicationView } from "@/shared/official-records/publications-content";

export type OfficialRecordQuarter = 1 | 2 | 3 | 4;

/**
 * Official record fields that can be corrected directly from KM Monitoring. Only fields that decide
 * whether and when a record is counted are available. A field that is left out is unchanged; a
 * `null` reported quarter empties the quarter on purpose.
 */
export type OfficialRecordCorrectionValues = {
  /** Business date `YYYY-MM-DD` on the data home's own date field. */
  businessDate?: string;
  /** Funding of a contract or proposal in rupiah, as typed. */
  funding?: string;
  kmIds?: NexusKmIndicatorId[];
  partner?: string;
  protection?: NexusIntellectualPropertyView["protection"];
  publicationType?: NexusPublicationView["type"];
  quartile?: NonNullable<NexusPublicationView["quartile"]> | null;
  referenceNumber?: string;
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
  return activity.kind.startsWith("proposal");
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
