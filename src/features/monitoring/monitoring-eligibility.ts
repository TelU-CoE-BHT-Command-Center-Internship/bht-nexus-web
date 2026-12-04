import type { NexusKmIndicatorId } from "@data/content/nexus-km-indicators";
import { intellectualPropertyText } from "@/features/intellectual-property/intellectual-property-text";
import { monitoringCoreText } from "@/features/monitoring/monitoring-core-text";
import type { NexusMonitoringRecord } from "@/features/monitoring/monitoring-sources";
import { publicationsText } from "@/features/publications/publications-text";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";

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

export function nexusEligibilityLabel(
  state: NexusEligibilityState,
  locale: Locale,
): string {
  return monitoringCoreText(locale).eligibilityLabels[state];
}

const eligible: NexusMonitoringEligibility = { state: "eligible" };

function ineligible(reason: string): NexusMonitoringEligibility {
  return { reason, state: "ineligible" };
}

function undetermined(reason: string): NexusMonitoringEligibility {
  return { reason, state: "undetermined" };
}

type EligibilityRule = (
  record: NexusMonitoringRecord,
  locale: Locale,
) => NexusMonitoringEligibility;

/** Work form condition for indicators that require one form. */
function requirePublicationType(
  expected: "book" | "conference_paper" | "journal_article",
  mismatch: (actual: string, locale: Locale) => string,
): EligibilityRule {
  return (record, locale) => {
    const { eligibilityReasons } = monitoringCoreText(locale);
    if (record.family !== "publications") {
      return undetermined(eligibilityReasons.wrongHouse);
    }

    const { type } = record.publication;
    if (type === expected) return eligible;
    if (type === "unclassified") {
      return undetermined(eligibilityReasons.unclassifiedWork);
    }

    return ineligible(mismatch(publicationsText(locale).types[type], locale));
  };
}

const REPUTABLE_QUARTILES = ["Q1", "Q2"] as const;

function isReputableQuartile(
  value: string | undefined,
): value is (typeof REPUTABLE_QUARTILES)[number] {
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
const outsideTopQuartiles: EligibilityRule = (record, locale) => {
  const { eligibilityReasons } = monitoringCoreText(locale);
  if (record.family !== "publications") {
    return undetermined(eligibilityReasons.wrongHouse);
  }

  const { quartile, sourceReportedQuartile } = record.publication;
  if (isReputableQuartile(quartile)) {
    return ineligible(
      fill(eligibilityReasons.km13QuartileIneligible, { quartile }),
    );
  }
  if (isReputableQuartile(sourceReportedQuartile)) {
    return ineligible(
      fill(eligibilityReasons.km13SourceLevelIneligible, {
        sourceReportedQuartile,
      }),
    );
  }
  if (quartile === undefined && sourceReportedQuartile === undefined) {
    return undetermined(eligibilityReasons.km13QuartileMissing);
  }

  return eligible;
};

/**
 * Quartile condition for KM-14: reputable international journals equivalent to Q1 or Q2. The rule
 * is positive, so only the canonical quartile can prove it; a journal level only recorded in the
 * source is not enough and leaves the record to be verified.
 */
const withinTopQuartiles: EligibilityRule = (record, locale) => {
  const { eligibilityReasons } = monitoringCoreText(locale);
  if (record.family !== "publications") {
    return undetermined(eligibilityReasons.wrongHouse);
  }

  const { quartile, quartileApplies, sourceReportedQuartile } =
    record.publication;
  if (isReputableQuartile(quartile)) return eligible;
  if (quartile !== undefined) {
    return ineligible(
      fill(eligibilityReasons.km14QuartileIneligible, { quartile }),
    );
  }
  if (!quartileApplies) {
    return undetermined(
      sourceReportedQuartile === undefined
        ? eligibilityReasons.km14NotJournalArticle
        : fill(eligibilityReasons.km14NotJournalArticleWithSource, {
            sourceReportedQuartile,
          }),
    );
  }

  return undetermined(eligibilityReasons.km14QuartileMissing);
};

/** KM-15: IPR submissions count once they have a registration number. */
const registeredIntellectualProperty: EligibilityRule = (record, locale) => {
  const { eligibilityReasons } = monitoringCoreText(locale);
  if (record.family !== "intellectual-property") {
    return undetermined(eligibilityReasons.wrongHouse);
  }

  return record.intellectualProperty.registrationNumber
    ? eligible
    : undetermined(eligibilityReasons.noRegistrationNumber);
};

/**
 * KM-16: patent submissions, counted once they have a registration number. The registration rule is
 * the same as KM-15, but the protection form must be a patent, so the two rules are not identical.
 */
const registeredPatent: EligibilityRule = (record, locale) => {
  const { eligibilityReasons } = monitoringCoreText(locale);
  if (record.family !== "intellectual-property") {
    return undetermined(eligibilityReasons.wrongHouse);
  }

  const { protection, registrationNumber } = record.intellectualProperty;
  if (protection === "unclassified") {
    return undetermined(eligibilityReasons.km16UnclassifiedProtection);
  }
  if (protection !== "patent") {
    return ineligible(
      fill(eligibilityReasons.km16WrongProtection, {
        protection: intellectualPropertyText(locale).protections[protection],
      }),
    );
  }

  return registrationNumber
    ? eligible
    : undetermined(eligibilityReasons.noRegistrationNumber);
};

/**
 * Counting conditions per indicator, from the Indicator Calculation column of the KM 2026 workbook.
 * Indicators not listed have no extra row condition in the source: scope, activity form and
 * academic level come from the worksheet the row sits in.
 */
const eligibilityRules: Partial<Record<NexusKmIndicatorId, EligibilityRule>> = {
  "KM-11": requirePublicationType("conference_paper", (actual, locale) =>
    fill(monitoringCoreText(locale).eligibilityReasons.km11WrongType, {
      actual,
    }),
  ),
  "KM-12": requirePublicationType("journal_article", (actual, locale) =>
    fill(monitoringCoreText(locale).eligibilityReasons.km12WrongType, {
      actual,
    }),
  ),
  "KM-13": outsideTopQuartiles,
  "KM-14": withinTopQuartiles,
  "KM-15": registeredIntellectualProperty,
  "KM-16": registeredPatent,
  "KM-33": requirePublicationType("book", (actual, locale) =>
    fill(monitoringCoreText(locale).eligibilityReasons.km33WrongType, {
      actual,
    }),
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
  locale: Locale,
): NexusMonitoringEligibility {
  return eligibilityRules[indicatorId]?.(record, locale) ?? eligible;
}
