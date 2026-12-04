import type { NexusKmIndicatorId } from "@data/content/nexus-km-indicators";
import { intellectualPropertyText } from "@/features/intellectual-property/intellectual-property-text";
import type { NexusMonitoringRecord } from "@/features/monitoring/monitoring-sources";

/**
 * Whether an official record meets the counting condition of one indicator. A KM link says the
 * record was reported on the indicator; the counting condition says whether it really meets the
 * indicator's rule. `undetermined` means the deciding field is not recorded, so the condition can
 * be neither proven nor refuted; it is never counted.
 */
export type NexusMonitoringEligibility =
  | { state: "eligible" }
  | { reason: string; state: "ineligible" }
  | { reason: string; state: "undetermined" };

export type NexusEligibilityState = NexusMonitoringEligibility["state"];

export const nexusEligibilityLabels: Record<NexusEligibilityState, string> = {
  eligible: "Dihitung",
  ineligible: "Belum dihitung",
  undetermined: "Perlu verifikasi",
};

const eligible: NexusMonitoringEligibility = { state: "eligible" };

function ineligible(reason: string): NexusMonitoringEligibility {
  return { reason, state: "ineligible" };
}

function undetermined(reason: string): NexusMonitoringEligibility {
  return { reason, state: "undetermined" };
}

const WRONG_HOUSE =
  "Rekam ini berasal dari rumah data yang berbeda dari sumber realisasi indikator, sehingga syaratnya belum dapat diperiksa.";

const UNCLASSIFIED_WORK =
  "Bentuk karya rekam ini belum diklasifikasikan, sehingga kesesuaiannya dengan ketentuan indikator belum dapat dipastikan. Lengkapi bentuk karyanya pada rumah Data Resmi.";

const NO_REGISTRATION_NUMBER =
  "Nomor pencatatan belum tercatat, sedangkan indikator ini dihitung setelah pengajuan memperoleh nomor registrasi. Lengkapi nomor pencatatannya pada rumah Data Resmi.";

type EligibilityRule = (
  record: NexusMonitoringRecord,
) => NexusMonitoringEligibility;

/** Work form condition for indicators that require one form. */
function requirePublicationType(
  expected: "book" | "conference_paper" | "journal_article",
  mismatch: (actual: string) => string,
): EligibilityRule {
  return (record) => {
    if (record.family !== "publications") return undetermined(WRONG_HOUSE);

    const { type } = record.publication;
    if (type === expected) return eligible;
    if (type === "unclassified") return undetermined(UNCLASSIFIED_WORK);

    return ineligible(mismatch(type));
  };
}

const REPUTABLE_QUARTILES = ["Q1", "Q2"] as const;

function isReputableQuartile(value: string | undefined) {
  return (
    value !== undefined &&
    REPUTABLE_QUARTILES.includes(value as (typeof REPUTABLE_QUARTILES)[number])
  );
}

/**
 * Quartile condition for KM-13: reputable international journals other than Q1/Q2, including book
 * chapters. The rule is an exception, so the recorded journal level can exclude a record. The
 * source value is never raised to a canonical quartile; it only holds back records that are clearly
 * Q1 or Q2.
 */
const outsideTopQuartiles: EligibilityRule = (record) => {
  if (record.family !== "publications") return undetermined(WRONG_HOUSE);

  const { quartile, sourceReportedQuartile } = record.publication;
  if (isReputableQuartile(quartile)) {
    return ineligible(
      `Kuartil jurnalnya ${quartile}, sedangkan indikator ini menghitung jurnal bereputasi selain Q1 dan Q2.`,
    );
  }
  if (isReputableQuartile(sourceReportedQuartile)) {
    return ineligible(
      `Sumber mencatat level jurnalnya ${sourceReportedQuartile}, sedangkan indikator ini menghitung jurnal bereputasi selain Q1 dan Q2.`,
    );
  }
  if (quartile === undefined && sourceReportedQuartile === undefined) {
    return undetermined(
      "Level jurnal rekam ini belum tercatat, sehingga posisinya terhadap Q1 dan Q2 belum dapat dipastikan. Lengkapi kuartil jurnalnya pada rumah Data Resmi.",
    );
  }

  return eligible;
};

/**
 * Quartile condition for KM-14: reputable international journals equivalent to Q1 or Q2. The rule
 * is positive, so only the canonical quartile can prove it; a journal level only recorded in the
 * source is not enough and leaves the record to be verified.
 */
