import type { NexusKmIndicatorId } from "@data/content/nexus-km-indicators";
import type { NexusActivityView } from "@/components/nexus-activities/nexus-activities-content";
import type { NexusIntellectualPropertyView } from "@/components/nexus-intellectual-property/nexus-intellectual-property-content";
import type { NexusPublicationView } from "@/components/nexus-publications/nexus-publications-content";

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

export const officialRecordCorrectionLabels: Record<
  OfficialRecordCorrectionField,
  string
> = {
  businessDate: "Tanggal bisnis",
  kmIds: "Kaitan indikator KM",
  protection: "Bentuk perlindungan",
  publicationType: "Bentuk karya",
  quartile: "Kuartil jurnal",
  registrationNumber: "Nomor pencatatan",
  reportedQuarter: "Triwulan dilaporkan",
  year: "Tahun",
};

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
export function officialReportedQuarterItems(record: {
  reportedQuarter?: OfficialRecordQuarter;
  reportedQuarterSource?: string;
}) {
  if (!record.reportedQuarter) return [];
  return [
    {
      key: "reportedQuarter",
      label: "Triwulan dilaporkan",
      value: `TW${record.reportedQuarter}${record.reportedQuarterSource ? ` · ${record.reportedQuarterSource}` : ""}`,
    },
  ];
}
