import { NEXUS_BRAND } from "@configs/navigation";
import {
  formatAuditTimestamp,
  normalizeWorkspaceSearch,
} from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import {
  kmIndicator,
  type NexusKmIndicatorId,
} from "@/shared/content/nexus-km-indicators";
import type {
  AuditOfficialMatch,
  AuditOfficialPerson,
  AuditReviewCategory,
  AuditReviewField,
  AuditReviewRecord,
} from "@/shared/review-session/audit-review-content";
import type { ManualSubmissionText } from "@/shared/review-session/manual-submission-text";
import type { NexusReviewActor } from "@/shared/review-session/review-session";

export type ManualSubmissionDomain =
  | "academic"
  | "activity"
  | "contract"
  | "intellectual-property"
  | "publication";

export type ManualSubmissionValues = Record<string, string> & {
  evaluationPeriod: string;
  evidenceUrl: string;
  note: string;
  recordType: string;
  title: string;
};

export type ManualRecordComparisonCandidate = {
  id: string;
  identifiers?: readonly string[];
  people?: readonly AuditOfficialPerson[];
  recordType?: string;
  subtitle?: string;
  title: string;
  year?: number;
};

export type ManualFieldChoice = {
  label: string;
  value: string;
};

export type ManualFieldDefinition = {
  choices?: readonly ManualFieldChoice[];
  hint?: string;
  key: string;
  label: string;
  min?: string;
  /** An amount in rupiah: a text, because a number field drops `1.500.000` without a message. */
  money?: boolean;
  placeholder?: string;
  required?: boolean;
  type: "date" | "number" | "select" | "text" | "textarea" | "url";
  wide?: boolean;
};

type FieldTextKey = keyof ManualSubmissionText["fields"];
type SubtypeId = keyof ManualSubmissionText["subtypes"];

type ChoiceSpec = {
  choiceKey?: "quartileUnknown" | "sintaUnknown";
  label?: string;
  value: string;
};

type FieldSpec = {
  choices?: readonly ChoiceSpec[];
  key: string;
  min?: string;
  money?: boolean;
  required?: boolean;
  textKey: FieldTextKey;
  type: ManualFieldDefinition["type"];
  wide?: boolean;
};

type KmSuggestionDefinition = {
  confidence: "high" | "medium";
  evidenceRule: string;
  indicatorId: NexusKmIndicatorId;
  reason: string;
};

type KmSuggestionSpec = {
  confidence?: KmSuggestionDefinition["confidence"];
  indicatorId: NexusKmIndicatorId;
};

type SubtypeSpec = {
  category?: AuditReviewCategory;
  fields: readonly FieldSpec[];
  id: SubtypeId;
  primaryFieldKey?: string;
  suggestion?:
    | KmSuggestionSpec
    | ((
        text: ManualSubmissionText,
        values: ManualSubmissionValues,
      ) => KmSuggestionDefinition | null);
  titleOptional?: boolean;
  titleRequired?: boolean;
};

type DomainSpec = {
  category: AuditReviewCategory;
  primaryFieldKey?: string;
  subtypes: readonly SubtypeSpec[];
};

export type ManualKmSuggestion = KmSuggestionDefinition & {
  indicator: ReturnType<typeof kmIndicator>;
};

export type ManualSubtypeDefinition = {
  category?: AuditReviewCategory;
  fields: readonly ManualFieldDefinition[];
  id: SubtypeId;
  label: string;
  primaryFieldKey?: string;
  suggestion?:
    | KmSuggestionDefinition
    | ((values: ManualSubmissionValues) => KmSuggestionDefinition | null);
  titleFieldLabel?: string;
  /** A title may be recorded but is not available on all source rows. */
  titleOptional?: boolean;
  titlePlaceholder?: string;
  titleRequired?: boolean;
  typeLabel: string;
};

export type ManualDomainDefinition = {
  buttonLabel: string;
  category: AuditReviewCategory;
  description: string;
  eyebrow: string;
  noun: string;
  primaryFieldKey?: string;
  subtypes: readonly ManualSubtypeDefinition[];
  title: string;
  titleFieldLabel: string;
  titlePlaceholder: string;
};

const EARLIEST_MANUAL_YEAR = 2000;
const REPORTED_QUARTER_VALUES = ["1", "2", "3", "4"] as const;

const textField = (
  key: string,
  textKey: FieldTextKey,
  options: Partial<FieldSpec> = {},
): FieldSpec => ({
  key,
  required: true,
  textKey,
  type: "text",
  ...options,
});

const selectField = (
  key: string,
  textKey: FieldTextKey,
  choices: readonly ChoiceSpec[],
  options: Partial<FieldSpec> = {},
): FieldSpec => ({
  choices,
  key,
  required: true,
  textKey,
  type: "select",
  ...options,
});

const publicationInvolvementFields: readonly FieldSpec[] = [
  textField("authors", "authors", { wide: true }),
  textField("bhtMembers", "bhtMembers", { required: false }),
  textField("authorRole", "authorRole", { required: false }),
  textField("externalCollaborators", "externalCollaborators", {
    required: false,
    wide: true,
  }),
];

const publicationIdentifier = textField("identifier", "identifier", {
  required: false,
});

