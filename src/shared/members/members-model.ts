import {
  formatAuditTimestamp,
  normalizeWorkspaceSearch,
} from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import {
  DEFAULT_MEMBER_AVATAR_POSITION,
  type NexusMemberAvatarPosition,
} from "@/shared/members/member-avatar";
import { parseGoogleScholarUserId } from "@/shared/members/member-identity";
import type {
  NexusMemberRecord,
  NexusMemberStatus,
} from "@/shared/members/members-content";
import type { MembersText } from "@/shared/members/members-text";

export type MemberProfileDraft = {
  divisionPublicId: string;
  alternateEmail: string;
  avatarOriginalSrc?: NexusMemberRecord["avatarOriginalSrc"];
  avatarPosition: NexusMemberAvatarPosition;
  avatarSrc?: NexusMemberRecord["avatarSrc"];
  biography: string;
  coeAssignment: string;
  googleScholar: string;
  institutionalEmail: string;
  joinedAt: string;
  membershipStatus: NexusMemberStatus;
  name: string;
  office: string;
  orcid: string;
  phone: string;
  preferredName: string;
  primaryExpertise: string;
  primaryUnit: string;
  publicProfile: boolean;
  researcherId: string;
  scopusAuthorId: string;
  secondaryExpertise: string;
  sintaId: string;
};

export type MemberProfileField = keyof MemberProfileDraft;
export type MemberProfileErrors = Partial<Record<MemberProfileField, string>>;

export type ProfileEditorState = {
  initialValue: MemberProfileDraft;
  mode: "create" | "edit";
  value: MemberProfileDraft;
};

export const DEFAULT_MEMBER_UNIT = "CoE Biomedical & Healthcare Technology";

export const statusDefinitions = [
  { id: "all" },
  { id: "active" },
  { id: "on_leave" },
  { id: "inactive" },
] as const;

export function createEditDraft(member: NexusMemberRecord): MemberProfileDraft {
  return {
    divisionPublicId: member.division?.publicId ?? "",
    alternateEmail: member.contact.alternateEmail ?? "",
    avatarPosition: {
      ...(member.avatarPosition ?? DEFAULT_MEMBER_AVATAR_POSITION),
    },
    avatarOriginalSrc: member.avatarOriginalSrc,
    avatarSrc: member.avatarSrc,
    biography: member.biography,
    coeAssignment: member.coeAssignment,
    googleScholar: member.academic.googleScholar ?? "",
    institutionalEmail: member.contact.institutionalEmail ?? "",
    joinedAt: member.membership.joinedAt ?? "",
    membershipStatus: member.membership.status,
    name: member.name,
    office: member.affiliation.office ?? "",
    orcid: member.academic.orcid ?? "",
    phone: member.contact.phone ?? "",
    // Without a nickname the record carries the name here. Saved back, it would become the nickname.
    preferredName:
      member.identity.preferredName === member.name
        ? ""
        : member.identity.preferredName,
    primaryExpertise: member.expertise.primary ?? "",
    primaryUnit: member.affiliation.primaryUnit,
    publicProfile: member.membership.publicProfile,
    researcherId: member.academic.researcherId ?? "",
    scopusAuthorId: member.academic.scopusAuthorId ?? "",
    secondaryExpertise: member.expertise.secondary.join(", "),
    sintaId: member.academic.sintaId ?? "",
  };
}

export function createNewMemberDraft(): MemberProfileDraft {
  return {
    divisionPublicId: "",
    alternateEmail: "",
    avatarOriginalSrc: undefined,
    avatarPosition: { ...DEFAULT_MEMBER_AVATAR_POSITION },
    avatarSrc: undefined,
    biography: "",
    coeAssignment: "",
    googleScholar: "",
    institutionalEmail: "",
    joinedAt: "",
    membershipStatus: "active",
    name: "",
    office: "",
    orcid: "",
    phone: "",
    preferredName: "",
    primaryExpertise: "",
    primaryUnit: DEFAULT_MEMBER_UNIT,
    publicProfile: false,
    researcherId: "",
    scopusAuthorId: "",
    secondaryExpertise: "",
    sintaId: "",
  };
}

