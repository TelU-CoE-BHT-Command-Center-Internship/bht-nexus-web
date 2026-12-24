import type { ImageProps } from "next/image";
import type { NexusOfficialSourceMetadataItem } from "@/components/workspace/official-source-metadata";
import { fill } from "@/i18n/fill";
import type { NexusKmIndicator } from "@/shared/content/nexus-km-indicators";
import type { NexusMemberId } from "@/shared/members/member-identity";
import {
  type MetadataCompletionFieldKey,
  type MetadataCompletionProposal,
  type MetadataCompletionResolutions,
  metadataCompletionFieldState,
} from "@/shared/metadata-completion/metadata-completion-model";
import type { OfficialRecordQuality } from "@/shared/official-records/official-records-text";
import type { PublicationsText } from "@/shared/official-records/publications-text";

/**
 * Work form per bibliographic metadata (SRS REQ-FUNC-022 `work type`). Deliberately NOT derived
 * from the KM indicator: KM is a reporting classification, the type is a property of the work. The
 * workbook shows they can differ, e.g. KM-13 includes book chapters, and one KM-13 row has
 * conference proceedings as its venue.
 */
export type PublicationType =
  | "book"
  | "conference_paper"
  | "journal_article"
  | "unclassified";

/**
 * KM indicators whose output is a publication. Used to constrain the workbook seed so a mistyped
 * indicator is a type error, not silently a default publication type. `OfficialPublication.kmLinks`
 * stays 0..N and may hold other indicators if relevant later.
 */
export type PublicationIndicatorId =
  | "KM-11"
  | "KM-12"
  | "KM-13"
  | "KM-14"
  | "KM-33";

type PublicationQuartile = "Q1" | "Q2" | "Q3" | "Q4";

type PublicationQuality = OfficialRecordQuality;

export type PublicationCompletionFieldKey = MetadataCompletionFieldKey;
export type PublicationCompletionResolutions = MetadataCompletionResolutions;

export type PublicationMetadataProposal = MetadataCompletionProposal;

export const publicationSourceCodes = [
  "workbook",
  "sinta",
  "google_scholar",
  "document",
  "manual",
] as const;

export type PublicationSourceCode = (typeof publicationSourceCodes)[number];

type PublicationCitationProvider = "Google Scholar" | "SINTA";

type PublicationAuthor = {
  avatarSrc?: ImageProps["src"];
  id: string;
  initials: string;
  memberId?: NexusMemberId;
  name: string;
};

/**
 * REQ-FUNC-022: source identifiers are stored with the URL and fetch time.
 * - `identifier` points to the exact location in the source, e.g. `no.14!A6:J6`.
 * - `sourceUrl` is only filled when the source has a verifiable address; workbook imports have
 *   none.
 * - `note` records mismatches between sources so provenance stays honest after rows are reconciled.
 */
type PublicationProvenance = {
  /** Name of the author column in the source, which is not necessarily the canonical label. */
  authorColumn?: string;
  capturedAt: string;
  identifier: string;
  note?: string;
  /** Name of the source, in the page language. */
  source: string;
  sourceCode: PublicationSourceCode;
  sourceUrl?: string;
};

/**
 * Links of the official record to KM indicators. May be empty: a publication is valid as official
 * data even when not linked to any indicator. The KM classification does not decide whether a
 * publication exists.
 */
type PublicationKmLink = {
  indicator: NexusKmIndicator;
  note: string;
};