const patentFields: readonly FieldSpec[] = [
  textField("creators", "creatorsPatent", { wide: true }),
  textField("applicationNumber", "applicationNumberPatent", {
    required: false,
  }),
  {
    key: "submissionDate",
    required: true,
    textKey: "submissionDateRequired",
    type: "date",
  },
];

const nonPatentIntellectualPropertyFields: readonly FieldSpec[] = [
  textField("creators", "creatorsNonPatent", { wide: true }),
  {
    key: "registrationYear",
    min: String(EARLIEST_MANUAL_YEAR),
    required: true,
    textKey: "registrationYear",
    type: "number",
  },
  textField("applicationNumber", "applicationNumberNonPatent", {
    required: false,
  }),
  {
    key: "submissionDate",
    required: false,
    textKey: "submissionDateOptionalIp",
    type: "date",
  },
];

const researchContractFields: readonly FieldSpec[] = [
  textField("ownerUnit", "ownerUnit", { wide: true }),
  textField("scheme", "schemeContract"),
  textField("partner", "partnerContract", { required: false }),
  {
    key: "startDate",
    required: false,
    textKey: "startDateOptional",
    type: "date",
  },
  textField("referenceNumber", "referenceNumberContract", { required: false }),
];

const commercialContractFields: readonly FieldSpec[] = [
  textField("partner", "partnerCommercial", { required: false, wide: true }),
  {
    key: "startDate",
    required: true,
    textKey: "startDateRequired",
    type: "date",
  },
  {
    key: "endDate",
    required: true,
    textKey: "endDateRequired",
    type: "date",
  },
  textField("referenceNumber", "referenceNumberContract", { required: false }),
];

const proposalFields: readonly FieldSpec[] = [
  textField("applicants", "applicants", { wide: true }),
  textField("scheme", "schemeGrant"),
  textField("partner", "partnerProposal", { required: false }),
  textField("funder", "funderGrant"),
  {
    key: "submissionDate",
    required: false,
    textKey: "submissionDateOptionalProposal",
    type: "date",
  },
  textField("referenceNumber", "referenceNumberProposal", { required: false }),
];

const nonResearchProposalFields: readonly FieldSpec[] = [
  textField("applicants", "applicantsTeam", { wide: true }),
  textField("scheme", "schemeProposal"),
  textField("funder", "funderProgram", { required: false }),
  textField("partner", "partnerProposal", { required: false }),
  {
    key: "submissionDate",
    required: false,
    textKey: "submissionDateOptionalProposal",
    type: "date",
  },
  textField("referenceNumber", "referenceNumberProposal", { required: false }),
];

const nonResearchProgramCoreFields: readonly FieldSpec[] = [
  textField("scheme", "schemeProgram"),
  textField("team", "team", { wide: true }),
  textField("targetGroup", "targetGroup"),
  {
    key: "funding",
    money: true,
    required: false,
    textKey: "funding",
    type: "text",
  },
];

const nonResearchServiceFields: readonly FieldSpec[] = [
  ...nonResearchProgramCoreFields,
  textField("referenceNumber", "referenceNumberService", { required: false }),
];

const communityServiceFields: readonly FieldSpec[] = [
  ...nonResearchProgramCoreFields,
];

const abdimasProposalFields: readonly FieldSpec[] = [
  ...nonResearchProgramCoreFields,
  {
    key: "submissionDate",
    required: false,
    textKey: "submissionDateOptionalProposal",
    type: "date",
  },
  textField("referenceNumber", "referenceNumberProposal", { required: false }),
];

const sdgProposalFields: readonly FieldSpec[] = [
  ...abdimasProposalFields,
  textField("sdgAlignment", "sdgAlignment", { required: false, wide: true }),
];

const mentoringFields: readonly FieldSpec[] = [
  textField("participantRef", "participantRefMentoring", { wide: true }),
  textField("programStudy", "programStudyExample"),
  textField("mentors", "mentorsMentoring", { wide: true }),
];

const internshipFields: readonly FieldSpec[] = [
  textField("studentNumber", "studentNumber"),
  textField("participantRef", "participantRefInternship"),
  textField("faculty", "faculty"),
  textField("programStudy", "programStudyName"),
  textField("mbkmProgram", "mbkmProgram", { required: false }),
  textField("organizer", "organizer", { required: false }),
  textField("mentorId", "mentorId", { required: false }),
  textField("mentors", "mentorsInternship"),
  textField("duration", "duration"),
  {
    key: "activityYear",
    min: String(EARLIEST_MANUAL_YEAR),
    required: true,
    textKey: "activityYear",
    type: "number",
  },
];

const competitionFields: readonly FieldSpec[] = [
  textField("lecturer", "lecturer"),
  textField("studentTeam", "studentTeam", { required: false, wide: true }),
];

const businessUnitFields: readonly FieldSpec[] = [
  textField("primaryParty", "primaryPartyManager"),
  textField("role", "role"),
  textField("organization", "organizationBusiness"),
];

const communityCoachingFields: readonly FieldSpec[] = [
  textField("primaryParty", "primaryPartyMentor"),
  textField("organization", "organizationCommunity"),
];

const conferenceManagementFields: readonly FieldSpec[] = [
  {
    key: "eventDate",
    required: true,
    textKey: "eventDateActivity",
    type: "date",
  },
  textField("location", "locationVenue"),
];