const withinTopQuartiles: EligibilityRule = (record) => {
  if (record.family !== "publications") return undetermined(WRONG_HOUSE);

  const { quartile, quartileApplies, sourceReportedQuartile } =
    record.publication;
  if (isReputableQuartile(quartile)) return eligible;
  if (quartile !== undefined) {
    return ineligible(
      `Kuartil jurnalnya ${quartile}, sedangkan indikator ini menghitung jurnal bereputasi setara Q1 atau Q2.`,
    );
  }
  if (!quartileApplies) {
    return undetermined(
      sourceReportedQuartile === undefined
        ? "Bentuk karyanya bukan artikel jurnal, sehingga kuartil jurnal belum dapat ditetapkan untuk rekam ini."
        : `Sumber mencatat level jurnal ${sourceReportedQuartile}, tetapi bentuk karyanya bukan artikel jurnal sehingga nilai itu belum menjadi kuartil jurnal yang terverifikasi.`,
    );
  }

  return undetermined(
    "Kuartil jurnal rekam ini belum tercatat, sehingga kesetaraannya dengan Q1 atau Q2 belum dapat dipastikan. Lengkapi kuartil jurnalnya pada rumah Data Resmi.",
  );
};

/** KM-15: IPR submissions count once they have a registration number. */
const registeredIntellectualProperty: EligibilityRule = (record) => {
  if (record.family !== "intellectual-property") {
    return undetermined(WRONG_HOUSE);
  }

  return record.intellectualProperty.registrationNumber
    ? eligible
    : undetermined(NO_REGISTRATION_NUMBER);
};

/**
 * KM-16: patent submissions, counted once they have a registration number. The registration rule is
 * the same as KM-15, but the protection form must be a patent, so the two rules are not identical.
 */
const registeredPatent: EligibilityRule = (record) => {
  if (record.family !== "intellectual-property") {
    return undetermined(WRONG_HOUSE);
  }

  const { protection, registrationNumber } = record.intellectualProperty;
  if (protection === "unclassified") {
    return undetermined(
      "Bentuk perlindungan rekam ini belum diklasifikasikan, sehingga belum dapat dipastikan sebagai paten. Lengkapi bentuk perlindungannya pada rumah Data Resmi.",
    );
  }
  if (protection !== "patent") {
    return ineligible(
      `Bentuk perlindungannya ${intellectualPropertyText("id").protections[protection]}, sedangkan indikator ini menghitung pengajuan paten.`,
    );
  }

  return registrationNumber ? eligible : undetermined(NO_REGISTRATION_NUMBER);
};

/**
 * Counting conditions per indicator, from the Indicator Calculation column of the KM 2026 workbook.
 * Indicators not listed have no extra row condition in the source: scope, activity form and
 * academic level come from the worksheet the row sits in.
 */
const eligibilityRules: Partial<Record<NexusKmIndicatorId, EligibilityRule>> = {
  "KM-11": requirePublicationType(
    "conference_paper",
    (actual) =>
      `Bentuk karyanya ${actual}, sedangkan indikator ini menghitung makalah konferensi internasional terindeks.`,
  ),
  "KM-12": requirePublicationType(
    "journal_article",
    (actual) =>
      `Bentuk karyanya ${actual}, sedangkan indikator ini menghitung publikasi pada jurnal nasional terakreditasi.`,
  ),
  "KM-13": outsideTopQuartiles,
  "KM-14": withinTopQuartiles,
  "KM-15": registeredIntellectualProperty,
  "KM-16": registeredPatent,
  "KM-33": requirePublicationType(
    "book",
    (actual) =>
      `Bentuk karyanya ${actual}, sedangkan indikator ini menghitung buku, book chapter, monograf, dan referensi.`,
  ),
};

/** Whether the indicator has an extra row condition in its source. */
export function nexusIndicatorHasEligibilityRule(
  indicatorId: NexusKmIndicatorId,
) {
  return eligibilityRules[indicatorId] !== undefined;
}

export function resolveRecordEligibility(
  indicatorId: NexusKmIndicatorId,
  record: NexusMonitoringRecord,
): NexusMonitoringEligibility {
  return eligibilityRules[indicatorId]?.(record) ?? eligible;
}
