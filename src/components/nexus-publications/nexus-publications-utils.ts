import {
  type NexusPublicationView,
  type PublicationSourceName,
  publicationSourceNames,
} from "@/components/nexus-publications/nexus-publications-content";

export type PublicationSourceId =
  | "all"
  | "document"
  | "google-scholar"
  | "manual"
  | "sinta"
  | "workbook-km-2026";

const sourceIds: Record<PublicationSourceName, PublicationSourceId> = {
  Dokumen: "document",
  "Google Scholar": "google-scholar",
  Manual: "manual",
  SINTA: "sinta",
  "Workbook KM 2026": "workbook-km-2026",
};

export function getPublicationSourceId(source: PublicationSourceName) {
  return sourceIds[source];
}

export function publicationHasSource(
  publication: NexusPublicationView,
  sourceId: PublicationSourceId,
) {
  return (
    sourceId === "all" ||
    publication.provenance.some(
      (source) => getPublicationSourceId(source.source) === sourceId,
    )
  );
}

/** The source tab only holds sources that really form the official record. */
export function getPublicationSourceTabs(
  publications: readonly NexusPublicationView[],
) {
  return [
    { count: publications.length, id: "all", label: "Semua sumber" },
    ...publicationSourceNames
      .map((source) => ({
        count: publications.filter((publication) =>
          publicationHasSource(publication, getPublicationSourceId(source)),
        ).length,
        id: getPublicationSourceId(source),
        label: source,
      }))
      .filter((tab) => tab.count > 0),
  ];
}