const journalAccreditationFields: readonly FieldSpec[] = [
  textField("journalVolume", "journalVolume"),
  textField("issn", "issn"),
  textField("publicationFrequency", "publicationFrequency"),
  textField("primaryParty", "primaryPartyJournal", { required: false }),
];

const invitedSpeakerFields: readonly FieldSpec[] = [
  textField("speakerName", "speakerName"),
  textField("eventName", "eventName"),
  {
    key: "eventDate",
    required: true,
    textKey: "eventDateShort",
    type: "date",
  },
  textField("location", "locationVenue"),
];

const institutionVisitFields: readonly FieldSpec[] = [
  textField("institution", "institution"),
  textField("delegationLead", "delegationLead"),
  {
    key: "eventDate",
    required: true,
    textKey: "eventDateShort",
    type: "date",
  },
  textField("location", "locationVisit"),
];

const domainSpecs: Record<ManualSubmissionDomain, DomainSpec> = {
  publication: {
    category: "publication_conference",
    primaryFieldKey: "authors",
    subtypes: [
      {
        fields: [
          ...publicationInvolvementFields,
          textField("venue", "venueJournalNational", { wide: true }),
          {
            key: "publicationDate",
            required: true,
            textKey: "publicationDate",
            type: "date",
          },
          selectField(
            "sintaRank",
            "sintaRank",
            [
              { label: "S1", value: "S1" },
              { label: "S2", value: "S2" },
              { label: "S3", value: "S3" },
              { label: "S4", value: "S4" },
              { choiceKey: "sintaUnknown", value: "unknown" },
            ],
            { required: false },
          ),
          publicationIdentifier,
        ],
        id: "national-journal",
        primaryFieldKey: "venue",
        suggestion: { indicatorId: "KM-12" },
        titleOptional: true,
      },
      {
        fields: [
          ...publicationInvolvementFields,
          textField("venue", "venueJournalInternational", { wide: true }),
          selectField("quartile", "quartile", [
            { label: "Q1", value: "Q1" },
            { label: "Q2", value: "Q2" },
            { label: "Q3", value: "Q3" },
            { label: "Q4", value: "Q4" },
            { choiceKey: "quartileUnknown", value: "unknown" },
          ]),
          {
            key: "publicationYear",
            min: String(EARLIEST_MANUAL_YEAR),
            required: true,
            textKey: "publicationYear",
            type: "number",
          },
          publicationIdentifier,
        ],
        id: "international-journal",
        suggestion: (text, values) => {
          const byQuartile =
            text.subtypes["international-journal"].suggestionsByQuartile;
          if (values.quartile === "Q1" || values.quartile === "Q2") {
            return {
              confidence: "high",
              evidenceRule: byQuartile.q1_q2.evidenceRule,
              indicatorId: "KM-14",
              reason: fill(byQuartile.q1_q2.reason, {
                quartile: values.quartile,
              }),
            };
          }
          if (values.quartile === "Q3" || values.quartile === "Q4") {
            return {
              confidence: "high",
              evidenceRule: byQuartile.q3_q4.evidenceRule,
              indicatorId: "KM-13",
              reason: fill(byQuartile.q3_q4.reason, {
                quartile: values.quartile,
              }),
            };
          }
          return null;
        },
      },
      {
        fields: [
          ...publicationInvolvementFields,
          textField("venue", "venueConference", { wide: true }),
          publicationIdentifier,
        ],
        id: "international-conference",
        suggestion: { indicatorId: "KM-11" },
      },
      {
        category: "academic_hr",
        fields: [
          ...publicationInvolvementFields,
          textField("publisher", "publisher", { required: false }),
          {
            key: "publicationYear",
            min: String(EARLIEST_MANUAL_YEAR),
            required: true,
            textKey: "publicationYear",
            type: "number",
          },
          publicationIdentifier,
        ],
        id: "book",
        suggestion: { indicatorId: "KM-33" },
      },
      {
        fields: [
          ...publicationInvolvementFields,
          textField("venue", "venueOther", { required: false, wide: true }),
          {
            key: "publicationYear",
            min: String(EARLIEST_MANUAL_YEAR),
            required: false,
            textKey: "publicationYearOptional",
            type: "number",
          },
          publicationIdentifier,
        ],
        id: "other-publication",
      },
    ],
  },
  "intellectual-property": {
    category: "innovation_ip",
    primaryFieldKey: "creators",
    subtypes: [
      {
        fields: patentFields,
        id: "patent",
        suggestion: { indicatorId: "KM-16" },
      },
      {
        fields: nonPatentIntellectualPropertyFields,
        id: "copyright",
        suggestion: { indicatorId: "KM-15" },
      },
      {
        fields: nonPatentIntellectualPropertyFields,
        id: "industrial-design",
        suggestion: { indicatorId: "KM-15" },
      },
      {
        fields: nonPatentIntellectualPropertyFields,
        id: "trademark",
        suggestion: { indicatorId: "KM-15" },
      },
      {
        fields: nonPatentIntellectualPropertyFields,
        id: "other-ip",
      },
    ],
  },
  contract: {
    category: "research_business",
    primaryFieldKey: "primaryParty",
    subtypes: [
      {
        fields: researchContractFields,
        id: "national-research-contract",
        primaryFieldKey: "ownerUnit",
        suggestion: { indicatorId: "KM-17" },
      },
      {
        fields: researchContractFields,
        id: "international-research-contract",
        primaryFieldKey: "ownerUnit",
        suggestion: { indicatorId: "KM-18" },
      },
      {
        fields: commercialContractFields,
        id: "commercial-contract",
        primaryFieldKey: "partner",
        suggestion: { indicatorId: "KM-19" },
      },
      {
        fields: proposalFields,
        id: "national-research-proposal",
        primaryFieldKey: "applicants",
        suggestion: { indicatorId: "KM-37" },
      },
      {
        fields: proposalFields,
        id: "international-research-proposal",
        primaryFieldKey: "applicants",
        suggestion: { indicatorId: "KM-38" },
      },
      {
        fields: nonResearchProposalFields,
        id: "non-research-proposal",
        primaryFieldKey: "applicants",
        suggestion: { indicatorId: "KM-39" },
      },
    ],
  },
  academic: {
    category: "academic_hr",
    primaryFieldKey: "participantRef",
    subtypes: [
      {
        fields: mentoringFields,
        id: "doctoral-mentoring",
        suggestion: { indicatorId: "KM-28" },
      },
      {
        fields: mentoringFields,
        id: "master-mentoring",
        suggestion: { indicatorId: "KM-29" },
      },
      {
        fields: internshipFields,
        id: "student-internship",
        suggestion: { indicatorId: "KM-30" },
      },
      {
        fields: mentoringFields,
        id: "final-project",
        suggestion: { indicatorId: "KM-31" },
      },
      {
        fields: competitionFields,
        id: "student-competition",
        primaryFieldKey: "lecturer",
        suggestion: { indicatorId: "KM-32" },
      },
    ],
  },
  activity: {
    category: "community_service",
    primaryFieldKey: "primaryParty",
    subtypes: [
      {
        category: "activity_governance",
        fields: invitedSpeakerFields,
        id: "invited-speaker",
        primaryFieldKey: "speakerName",
        suggestion: { indicatorId: "KM-9" },
        titleRequired: false,
      },
      {
        category: "activity_governance",
        fields: institutionVisitFields,
        id: "international-institution-visit",
        primaryFieldKey: "institution",
        suggestion: { indicatorId: "KM-10" },
        titleRequired: false,
      },
      {
        category: "activity_governance",
        fields: businessUnitFields,
        id: "business-unit",
        suggestion: { indicatorId: "KM-20" },
        titleRequired: false,
      },
      {
        fields: communityCoachingFields,
        id: "community-coaching",
        suggestion: { indicatorId: "KM-21" },
        titleRequired: false,
      },
      {
        category: "activity_governance",
        fields: conferenceManagementFields,
        id: "international-conference-management",
        primaryFieldKey: "title",
        suggestion: { indicatorId: "KM-22" },
      },
      {
        fields: nonResearchServiceFields,
        id: "non-research-service",
        primaryFieldKey: "team",
        suggestion: { indicatorId: "KM-23" },
      },
      {
        fields: communityServiceFields,
        id: "community-service",
        primaryFieldKey: "team",
        suggestion: { indicatorId: "KM-24" },
      },
      {
        fields: abdimasProposalFields,
        id: "drtpm-proposal",
        primaryFieldKey: "team",
        suggestion: { indicatorId: "KM-25" },
      },
      {
        fields: sdgProposalFields,
        id: "sdg-proposal",
        primaryFieldKey: "team",
        suggestion: { indicatorId: "KM-26" },
      },
      {
        category: "activity_governance",
        fields: journalAccreditationFields,
        id: "journal-accreditation",
        primaryFieldKey: "primaryParty",
        suggestion: { indicatorId: "KM-27" },
      },
    ],
  },
};

