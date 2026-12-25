import { EARLIEST_RECORD_YEAR } from "@configs/limits";
import { fill } from "@/i18n/fill";
import type { FieldResolutions } from "@/lib/api-publications";
import { isRupiahAmount } from "@/lib/rupiah";
import type { MetadataCompletionText } from "@/shared/metadata-completion/metadata-completion-text";

/**
 * Vocabulary of metadata fields that may be proposed through the completion flow. One vocabulary is
 * shared by all official data homes so the proposal shape, exception rules and display do not
 * diverge per domain. Fields with different meanings across domains use different keys.
 */
export type MetadataCompletionFieldKey =
  | "applicant"
  | "contractEnd"
  | "contractStart"
  | "documentUrl"
  | "doi"
  | "duration"
  | "evidenceUrl"
  | "eventDate"
  | "funder"
  | "funding"
  | "issue"
  | "issn"
  | "journalVolume"
  | "location"
  | "organization"
  | "pages"
  | "partner"
  | "primaryParty"
  | "programStudy"
  | "protectionType"
  | "publicationFrequency"
  | "publisherUrl"
  | "quartile"
  | "referenceNumber"
  | "registrationNumber"
  | "role"
  | "scheme"
  | "targetGroup"
  | "team"
  | "title"
  | "type"
  | "year";

export type MetadataCompletionResolutionStatus =
  | "not-applicable"
  | "not-available"
  | "provided";

export type MetadataCompletionFieldState =
  | "available"
  | "not-available"
  | "not-applicable"
  | "not-recorded"
  | "unresolved";

export type MetadataCompletionResolution = {
  reason: string;
  status: MetadataCompletionResolutionStatus;
  value: string;
};

export type MetadataCompletionResolutions = Partial<
  Record<MetadataCompletionFieldKey, MetadataCompletionResolution>
>;

/**
 * Completion proposal waiting for a Review decision. The completion domain owns this model, not the
 * form component, so official pages and the Review session share one data contract without
 * importing each other's UI.
 */
export type MetadataCompletionProposal = {
  id: string;
  note: string;
  recordId: string;
  resolutions: MetadataCompletionResolutions;
  status: "waiting-review";
  submittedAt: string;
  submittedBy: string;
  submittedByActorId?: string;
};

/** How a field is entered; its words come from the text, see `metadataCompletionFieldConfigs`. */
type MetadataCompletionFieldStructure = {
  /** Fixed options for fields of type `choice`; these are the values the server accepts. */
  choices?: readonly string[];
  /** Numeric keypad on touch devices. */
  inputMode?: "numeric";
  maxLength?: number;
  type: "choice" | "text" | "url";
};

export type MetadataCompletionFieldConfig = MetadataCompletionFieldStructure & {
  help: string;
  key: MetadataCompletionFieldKey;
  placeholder: string;
};

/**
 * Forms of intellectual property protection that may be chosen. These are the values the server
 * accepts for the proposal, so they stay as they are in every page language; the words shown come
 * from `choiceLabels` in the text.
 */
export const metadataCompletionProtectionChoices = [
  "Hak Cipta",
  "Paten",
  "Merek",
  "Desain Industri",
] as const;

/** Forms of work that may be chosen as the final value; server values, like the protection forms. */
export const metadataCompletionTypeChoices = [
  "Artikel Jurnal",
  "Makalah Konferensi",
  "Buku / Book Chapter",
] as const;

const fieldStructures: Record<
  MetadataCompletionFieldKey,
  MetadataCompletionFieldStructure
> = {
  applicant: { type: "text" },
  contractEnd: { maxLength: 10, type: "text" },
  contractStart: { maxLength: 10, type: "text" },
  doi: { type: "text" },
  duration: { type: "text" },
  evidenceUrl: { type: "url" },
  eventDate: { maxLength: 10, type: "text" },
  funder: { type: "text" },
  funding: { type: "text" },
  issue: { type: "text" },
  issn: { type: "text" },
  journalVolume: { type: "text" },
  location: { type: "text" },
  organization: { type: "text" },
  pages: { type: "text" },
  partner: { type: "text" },
  primaryParty: { type: "text" },
  documentUrl: { type: "url" },
  programStudy: { type: "text" },
  protectionType: {
    choices: metadataCompletionProtectionChoices,
    type: "choice",
  },
  publicationFrequency: { type: "text" },
  referenceNumber: { type: "text" },
  registrationNumber: { type: "text" },
  role: { type: "text" },
  scheme: { type: "text" },
  targetGroup: { type: "text" },
  team: { type: "text" },
  publisherUrl: { type: "url" },
  quartile: { choices: ["Q1", "Q2", "Q3", "Q4"], type: "choice" },
  title: { type: "text" },
  type: { choices: metadataCompletionTypeChoices, type: "choice" },
  year: { inputMode: "numeric", maxLength: 4, type: "text" },
};

