import {
  correctOfficialRecord,
  type OfficialRecordCorrectionResult,
} from "@/lib/api-official-record-corrections";
import type { RecordTrailHouse } from "@/lib/api-record-trail";
import type { metadataCompletionProtectionChoices } from "@/shared/metadata-completion/metadata-completion-model";
import type { OfficialRecordCorrectionValues } from "@/shared/official-records/official-record-corrections";
import type { MonitoringRecordView } from "./monitoring-view";

const houseByFamily: Record<
  MonitoringRecordView["correction"]["family"],
  RecordTrailHouse
> = {
  academic: "academics",
  activities: "activities",
  contracts: "contracts-proposals",
  "intellectual-property": "intellectual-properties",
  publications: "publications",
};

/** The server reads the protection type by its Indonesian label, like in completion requests. */
const serverProtectionLabels: Record<
  Exclude<
    NonNullable<OfficialRecordCorrectionValues["protection"]>,
    "unclassified"
  >,
  (typeof metadataCompletionProtectionChoices)[number]
> = {
  copyright: "Hak Cipta",
  industrial_design: "Desain Industri",
  patent: "Paten",
  trademark: "Merek",
};

function workTypeFor(
  type: NonNullable<OfficialRecordCorrectionValues["publicationType"]>,
  kmIds: readonly string[],
): string {
  if (type === "journal_article") return "journal_article";
  if (type === "conference_paper") return "conference_paper";
  if (type === "book") {
    return kmIds.includes("KM-33") ? "book" : "book_chapter";
  }
  return "other";
}

/**
 * Monitoring correction values in server correction keys. Only changed fields are sent; an empty
 * quarter means the quarter is removed and an empty KM link means the record is not tied to a KM
 * indicator.
 */
export function monitoringCorrectionChanges(
  record: MonitoringRecordView,
  values: OfficialRecordCorrectionValues,
): Record<string, string> {
  const { correction } = record;
  const changes: Record<string, string> = {};
  if (values.businessDate && correction.businessDateKey) {
    changes[correction.businessDateKey] = values.businessDate;
  }
  if (typeof values.year === "number") changes.year = String(values.year);
  if (values.reportedQuarter !== undefined) {
    changes.reportedQuarter =
      values.reportedQuarter === null ? "" : String(values.reportedQuarter);
  }
  if (values.publicationType) {
    changes.workType = workTypeFor(
      values.publicationType,
      values.kmIds ?? correction.kmIds,
    );
  }
  if (values.quartile) changes.quartile = values.quartile;
  if (values.protection && values.protection !== "unclassified") {
    changes.protectionType = serverProtectionLabels[values.protection];
  }
  for (const key of [
    "funding",
    "partner",
    "referenceNumber",
    "registrationNumber",
  ] as const) {
    if (values[key]) changes[key] = values[key];
  }
  if (values.kmIds) changes.kmIndicators = values.kmIds.join(", ");
  return changes;
}

/** Applies a Monitoring correction directly to the official record on the server. */
export function applyMonitoringCorrection(
  record: MonitoringRecordView,
  values: OfficialRecordCorrectionValues,
  reason: string,
): Promise<OfficialRecordCorrectionResult> {
  return correctOfficialRecord(
    houseByFamily[record.correction.family],
    record.publicId,
    { changes: monitoringCorrectionChanges(record, values), reason },
  );
}