function fieldFromSpec(
  text: ManualSubmissionText,
  spec: FieldSpec,
): ManualFieldDefinition {
  const copy = text.fields[spec.textKey] as {
    hint?: string;
    label: string;
    placeholder?: string;
  };
  return {
    choices: spec.choices?.map((choice) => ({
      label: choice.choiceKey
        ? text.choices[choice.choiceKey]
        : (choice.label ?? choice.value),
      value: choice.value,
    })),
    hint: copy.hint,
    key: spec.key,
    label: copy.label,
    min: spec.min,
    money: spec.money,
    placeholder: copy.placeholder,
    required: spec.required,
    type: spec.type,
    wide: spec.wide,
  };
}

function subtypeFromSpec(
  text: ManualSubmissionText,
  spec: SubtypeSpec,
): ManualSubtypeDefinition {
  const copy = text.subtypes[spec.id] as {
    label: string;
    suggestion?: { evidenceRule: string; reason: string };
    titleFieldLabel?: string;
    titlePlaceholder?: string;
    typeLabel: string;
  };
  let resolvedSuggestion: ManualSubtypeDefinition["suggestion"];
  if (typeof spec.suggestion === "function") {
    const fn = spec.suggestion;
    resolvedSuggestion = (values) => fn(text, values);
  } else if (spec.suggestion && copy.suggestion) {
    resolvedSuggestion = {
      confidence: spec.suggestion.confidence ?? "high",
      evidenceRule: copy.suggestion.evidenceRule,
      indicatorId: spec.suggestion.indicatorId,
      reason: copy.suggestion.reason,
    };
  }

  return {
    category: spec.category,
    fields: spec.fields.map((field) => fieldFromSpec(text, field)),
    id: spec.id,
    label: copy.label,
    primaryFieldKey: spec.primaryFieldKey,
    suggestion: resolvedSuggestion,
    titleFieldLabel: copy.titleFieldLabel,
    titleOptional: spec.titleOptional,
    titlePlaceholder: copy.titlePlaceholder,
    titleRequired: spec.titleRequired,
    typeLabel: copy.typeLabel,
  };
}