/** Field settings with their words, in the language of `text`. */
export function metadataCompletionFieldConfigs(
  text: MetadataCompletionText,
): Record<MetadataCompletionFieldKey, MetadataCompletionFieldConfig> {
  return Object.fromEntries(
    (Object.keys(fieldStructures) as MetadataCompletionFieldKey[]).map(
      (key) => [
        key,
        {
          ...fieldStructures[key],
          help: text.fieldHelp[key],
          key,
          placeholder: text.fieldPlaceholders[key],
        },
      ],
    ),
  ) as Record<MetadataCompletionFieldKey, MetadataCompletionFieldConfig>;
}

/** Word shown for a choice value; the value itself is what the server accepts. */
export function metadataCompletionChoiceLabel(
  text: MetadataCompletionText,
  choice: string,
) {
  return (
    (text.choiceLabels as Record<string, string | undefined>)[choice] ?? choice
  );
}

/** An evidence link is only accepted when complete and using HTTPS. */
function isHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/**
 * Stores a DOI in canonical form without a URL prefix or `doi:` label. Users may still paste a DOI
 * from the address bar; values reaching the candidate always have the same form for matching.
 */
export function normalizeMetadataCompletionValue(
  key: MetadataCompletionFieldKey,
  value: string,
) {
  const trimmed = value.trim();
  if (key !== "doi") return trimmed;

  return trimmed
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "")
    .trim();
}

/**
 * Error message for a submitted value, or `null` when valid. Used before confirmation so clearly
 * wrong values never reach the Review queue.
 */
export function metadataCompletionValueError(
  text: MetadataCompletionText,
  key: MetadataCompletionFieldKey,
  value: string,
): string | null {
  const trimmed = normalizeMetadataCompletionValue(key, value);

  if (trimmed.length === 0) return text.errors.required;

  if (key === "year") {
    if (!/^\d{4}$/.test(trimmed)) return text.errors.yearFormat;

    const year = Number(trimmed);
    const latest = new Date().getFullYear() + 1;

    if (year < EARLIEST_RECORD_YEAR || year > latest) {
      return fill(text.errors.yearRange, {
        earliest: EARLIEST_RECORD_YEAR,
        latest,
      });
    }
  }

  if (
    (key === "contractStart" || key === "contractEnd" || key === "eventDate") &&
    !isIsoDate(trimmed)
  ) {
    return text.errors.dateFormat;
  }

  if (key === "funding" && !isRupiahAmount(trimmed)) {
    return text.errors.amount;
  }

  if (fieldStructures[key].type === "url" && !isHttpsUrl(trimmed)) {
    return text.errors.url;
  }

  if (key === "quartile" && !/^Q[1-4]$/.test(trimmed)) {
    return text.errors.quartile;
  }

  if (key === "doi" && !/^10\.\d{4,9}\/\S+$/i.test(trimmed)) {
    return text.errors.doi;
  }

  if (
    key === "protectionType" &&
    !metadataCompletionProtectionChoices.some((choice) => choice === trimmed)
  ) {
    return text.errors.protection;
  }

  if (
    key === "type" &&
    !metadataCompletionTypeChoices.some((choice) => choice === trimmed)
  ) {
    return text.errors.type;
  }

  return null;
}

/**
 * Validation that needs more than one field, kept apart from `metadataCompletionValueError` so the
 * form and the fix flow use the same contract date rule.
 */
export function metadataCompletionResolutionSetErrors(
  text: MetadataCompletionText,
  resolutions: MetadataCompletionResolutions,
) {
  const errors: Partial<Record<MetadataCompletionFieldKey, string>> = {};
  const start = resolutions.contractStart;
  const end = resolutions.contractEnd;

  if (
    start?.status === "provided" &&
    end?.status === "provided" &&
    isIsoDate(start.value) &&
    isIsoDate(end.value) &&
    end.value < start.value
  ) {
    errors.contractEnd = text.errors.dateOrder;
  }

  return errors;
}

/**
 * Keeps the boundary between official metadata fields and generic candidate fields. The Review
 * drawer uses this check before applying the same validation rules as the metadata completion form.
 */
export function isMetadataCompletionFieldKey(
  value: string,
): value is MetadataCompletionFieldKey {
  return Object.hasOwn(fieldStructures, value);
}

/** The three ways a field can be answered, with their words. */
export function metadataCompletionResolutionOptions(
  text: MetadataCompletionText,
): readonly {
  description: string;
  label: string;
  status: MetadataCompletionResolutionStatus;
}[] {
  return (["provided", "not-available", "not-applicable"] as const).map(
    (status) => ({ ...text.resolutionOptions[status], status }),
  );
}

/**
 * Core identity fields always belong to the record type that uses them. Their value may not be
 * found yet but is never "not applicable", so that option is not offered and exceptions are not
 * used as a shortcut. Contextual fields may still be declared not applicable.
 */