export type OfficialPublication = {
  authors: PublicationAuthor[];
  citationProvider?: PublicationCitationProvider;
  citationUpdatedAt?: string;
  citations: number | null;
  doi?: string;
  /** DOI, ISBN or other official identifier recorded by the source. */
  identifier?: string;
  /** KM evaluation period in which the record is registered, not the publication year. */
  evaluationPeriod: string;
  id: string;
  issue?: string;
  kmLinks: PublicationKmLink[];
  kpiResolutionStatus?: "not_applicable" | "resolved" | "undetermined";
  missingFields: PublicationCompletionFieldKey[];
  /** Empty fields that may be completed but do not make the record incomplete. */
  optionalFields: PublicationCompletionFieldKey[];
  pages?: string;
  provenance: PublicationProvenance[];
  publicId: string;
  /**
   * Achievement quarter per reporter or auditor (1-4). Used only when the record has no business
   * date; the date always wins.
   */
  reportedQuarter?: 1 | 2 | 3 | 4;
  /** Where the reported quarter value came from, e.g. a workbook cell or a correction. */
  reportedQuarterSource?: string;
  /**
   * Publication month or date per the source. Only some sources record it: worksheet KM-12 has a
   * month-year date column, while KM-11, KM-13, KM-14 and KM-33 have none. The value is `YYYY-MM`
   * when only the month is recorded, so an unrecorded day is never invented. `year` is kept as is.
   */
  publishedOn?: string;
  publisherUrl?: string;
  quality: PublicationQuality;
  /** Approved completion value or exception. */
  resolvedMetadata?: MetadataCompletionResolutions;
  /**
   * Canonical journal quartile. Only filled for journal articles; source values on other work forms
   * are not raised to a canonical quartile.
   */
  quartile?: PublicationQuartile;
  /** `true` only for journal articles. */
  quartileApplies: boolean;
  /**
   * Value of the Journal Level column as is. Kept even when the work form is not a journal article,
   * so source data is not lost without ever being claimed as a verified journal quartile.
   */
  sourceReportedQuartile?: PublicationQuartile;
  /** Type-specific metadata from the submission that the canonical fields above do not cover. */
  sourceMetadata?: NexusOfficialSourceMetadataItem[];
  quartileSource?: string;
  review: {
    candidateId: string;
    decision: string;
    note: string;
    reviewedAt: string;
    reviewer: string;
  };
  /** Empty when the source has not recorded the work's title. */
  title: string;
  type: PublicationType;
  /** Time the official record was recorded, used when no update time exists. */
  recordedAt?: string;
  updatedAt: string;
  venue: string;
  /** `undefined` when the source has not recorded the publication year. */
  year?: number;
};

/**
 * Publication record as the Publications page shows it. A record read from the server does not
 * carry its review decision yet, so that part may be empty and is shown as is.
 */
export type NexusPublicationView = Omit<OfficialPublication, "review"> & {
  review?: OfficialPublication["review"];
};

export type NexusPublicationsContent = {
  description: string;
  officialNote: string;
  title: string;
};

/** Display title for a record whose title is not recorded in the source. */
export function publicationDisplayTitle(
  text: PublicationsText,
  publication: NexusPublicationView,
) {
  return (
    publication.title ||
    fill(text.judulBelumTercatatVenue, { venue: publication.venue })
  );
}

/**
 * Quartile label used by the desktop table, mobile card and detail so the three never name the same
 * state differently.
 */
export type PublicationQuartileState =
  | "available"
  | "not_available"
  | "not_applicable"
  | "pending_type"
  | "unresolved";

export function publicationQuartileState(
  publication: NexusPublicationView,
): PublicationQuartileState {
  if (publication.type === "unclassified") return "pending_type";
  if (!publication.quartileApplies) return "not_applicable";
  if (publication.quartile) return "available";

  const state = metadataCompletionFieldState(
    publication.resolvedMetadata,
    "quartile",
    publication.missingFields.includes("quartile"),
  );
  if (state === "not-available") return "not_available";
  return state === "not-applicable" ? "not_applicable" : "unresolved";
}

export function publicationQuartileLabel(
  text: PublicationsText,
  publication: NexusPublicationView,
) {
  const state = publicationQuartileState(publication);
  if (state === "available")
    return publication.quartile ?? text.belumDiverifikasi2;
  if (state === "not_available") return text.tidakTersedia;
  if (state === "pending_type") return text.belumDapatDinilai;
  if (state === "not_applicable") return text.tidakBerlaku;
  return text.belumDiverifikasi2;
}

export function publicationAuthorNames(publication: NexusPublicationView) {
  return publication.authors.map((author) => author.name).join("; ");
}

/**
 * Structured presentation fixtures for the official-publication workflow.
 * A server adapter can replace this function without changing the page API.
 */
export function getNexusPublicationsContent(
  text: PublicationsText,
): NexusPublicationsContent {
  return {
    description: text.seluruhPublikasiResmiCoeBht,
    officialNote: text.daftarIniHanyaMemuatRekam,
    title: text.publikasi,
  };
}