export function profileDraftIsDirty(editor: ProfileEditorState) {
  return JSON.stringify(editor.value) !== JSON.stringify(editor.initialValue);
}

function normalizedIdentifier(field: MemberProfileField, value: string) {
  if (field === "orcid") return normalizeOrcid(value).replace(/-/g, "");
  if (field === "googleScholar") {
    try {
      return (
        new URL(value).searchParams.get("user")?.toLocaleLowerCase("id-ID") ??
        ""
      );
    } catch {
      return normalizeWorkspaceSearch(value).replace(/\s+/g, "");
    }
  }
  if (field === "scopusAuthorId") return value.replace(/\D/g, "");
  return normalizeWorkspaceSearch(value).replace(/[\s-]+/g, "");
}

/** One email address format rule for all workspace forms. */
export function nexusValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function normalizeOrcid(value: string) {
  const compact = value
    .trim()
    .replace(/^https?:\/\/(?:www\.)?orcid\.org\//i, "")
    .replace(/[^0-9x]/gi, "")
    .toUpperCase();

  return compact.length === 16
    ? (compact.match(/.{1,4}/g)?.join("-") ?? compact)
    : value.trim();
}

function validOrcid(value: string) {
  const compact = normalizeOrcid(value).replace(/-/g, "");
  if (!/^\d{15}[\dX]$/.test(compact)) return false;

  let total = 0;
  for (const digit of compact.slice(0, 15)) {
    total = (total + Number(digit)) * 2;
  }
  const remainder = total % 11;
  const result = (12 - remainder) % 11;
  const checkDigit = result === 10 ? "X" : String(result);
  return compact.at(-1) === checkDigit;
}

function validGoogleScholar(value: string) {
  return Boolean(
    parseGoogleScholarUserId(value, { requireCitationsPath: true }),
  );
}

function duplicateOwner(
  records: readonly NexusMemberRecord[],
  currentMemberId: string | undefined,
  field: MemberProfileField,
  selector: (member: NexusMemberRecord) => string | undefined,
  value: string,
) {
  const needle = normalizedIdentifier(field, value);
  return records.find(
    (member) =>
      member.id !== currentMemberId &&
      normalizedIdentifier(field, selector(member) ?? "") === needle,
  );
}

export function validateMemberProfile(
  text: MembersText,
  draft: MemberProfileDraft,
  records: readonly NexusMemberRecord[],
  currentMemberId?: string,
) {
  const errors: MemberProfileErrors = {};

  if (!draft.name.trim()) errors.name = text.namaLengkapWajibDiisi;
  if (!draft.coeAssignment.trim()) {
    errors.coeAssignment = text.penugasanCoeWajibDiisi;
  }
  if (!draft.primaryUnit.trim()) errors.primaryUnit = text.unitUtamaWajibDiisi;

  if (
    draft.institutionalEmail.trim() &&
    !nexusValidEmail(draft.institutionalEmail)
  ) {
    errors.institutionalEmail = text.gunakanAlamatEmailYangValid;
  }
  if (draft.alternateEmail.trim() && !nexusValidEmail(draft.alternateEmail)) {
    errors.alternateEmail = text.gunakanAlamatEmailYangValid;
  }

  if (draft.sintaId.trim() && !/^\d{4,}$/.test(draft.sintaId.trim())) {
    errors.sintaId = text.gunakanIdNumerikDariProfil;
  }
  if (draft.orcid.trim() && !validOrcid(draft.orcid)) {
    errors.orcid = text.orcidIdTidakValidPeriksa;
  }
  if (draft.googleScholar.trim() && !validGoogleScholar(draft.googleScholar)) {
    errors.googleScholar = text.gunakanUrlProfilScholar;
  }
  if (
    draft.scopusAuthorId.trim() &&
    !/^\d{6,15}$/.test(draft.scopusAuthorId.trim())
  ) {
    errors.scopusAuthorId = text.scopusAuthorIdHarusBerupa;
  }
  if (
    draft.researcherId.trim() &&
    !/^[A-Z]{1,3}-\d{4}-\d{4}$/i.test(draft.researcherId.trim())
  ) {
    errors.researcherId = text.gunakanFormatResearcherid;
  }

  const identifiers = [
    [
      "sintaId",
      "SINTA ID",
      (member: NexusMemberRecord) => member.academic.sintaId,
    ],
    ["orcid", "ORCID iD", (member: NexusMemberRecord) => member.academic.orcid],
    [
      "googleScholar",
      "Google Scholar",
      (member: NexusMemberRecord) => member.academic.googleScholar,
    ],
    [
      "scopusAuthorId",
      "Scopus Author ID",
      (member: NexusMemberRecord) => member.academic.scopusAuthorId,
    ],
    [
      "researcherId",
      "ResearcherID",
      (member: NexusMemberRecord) => member.academic.researcherId,
    ],
  ] as const;

  for (const [field, label, selector] of identifiers) {
    const value = draft[field];
    if (!value.trim() || errors[field]) continue;
    const owner = duplicateOwner(
      records,
      currentMemberId,
      field,
      selector,
      value,
    );
    if (owner)
      errors[field] = fill(text.labelSudahDigunakanOlehName, {
        label,
        name: owner.name,
      });
  }

  return errors;
}

/** One way to split lists of other fields for every editing surface. */
export function memberSecondaryExpertiseList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function normalizedMemberDraft(draft: MemberProfileDraft) {
  return {
    ...draft,
    googleScholar: draft.googleScholar.trim(),
    orcid: normalizeOrcid(draft.orcid),
    researcherId: draft.researcherId.trim().toUpperCase(),
    scopusAuthorId: draft.scopusAuthorId.trim(),
    sintaId: draft.sintaId.trim(),
  };
}

/**
 * One mapping from draft to member record. The Members directory and My Profile save through the
 * same function, so they never produce different record shapes for the same member.
 */
export function memberRecordFromDraft(
  draftValue: MemberProfileDraft,
  current: NexusMemberRecord | undefined,
  locale: Locale,
): NexusMemberRecord {
  const draft = normalizedMemberDraft(draftValue);
  return {
    division: draft.divisionPublicId
      ? { publicId: draft.divisionPublicId }
      : undefined,
    academic: {
      googleScholar: draft.googleScholar || undefined,
      orcid: draft.orcid || undefined,
      researcherId: draft.researcherId || undefined,
      scopusAuthorId: draft.scopusAuthorId || undefined,
      sintaId: draft.sintaId || undefined,
    },
    affiliation: {
      institution: current?.affiliation.institution ?? "Telkom University",
      office: draft.office.trim() || undefined,
      primaryUnit: draft.primaryUnit.trim(),
    },
    avatarOriginalSrc: draft.avatarSrc ? draft.avatarOriginalSrc : undefined,
    avatarPosition: draft.avatarSrc ? draft.avatarPosition : undefined,
    avatarSrc: draft.avatarSrc,
    biography: draft.biography.trim(),
    coeAssignment: draft.coeAssignment.trim(),
    contact: {
      alternateEmail: draft.alternateEmail.trim() || undefined,
      institutionalEmail: draft.institutionalEmail.trim() || undefined,
      phone: draft.phone.trim() || undefined,
    },
    expertise: {
      primary: draft.primaryExpertise.trim() || undefined,
      secondary: memberSecondaryExpertiseList(draft.secondaryExpertise),
    },
    id: current?.id ?? `member-${crypto.randomUUID()}`,
    identity: {
      preferredName: draft.preferredName.trim() || draft.name.trim(),
    },
    membership: {
      joinedAt: draft.joinedAt || undefined,
      publicProfile: draft.publicProfile,
      status: draft.membershipStatus,
    },
    name: draft.name.trim(),
    updatedAt: formatAuditTimestamp(new Date(), locale),
  };
}
