import type { OfficialRecordsText } from "@/shared/official-records/official-records-text";
import {
  type NexusPublicationView,
  type PublicationSourceCode,
  publicationSourceCodes,
} from "@/shared/official-records/publications-content";
import type { PublicationsText } from "@/shared/official-records/publications-text";

export type PublicationSourceId =
  | "all"
  | "document"
  | "google-scholar"
  | "manual"
  | "sinta"
  | "workbook-km-2026";

const sourceIds: Record<PublicationSourceCode, PublicationSourceId> = {
  document: "document",
  google_scholar: "google-scholar",
  manual: "manual",
  sinta: "sinta",
  workbook: "workbook-km-2026",
};

export function getPublicationSourceId(source: PublicationSourceCode) {
  return sourceIds[source];
}

export function publicationHasSource(
  publication: NexusPublicationView,
  sourceId: PublicationSourceId,
) {
  return (
    sourceId === "all" ||
    publication.provenance.some(
      (source) => getPublicationSourceId(source.sourceCode) === sourceId,
    )
  );
}

/** The source tab only holds sources that really form the official record. */
export function getPublicationSourceTabs(
  text: PublicationsText,
  sources: OfficialRecordsText["sources"],
  publications: readonly NexusPublicationView[],
) {
  return [
    { count: publications.length, id: "all", label: text.semuaSumber },
    ...publicationSourceCodes
      .map((source) => ({
        count: publications.filter((publication) =>
          publicationHasSource(publication, getPublicationSourceId(source)),
        ).length,
        id: getPublicationSourceId(source),
        label: sources[source],
      }))
      .filter((tab) => tab.count > 0),
  ];
}
