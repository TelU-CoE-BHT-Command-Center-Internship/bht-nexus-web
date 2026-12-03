/**
 * Stable identity for actors in the frontend presentation data. The name is for display only;
 * permission checks always use this ID.
 */
export const nexusReviewActorIds = {
  collectionService: "SYS-COLLECTION-SERVICE",
  dataSteward: "USR-DATA-STEWARD-001",
  documentPipeline: "SYS-DOCUMENT-PIPELINE",
  matchingService: "SYS-MATCHING-SERVICE",
  workbookImport: "SYS-WORKBOOK-KM-2026",
} as const;