function domainDefinition(
  text: ManualSubmissionText,
  domain: ManualSubmissionDomain,
): ManualDomainDefinition {
  const spec = domainSpecs[domain];
  const copy = text.domains[domain];
  return {
    buttonLabel: copy.buttonLabel,
    category: spec.category,
    description: copy.description,
    eyebrow: copy.eyebrow,
    noun: copy.noun,
    primaryFieldKey: spec.primaryFieldKey,
    subtypes: spec.subtypes.map((sub) => subtypeFromSpec(text, sub)),
    title: copy.title,
    titleFieldLabel: copy.titleFieldLabel,
    titlePlaceholder: copy.titlePlaceholder,
  };
}

export function manualSubmissionDefinitions(
  text: ManualSubmissionText,
): Record<ManualSubmissionDomain, ManualDomainDefinition> {
  return {
    publication: domainDefinition(text, "publication"),
    "intellectual-property": domainDefinition(text, "intellectual-property"),
    contract: domainDefinition(text, "contract"),
    academic: domainDefinition(text, "academic"),
    activity: domainDefinition(text, "activity"),
  };
}

export function createEmptyManualSubmissionValues(): ManualSubmissionValues {
  return {
    evaluationPeriod: "",
    evidenceUrl: "",
    note: "",
    recordType: "",
    reportedQuarter: "",
    title: "",
  };
}

/**
 * Quarter of the achievement per submitter. Optional; Monitoring uses it only when the record has
 * no business date, and a filled date always wins. KM worksheets without a date column (for example
 * research contracts, proposals and supervision) need it to map achievement to Q1-Q4.
 */
export function manualReportedQuarterField(
  text: ManualSubmissionText,
): ManualFieldDefinition {
  return {
    choices: REPORTED_QUARTER_VALUES.map((value) => ({
      label: text.choices.reportedQuarter[value],
      value,
    })),
    hint: text.fields.reportedQuarter.hint,
    key: "reportedQuarter",
    label: text.fields.reportedQuarter.label,
    required: false,
    type: "select",
  };
}

export function manualSubtype(
  text: ManualSubmissionText,
  domain: ManualSubmissionDomain,
  recordType: string,
) {
  const spec = domainSpecs[domain].subtypes.find(
    (item) => item.id === recordType,
  );
  return spec ? subtypeFromSpec(text, spec) : undefined;
}

export function manualSubtypeFields(
  text: ManualSubmissionText,
  domain: ManualSubmissionDomain,
  recordType: string,
) {
  return manualSubtype(text, domain, recordType)?.fields ?? [];
}

export function manualKmSuggestion(
  text: ManualSubmissionText,
  domain: ManualSubmissionDomain,
  values: ManualSubmissionValues,
): ManualKmSuggestion | null {
  const subtype = manualSubtype(text, domain, values.recordType);
  if (!subtype?.suggestion) return null;
  const resolved =
    typeof subtype.suggestion === "function"
      ? subtype.suggestion(values)
      : subtype.suggestion;
  if (!resolved) return null;
  return { ...resolved, indicator: kmIndicator(resolved.indicatorId) };
}

/** The amounts the server reads: `1500000`, `1.500.000`, with or without `Rp`. */
function isRupiahAmount(value: string) {
  return /^(?:rp\.?)?(?:\d+|\d{1,3}(?:\.\d{3})+)$/i.test(
    value.replace(/\s/g, ""),
  );
}

function normalizeUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function validateManualSubmissionFields(
  text: ManualSubmissionText,
  domain: ManualSubmissionDomain,
  values: ManualSubmissionValues,
  scope: "details" | "identity" | "all",
) {
  const errors: Record<string, string> = {};
  const definition = manualSubmissionDefinitions(text)[domain];
  const subtype = manualSubtype(text, domain, values.recordType);

  if (scope !== "details") {
    if (!values.recordType.trim()) {
      errors.recordType = fill(text.validation.chooseRecordType, {
        noun: definition.noun,
      });
    }
    if (subtype) {
      if (
        subtype.titleRequired !== false &&
        !subtype.titleOptional &&
        !values.title.trim()
      ) {
        errors.title = fill(text.validation.fieldRequired, {
          label: subtype.titleFieldLabel ?? definition.titleFieldLabel,
        });
      }
      const evaluationPeriod = Number(values.evaluationPeriod);
      const latestYear = new Date().getFullYear() + 1;
      if (!values.evaluationPeriod.trim()) {
        errors.evaluationPeriod = text.validation.evaluationPeriodRequired;
      } else if (
        !Number.isInteger(evaluationPeriod) ||
        evaluationPeriod < EARLIEST_MANUAL_YEAR ||
        evaluationPeriod > latestYear
      ) {
        errors.evaluationPeriod = fill(text.validation.evaluationPeriodRange, {
          earliest: EARLIEST_MANUAL_YEAR,
          latest: latestYear,
        });
      }
    }
  }

  if (scope !== "identity" && subtype) {
    for (const field of subtype.fields) {
      const value = values[field.key]?.trim() ?? "";
      if (field.required && !value) {
        errors[field.key] = fill(text.validation.fieldRequired, {
          label: field.label,
        });
      }
      if (value && field.money && !isRupiahAmount(value)) {
        errors[field.key] = fill(text.validation.mustBeAmount, {
          label: field.label,
        });
      }
      if (value && field.type === "number") {
        const numericValue = Number(value);
        if (!Number.isFinite(numericValue)) {
          errors[field.key] = fill(text.validation.mustBeNumber, {
            label: field.label,
          });
        } else if (
          field.min !== undefined &&
          numericValue < Number(field.min)
        ) {
          errors[field.key] = fill(text.validation.minValue, {
            label: field.label,
            min: field.min,
          });
        }
      }
    }

    if (!values.evidenceUrl.trim()) {
      errors.evidenceUrl = text.validation.evidenceRequired;
    } else if (!normalizeUrl(values.evidenceUrl)) {
      errors.evidenceUrl = text.validation.evidenceHttps;
    }

    if (
      values.startDate &&
      values.endDate &&
      values.endDate < values.startDate
    ) {
      errors.endDate = text.validation.endBeforeStart;
    }

    const selectedYear = Number(values.evaluationPeriod);
    const samePeriodFields = [
      "activityYear",
      "eventDate",
      "publicationDate",
      "publicationYear",
      "registrationYear",
      "submissionDate",
    ];
    for (const key of samePeriodFields) {
      const dateValue = values[key];
      // A returned case may have no period; the year 0 is not a period to compare with.
      if (!dateValue || !values.evaluationPeriod?.trim()) continue;
      if (!Number.isInteger(selectedYear)) continue;
      const entityYear = Number(dateValue.slice(0, 4));
      if (entityYear !== selectedYear) {
        const label = subtype?.fields.find((field) => field.key === key)?.label;
        errors[key] = fill(text.validation.samePeriod, {
          label: label ?? text.validation.dateFallbackLabel,
          year: selectedYear,
        });
      }
    }

    if (
      values.startDate &&
      !values.endDate &&
      Number.isInteger(selectedYear) &&
      Number(values.startDate.slice(0, 4)) !== selectedYear
    ) {
      errors.startDate = fill(text.validation.contractStartSamePeriod, {
        year: selectedYear,
      });
    }

    if (values.startDate && values.endDate && Number.isInteger(selectedYear)) {
      const startYear = Number(values.startDate.slice(0, 4));
      const endYear = Number(values.endDate.slice(0, 4));
      if (selectedYear < startYear || selectedYear > endYear) {
        errors.evaluationPeriod = text.validation.evaluationPeriodOverlap;
      }
    }
  }

  return errors;
}

export function manualEntityYear(values: ManualSubmissionValues) {
  const year =
    values.publicationYear ||
    values.registrationYear ||
    values.activityYear ||
    values.publicationDate?.slice(0, 4) ||
    values.submissionDate?.slice(0, 4) ||
    values.eventDate?.slice(0, 4);
  const numeric = Number(year);
  return Number.isInteger(numeric) ? numeric : undefined;
}

function comparisonStatusLabel(text: ManualSubmissionText, score: number) {
  return score === 100 ? text.matches.same : text.matches.similar;
}

function titleSimilarity(left: string, right: string) {
  const normalizedLeft = normalizeWorkspaceSearch(left);
  const normalizedRight = normalizeWorkspaceSearch(right);
  if (!normalizedLeft || !normalizedRight) return 0;
  if (normalizedLeft === normalizedRight) return 100;

  const leftTokens = new Set(normalizedLeft.split(" ").filter(Boolean));
  const rightTokens = new Set(normalizedRight.split(" ").filter(Boolean));
  const intersection = [...leftTokens].filter((token) =>
    rightTokens.has(token),
  );
  const union = new Set([...leftTokens, ...rightTokens]);
  return Math.round((intersection.length / Math.max(union.size, 1)) * 100);
}

