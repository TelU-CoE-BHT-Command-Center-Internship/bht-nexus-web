import type { NexusKmIndicator } from "@data/content/nexus-km-indicators";
import type { ImageProps } from "next/image";
import type { NexusMemberId } from "@/components/nexus-members/nexus-member-identity";
import {
  type MetadataCompletionFieldKey,
  type MetadataCompletionProposal,
  type MetadataCompletionResolutions,
  metadataCompletionFieldLabels,
  metadataCompletionFieldState,
} from "@/components/nexus-metadata-completion/nexus-metadata-completion-model";
import type { NexusOfficialSourceMetadataItem } from "@/components/nexus-workspace-ui/nexus-official-source-metadata";

/**
 * Work form per bibliographic metadata (SRS REQ-FUNC-022 `work type`). Deliberately NOT derived
 * from the KM indicator: KM is a reporting classification, the type is a property of the work. The
 * workbook shows they can differ, e.g. KM-13 includes book chapters, and one KM-13 row has
 * conference proceedings as its venue.
 */
type PublicationType =
  | "Artikel Jurnal"
  | "Belum diklasifikasikan"
  | "Buku / Book Chapter"
  | "Makalah Konferensi";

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

type PublicationQuality = "Lengkap" | "Perlu dilengkapi";

export type PublicationCompletionFieldKey = MetadataCompletionFieldKey;
export type PublicationCompletionResolutions = MetadataCompletionResolutions;

export const publicationCompletionFieldLabels: Record<
  PublicationCompletionFieldKey,
  string
> = metadataCompletionFieldLabels;

export type PublicationMetadataProposal = MetadataCompletionProposal;

export const publicationSourceNames = [
  "Workbook KM 2026",
  "SINTA",
  "Google Scholar",
  "Dokumen",
  "Manual",
] as const;

export type PublicationSourceName = (typeof publicationSourceNames)[number];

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
  source: PublicationSourceName;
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
    decision:
      | "Dihubungkan ke rekam resmi"
      | "Disetujui sebagai data baru"
      | "Rekam resmi diperbarui"
      | "Pelengkapan metadata disetujui";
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

/**
 * Short label for filter controls. The long official KM label is still used in the publication
 * detail so the reference does not change.
 */
export const publicationIndicatorShortLabels: Record<
  PublicationIndicatorId,
  string
> = {
  "KM-11": "Makalah konferensi internasional",
  "KM-12": "Jurnal nasional S1-S4",
  "KM-13": "Jurnal internasional selain Q1/Q2",
  "KM-14": "Jurnal internasional Q1/Q2",
  "KM-33": "Buku / book chapter",
};

/** Display title for a record whose title is not recorded in the source. */
export function publicationDisplayTitle(publication: NexusPublicationView) {
  return publication.title || `Judul belum tercatat · ${publication.venue}`;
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
  if (publication.type === "Belum diklasifikasikan") return "pending_type";
  if (!publication.quartileApplies) return "not_applicable";
  if (publication.quartile) return "available";

  const state = metadataCompletionFieldState(
    publication.resolvedMetadata,
    "quartile",
    publication.missingFields.includes("quartile"),
  );
  return state === "not-available" ? "not_available" : "unresolved";
}

export function publicationQuartileLabel(publication: NexusPublicationView) {
  const state = publicationQuartileState(publication);
  if (state === "available")
    return publication.quartile ?? "Belum diverifikasi";
  if (state === "not_available") return "Tidak tersedia";
  if (state === "pending_type") return "Belum dapat dinilai";
  if (state === "not_applicable") return "Tidak berlaku";
  return "Belum diverifikasi";
}

export function publicationAuthorNames(publication: NexusPublicationView) {
  return publication.authors.map((author) => author.name).join("; ");
}

/**
 * Structured presentation fixtures for the official-publication workflow.
 * A server adapter can replace this function without changing the page API.
 */
export function getNexusPublicationsContent(): NexusPublicationsContent {
  return {
    description:
      "Seluruh publikasi resmi CoE BHT yang sudah lolos Tinjauan. Semua publikasi masuk tanpa diseleksi lebih dulu; indikator KM dan kuartil adalah klasifikasi untuk pelaporan, bukan syarat sebuah karya tercatat sebagai data resmi.",
    officialNote:
      "Daftar ini hanya memuat rekam resmi. Kandidat yang belum selesai diperiksa tetap berada di Tinjauan.",
    title: "Publikasi",
  };
}