const alwaysApplicableFields: readonly MetadataCompletionFieldKey[] = [
  "applicant",
  "contractEnd",
  "contractStart",
  "documentUrl",
  "duration",
  "evidenceUrl",
  "eventDate",
  "funder",
  "funding",
  "issn",
  "journalVolume",
  "location",
  "organization",
  "primaryParty",
  "programStudy",
  "protectionType",
  "publicationFrequency",
  "quartile",
  "registrationNumber",
  "role",
  "scheme",
  "targetGroup",
  "team",
  "title",
  "type",
  "year",
];

export function metadataCompletionResolutionChoices(
  text: MetadataCompletionText,
  key: MetadataCompletionFieldKey,
) {
  const options = metadataCompletionResolutionOptions(text);
  return alwaysApplicableFields.includes(key)
    ? options.filter((option) => option.status !== "not-applicable")
    : options;
}

/**
 * Completion status is not a synonym of availability. An approved exception still means
 * `unavailable` or `not applicable`.
 */
export function metadataCompletionFieldState(
  resolutions: MetadataCompletionResolutions | undefined,
  key: MetadataCompletionFieldKey,
  isMissing: boolean,
): MetadataCompletionFieldState {
  if (isMissing) return "unresolved";
  const resolution = resolutions?.[key];
  if (!resolution || resolution.status === "provided") return "available";
  return resolution.status;
}

/** The state of each line in the detail of an official record. */
export function withMetadataFieldState<
  Item extends { key: string; value: string },
>(
  items: readonly Item[],
  record: {
    missingFields: readonly MetadataCompletionFieldKey[];
    resolvedMetadata?: MetadataCompletionResolutions;
  },
  emptyLabel: string,
) {
  return items.map((item) => {
    const state = isMetadataCompletionFieldKey(item.key)
      ? metadataCompletionFieldState(
          record.resolvedMetadata,
          item.key,
          record.missingFields.includes(item.key),
        )
      : "available";
    return {
      ...item,
      // An empty field that no rule requires is neither available nor missing
      fieldState:
        state === "available" && item.value === emptyLabel
          ? ("not-recorded" as const)
          : state,
    };
  });
}

/**
 * Divides the empty fields of an official record. A field approved as not available or not
 * applicable no longer makes the record incomplete, but its value may still be filled in later.
 */
export function divideEmptyFields<Key extends MetadataCompletionFieldKey>(
  emptyFields: readonly Key[],
  fieldResolutions: FieldResolutions | undefined,
) {
  const resolvedMetadata: MetadataCompletionResolutions = {};
  for (const key of emptyFields) {
    const answer = fieldResolutions?.[key];
    if (answer) {
      resolvedMetadata[key] = {
        reason: answer.reason ?? "",
        status: answer.status,
        value: "",
      };
    }
  }
  const missingFields = emptyFields.filter((key) => !resolvedMetadata[key]);
  return {
    missingFields,
    optionalFields: emptyFields.filter((key) => resolvedMetadata[key]),
    quality:
      missingFields.length > 0
        ? ("incomplete" as const)
        : ("complete" as const),
    resolvedMetadata,
  };
}

/**
 * One availability status translator for tables, cards and compact details. A value with an
 * exception must not show again as "not recorded" just because its raw property is empty.
 */
export function metadataCompletionAvailabilityLabel(
  text: MetadataCompletionText,
  resolutions: MetadataCompletionResolutions | undefined,
  key: MetadataCompletionFieldKey,
  isMissing: boolean,
  availableLabel: string,
) {
  const state = metadataCompletionFieldState(resolutions, key, isMissing);
  return state === "available" ? availableLabel : text.stateLabels[state];
}

/**
 * Shows the approved completion result without losing the meaning of the exception. The fallback
 * value is still used for old records without a structured completion result.
 */
export function metadataCompletionResolvedValue(
  text: MetadataCompletionText,
  resolutions: MetadataCompletionResolutions | undefined,
  key: MetadataCompletionFieldKey,
  fallback: string,
) {
  const resolution = resolutions?.[key];
  if (!resolution) return fallback;
  if (resolution.status === "provided") return resolution.value || fallback;

  return [text.resolutionLabels[resolution.status], resolution.reason]
    .filter(Boolean)
    .join(" · ");
}

export function createEmptyMetadataCompletionResolution(): MetadataCompletionResolution {
  return { reason: "", status: "provided", value: "" };
}

export function normalizeMetadataCompletionResolution(
  key: MetadataCompletionFieldKey,
  resolution?: MetadataCompletionResolution,
): MetadataCompletionResolution {
  const status = resolution?.status ?? "provided";
  return {
    reason: status === "provided" ? "" : (resolution?.reason.trim() ?? ""),
    status,
    value:
      status === "provided"
        ? normalizeMetadataCompletionValue(key, resolution?.value ?? "")
        : "",
  };
}

export function areMetadataCompletionResolutionsEqual(
  first: MetadataCompletionResolution,
  second: MetadataCompletionResolution,
) {
  return (
    first.status === second.status &&
    first.value === second.value &&
    first.reason === second.reason
  );
}