export function createManualOfficialMatches(
  text: ManualSubmissionText,
  values: ManualSubmissionValues,
  candidates: readonly ManualRecordComparisonCandidate[],
): AuditOfficialMatch[] {
  const candidateIdentifiers = manualSubmissionIdentifiers(values);
  const normalizedIdentifiers = new Set(
    candidateIdentifiers.map(normalizeIdentifier).filter(Boolean),
  );

  return candidates
    .map((candidate) => {
      const compatibleRecordType =
        !candidate.recordType ||
        !values.recordType ||
        candidate.recordType === values.recordType;
      const sameIdentifier = (candidate.identifiers ?? []).some((identifier) =>
        normalizedIdentifiers.has(normalizeIdentifier(identifier)),
      );
      const titleScore = titleSimilarity(values.title, candidate.title);
      const entityYear = manualEntityYear(values);
      const sameYear =
        !candidate.year || !entityYear || candidate.year === entityYear;
      return {
        candidate,
        sameIdentifier,
        score: sameIdentifier
          ? 100
          : sameYear
            ? titleScore
            : Math.max(titleScore - 12, 0),
        titleScore,
        compatibleRecordType,
      };
    })
    .filter(
      ({ compatibleRecordType, sameIdentifier, score }) =>
        sameIdentifier || (compatibleRecordType && score >= 55),
    )
    .sort((left, right) => right.score - left.score)
    .slice(0, 3)
    .map(({ candidate, sameIdentifier, score, titleScore }) => ({
      comparisons: [
        ...(candidateIdentifiers.length > 0 && candidate.identifiers?.length
          ? [
              {
                candidateValue: candidateIdentifiers.join("; "),
                fieldId: "identifier",
                label: text.matches.officialIdentifier,
                officialValue: candidate.identifiers.join("; "),
                status: sameIdentifier
                  ? ("same" as const)
                  : ("different" as const),
                statusLabel: sameIdentifier
                  ? text.matches.same
                  : text.matches.different,
              },
            ]
          : []),
        ...(values.title.trim()
          ? [
              {
                candidateValue: values.title,
                fieldId: "title",
                label: text.matches.title,
                officialValue: candidate.title,
                status:
                  titleScore === 100 ? ("same" as const) : ("similar" as const),
                statusLabel: comparisonStatusLabel(text, titleScore),
              },
            ]
          : []),
        ...(candidate.year && manualEntityYear(values)
          ? [
              {
                candidateValue: String(manualEntityYear(values)),
                fieldId: "year",
                label: text.matches.year,
                officialValue: String(candidate.year),
                status:
                  candidate.year === manualEntityYear(values)
                    ? ("same" as const)
                    : ("different" as const),
                statusLabel:
                  candidate.year === manualEntityYear(values)
                    ? text.matches.same
                    : text.matches.different,
              },
            ]
          : []),
      ],
      id: candidate.id,
      people: candidate.people ? [...candidate.people] : undefined,
      score,
      title: candidate.subtitle
        ? `${candidate.title} · ${candidate.subtitle}`
        : candidate.title,
      verdict: sameIdentifier
        ? "same_identifier"
        : titleScore === 100
          ? "strong"
          : "possible",
      verdictLabel: sameIdentifier
        ? text.matches.verdictSameIdentifier
        : titleScore === 100
          ? text.matches.verdictSameTitle
          : text.matches.verdictSimilarTitle,
    }));
}

export function manualSubmissionIdentifiers(values: ManualSubmissionValues) {
  return [
    "applicationNumber",
    "doi",
    "identifier",
    "issn",
    "licenseNumber",
    "referenceNumber",
    "registrationNumber",
  ]
    .map((key) => values[key]?.trim())
    .filter((value): value is string => Boolean(value));
}

function normalizeIdentifier(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "")
    .replace(/^doi:\s*/, "")
    .replace(/[^a-z0-9]/g, "");
}

function actorLabel(actor: NexusReviewActor) {
  return `${actor.name} · ${actor.roleLabel}`;
}

export function manualSubmissionPresentation(
  text: ManualSubmissionText,
  domain: ManualSubmissionDomain,
  values: ManualSubmissionValues,
  fallbackPerson: string,
) {
  const definition = manualSubmissionDefinitions(text)[domain];
  const subtype = manualSubtype(text, domain, values.recordType);
  if (!subtype) throw new Error(text.matches.unknownManualSubtype);
  const category = subtype.category ?? definition.category;
  const primaryFieldKey = subtype.primaryFieldKey ?? definition.primaryFieldKey;
  const primaryValue = primaryFieldKey ? values[primaryFieldKey]?.trim() : "";
  const title =
    values.title.trim() ||
    values.eventName?.trim() ||
    values.organization?.trim() ||
    values.institution?.trim() ||
    `${subtype.label} · ${primaryValue || values.evaluationPeriod}`;

  return {
    category,
    categoryLabel: text.categories[category],
    primaryPerson: primaryValue || fallbackPerson,
    subtype,
    subtitle: fill(text.presentation.subtitle, {
      period: values.evaluationPeriod,
      subtypeLabel: subtype.label,
    }),
    title,
    typeLabel: subtype.typeLabel,
  };
}

function reviewFields(
  text: ManualSubmissionText,
  definition: ManualDomainDefinition,
  subtype: ManualSubtypeDefinition,
  values: ManualSubmissionValues,
): AuditReviewField[] {
  const fields: AuditReviewField[] = [];
  if (values.title.trim()) {
    fields.push({
      id: "title",
      input: {
        required: subtype.titleRequired !== false && !subtype.titleOptional,
        type: "text",
      },
      label: subtype.titleFieldLabel ?? definition.titleFieldLabel,
      rawValue: values.title.trim(),
      value: values.title.trim(),
    });
  }
  fields.push(
    {
      id: "record_type",
      input: {
        choices: definition.subtypes.map((item) => ({
          label: item.label,
          value: item.id,
        })),
        required: true,
        type: "select",
      },
      label: text.presentation.recordTypeLabel,
      rawValue: subtype.id,
      value: subtype.label,
    },
    {
      id: "evaluationPeriod",
      input: {
        min: String(EARLIEST_MANUAL_YEAR),
        required: true,
        type: "number",
      },
      label: text.presentation.evaluationPeriodLabel,
      rawValue: values.evaluationPeriod,
      value: values.evaluationPeriod,
    },
  );
  const quarterField = manualReportedQuarterField(text);
  if (values.reportedQuarter) {
    fields.push({
      id: "reportedQuarter",
      input: {
        choices: quarterField.choices ? [...quarterField.choices] : undefined,
        required: false,
        type: "select",
      },
      label: quarterField.label,
      rawValue: values.reportedQuarter,
      value:
        quarterField.choices?.find(
          (choice) => choice.value === values.reportedQuarter,
        )?.label ?? values.reportedQuarter,
    });
  }

  for (const field of subtype.fields) {
    const value = values[field.key]?.trim();
    if (!value) continue;
    const choiceLabel = field.choices?.find(
      (choice) => choice.value === value,
    )?.label;
    fields.push({
      id: field.key,
      input: {
        choices: field.choices ? [...field.choices] : undefined,
        min: field.min,
        required: field.required,
        type: field.type,
      },
      label: field.label,
      rawValue: value,
      value: choiceLabel ?? value,
    });
  }

  fields.push({
    id: "evidenceUrl",
    input: { required: true, type: "url" },
    label: text.presentation.evidenceUrlLabel,
    rawValue: values.evidenceUrl.trim(),
    value: values.evidenceUrl.trim(),
  });

  if (values.note.trim()) {
    fields.push({
      id: "submitter_note",
      input: { required: false, type: "textarea" },
      label: text.presentation.noteLabel,
      rawValue: values.note.trim(),
      value: values.note.trim(),
    });
  }

  return fields;
}

export function createManualSubmissionReviewRecord({
  actor,
  comparisonCandidates,
  domain,
  id,
  locale = "id",
  text,
  values,
}: {
  actor: NexusReviewActor;
  comparisonCandidates: readonly ManualRecordComparisonCandidate[];
  domain: ManualSubmissionDomain;
  id: string;
  locale?: Locale;
  text: ManualSubmissionText;
  values: ManualSubmissionValues;
}): AuditReviewRecord {
  const now = new Date();
  const km = manualKmSuggestion(text, domain, values);
  const submitter = actorLabel(actor);
  const presentation = manualSubmissionPresentation(
    text,
    domain,
    values,
    actor.name,
  );
  const { subtype } = presentation;
  const definition = manualSubmissionDefinitions(text)[domain];
  const evidenceUrl = normalizeUrl(values.evidenceUrl);
  if (!evidenceUrl) throw new Error(text.matches.invalidEvidenceUrl);
  const fields = reviewFields(text, definition, subtype, values);
  const matches = createManualOfficialMatches(
    text,
    values,
    comparisonCandidates,
  );

  return {
    candidateKind: "new_record",
    category: presentation.category,
    categoryLabel: presentation.categoryLabel,
    correctionAssigneeActorId: actor.id,
    correctionAssigneeLabel: submitter,
    discoveredAt: now.toISOString(),
    discoveredAtLabel: formatAuditTimestamp(now, locale),
    evidence: [
      {
        href: evidenceUrl.toString(),
        id: `${id}-evidence-main`,
        label: text.presentation.evidenceLabel,
        reference: evidenceUrl.toString(),
        sourceLabel: text.presentation.evidenceSourceLabel,
      },
    ],
    evaluationPeriodLabel: values.evaluationPeriod,
    fields,
    history: [
      {
        actor: submitter,
        actorId: actor.id,
        id: `${id}-submitted`,
        kind: "submitted",
        label: text.presentation.historySubmitted,
        occurredAt: now.toISOString(),
        version: 1,
      },
    ],
    id,
    kpiLinks: km
      ? [
          {
            evidenceRule: km.evidenceRule,
            indicator: km.indicator,
          },
        ]
      : [],
    kpiLinksSuggested: Boolean(km),
    matches,
    manualSubmission: {
      comparisonCandidates: comparisonCandidates.map((candidate) => ({
        ...candidate,
        identifiers: candidate.identifiers
          ? [...candidate.identifiers]
          : undefined,
        people: candidate.people
          ? candidate.people.map((person) => ({ ...person }))
          : undefined,
      })),
      domain,
      recordType: subtype.id,
      values: Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key, value.trim()]),
      ),
    },
    matchingStatus: "current",
    matchingVersion: 1,
    owner: NEXUS_BRAND.organization,
    primaryPerson: presentation.primaryPerson,
    provenance: {
      parser: "manual-submission-form",
      retrievedAt: now.toISOString(),
      sourceKey: `manual:${domain}:${id}`,
    },
    signal: km
      ? {
          primary: fill(text.presentation.signalSuggested, {
            id: km.indicator.id,
          }),
          secondary: text.presentation.signalSuggestedSecondary,
          tone: "waiting",
        }
      : {
          primary: text.presentation.signalEmpty,
          secondary: text.presentation.signalEmptySecondary,
          tone: "neutral",
        },
    source: "manual",
    sourceLabel: text.presentation.sourceLabel,
    status: "waiting",
    statusLabel: text.presentation.statusWaiting,
    submittedBy: submitter,
    submittedByActorId: actor.id,
    subtitle: presentation.subtitle,
    title: presentation.title,
    typeLabel: presentation.typeLabel,
    version: 1,
  };
}
