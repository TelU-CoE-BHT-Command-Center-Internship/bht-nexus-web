import type { ImageProps } from "next/image";
import {
  type NexusRoleRecord,
  type NexusRoleResolution,
  resolveNexusRole,
} from "@/components/nexus-access-policy/nexus-access-policy";
import {
  type NexusAccountDirectoryRecord,
  type NexusAccountPersonalProfile,
  resolveNexusAccountRelationship,
} from "@/components/nexus-accounts/nexus-account-directory";
import {
  DEFAULT_MEMBER_AVATAR_POSITION,
  type NexusMemberAvatarPosition,
} from "@/components/nexus-members/nexus-member-avatar";
import type { NexusMemberRecord } from "@/components/nexus-members/nexus-members-content";
import {
  createEditDraft,
  memberSecondaryExpertiseList,
  nexusValidEmail,
  normalizedMemberDraft,
} from "@/components/nexus-members/nexus-members-model";
import {
  formatAuditTimestamp,
  personInitials,
} from "@/components/nexus-workspace-ui/nexus-workspace-format";

/**
 * One profile projection for all BHT Nexus surfaces. Account and member stay separate entities.
 * When an account is linked to a member, overlapping personal information is read and written on
 * the canonical member record; an unlinked account uses its own. So one person never has two
 * editable copies of a profile.
 */

export type NexusProfileRelationship =
  | { kind: "LINKED"; member: NexusMemberRecord }
  | { kind: "NON_MEMBER" }
  | { kind: "UNLINKED" }
  | {
      conflictingAccountId?: string;
      kind: "CONFLICT";
      member?: NexusMemberRecord;
    };

/** Marks where the personal information of this projection comes from. */
export type NexusProfileSource = "ACCOUNT" | "MEMBER";

export type NexusProfileRequiredField = "fullName" | "phone";

export type NexusProfileView = {
  account: NexusAccountDirectoryRecord;
  alternateEmail: string;
  avatarOriginalSrc?: ImageProps["src"];
  avatarPosition: NexusMemberAvatarPosition;
  avatarSrc?: ImageProps["src"];
  biography: string;
  /** Name used in the header identity and short greetings. */
  displayName: string;
  fullName: string;
  hasPersonalData: boolean;
  initials: string;
  institutionalEmail: string;
  isComplete: boolean;
  missingRequiredFields: readonly NexusProfileRequiredField[];
  phone: string;
  preferredName: string;
  relationship: NexusProfileRelationship;
  role: NexusRoleResolution;
  source: NexusProfileSource;
};

export const nexusProfileRequiredFieldLabels: Record<
  NexusProfileRequiredField,
  string
> = {
  fullName: "Nama lengkap",
  phone: "Nomor HP",
};

export const nexusProfileRelationshipLabels = {
  CONFLICT: "Hubungan keanggotaan perlu diperiksa",
  LINKED: "Anggota CoE BHT",
  NON_MEMBER: "Akun non-anggota",
  UNLINKED: "Hubungan keanggotaan belum ditentukan",
} as const;

function resolveProfileRelationship(
  account: NexusAccountDirectoryRecord,
  accounts: readonly NexusAccountDirectoryRecord[],
  members: readonly NexusMemberRecord[],
): NexusProfileRelationship {
  const relationship = resolveNexusAccountRelationship(account, accounts);
  if (relationship.kind === "NON_MEMBER") return { kind: "NON_MEMBER" };
  if (relationship.kind === "UNLINKED") return { kind: "UNLINKED" };

  const member = relationship.memberId
    ? members.find((candidate) => candidate.id === relationship.memberId)
    : undefined;

  if (relationship.kind === "LINKED" && member) {
    return { kind: "LINKED", member };
  }

  return {
    ...(relationship.kind === "CONFLICT" && relationship.conflictingAccountId
      ? { conflictingAccountId: relationship.conflictingAccountId }
      : {}),
    kind: "CONFLICT",
    ...(member ? { member } : {}),
  };
}

function missingRequiredFields(fullName: string, phone: string) {
  const missing: NexusProfileRequiredField[] = [];
  if (!fullName.trim()) missing.push("fullName");
  if (!phone.trim()) missing.push("phone");
  return missing;
}

function hasPersonalProfileData(
  values: Array<ImageProps["src"] | string | undefined>,
) {
  return values.some((value) =>
    typeof value === "string" ? Boolean(value.trim()) : Boolean(value),
  );
}

/**
 * Display name follows the same order on every surface: nickname, full name, account display name,
 * then sign-in email as a last resort.
 */
function profileDisplayName(
  preferredName: string,
  fullName: string,
  account: NexusAccountDirectoryRecord,
) {
  return (
    preferredName.trim() ||
    fullName.trim() ||
    account.displayName.trim() ||
    account.email
  );
}

export function resolveNexusProfile({
  account,
  accounts,
  members,
  roles,
}: {
  account: NexusAccountDirectoryRecord;
  accounts: readonly NexusAccountDirectoryRecord[];
  members: readonly NexusMemberRecord[];
  roles: readonly NexusRoleRecord[];
}): NexusProfileView {
  const relationship = resolveProfileRelationship(account, accounts, members);
  const role = resolveNexusRole(account.roleId, roles);

  if (relationship.kind === "LINKED") {
    const { member } = relationship;
    const fullName = member.name;
    const preferredName = member.identity.preferredName;
    const phone = member.contact.phone ?? "";
    const missing = missingRequiredFields(fullName, phone);

    return {
      account,
      alternateEmail: member.contact.alternateEmail ?? "",
      avatarOriginalSrc: member.avatarOriginalSrc,
      avatarPosition: member.avatarPosition
        ? { ...member.avatarPosition }
        : { ...DEFAULT_MEMBER_AVATAR_POSITION },
      avatarSrc: member.avatarSrc,
      biography: member.biography,
      displayName: profileDisplayName(preferredName, fullName, account),
      fullName,
      hasPersonalData: hasPersonalProfileData([
        fullName,
        preferredName,
        phone,
        member.contact.alternateEmail,
        member.contact.institutionalEmail,
        member.biography,
        member.avatarSrc,
      ]),
      initials: personInitials(fullName || account.displayName),
      institutionalEmail: member.contact.institutionalEmail ?? "",
      isComplete: missing.length === 0,
      missingRequiredFields: missing,
      phone,
      preferredName,
      relationship,
      role,
      source: "MEMBER",
    };
  }

  const personalProfile = account.personalProfile ?? {};
  const fullName = personalProfile.fullName ?? "";
  const preferredName = personalProfile.preferredName ?? "";
  const phone = personalProfile.phone ?? "";
  const missing = missingRequiredFields(fullName, phone);

  return {
    account,
    alternateEmail: personalProfile.alternateEmail ?? "",
    avatarOriginalSrc: personalProfile.avatarOriginalSrc,
    avatarPosition: personalProfile.avatarPosition
      ? { ...personalProfile.avatarPosition }
      : { ...DEFAULT_MEMBER_AVATAR_POSITION },
    avatarSrc: personalProfile.avatarSrc,
    biography: personalProfile.biography ?? "",
    displayName: profileDisplayName(preferredName, fullName, account),
    fullName,
    hasPersonalData: hasPersonalProfileData([
      fullName,
      preferredName,
      phone,
      personalProfile.alternateEmail,
      personalProfile.biography,
      personalProfile.avatarSrc,
    ]),
    initials: personInitials(fullName || account.displayName),
    institutionalEmail: "",
    isComplete: missing.length === 0,
    missingRequiredFields: missing,
    phone,
    preferredName,
    relationship,
    role,
    source: "ACCOUNT",
  };
}

export type NexusProfileDraft = {
  alternateEmail: string;
  avatarOriginalSrc?: ImageProps["src"];
  avatarPosition: NexusMemberAvatarPosition;
  avatarSrc?: ImageProps["src"];
  biography: string;
  fullName: string;
  institutionalEmail: string;
  phone: string;
  preferredName: string;
};

export type NexusProfileField = keyof NexusProfileDraft;
export type NexusProfileErrors = Partial<Record<NexusProfileField, string>>;

export function createNexusProfileDraft(
  profile: NexusProfileView,
): NexusProfileDraft {
  return {
    alternateEmail: profile.alternateEmail,
    avatarOriginalSrc: profile.avatarOriginalSrc,
    avatarPosition: { ...profile.avatarPosition },
    avatarSrc: profile.avatarSrc,
    biography: profile.biography,
    fullName: profile.fullName,
    institutionalEmail: profile.institutionalEmail,
    phone: profile.phone,
    preferredName: profile.preferredName,
  };
}

export function nexusProfileDraftIsDirty(
  draft: NexusProfileDraft,
  initialDraft: NexusProfileDraft,
) {
  return JSON.stringify(draft) !== JSON.stringify(initialDraft);
}

export function validateNexusProfileDraft(
  draft: NexusProfileDraft,
  { includeInstitutionalEmail }: { includeInstitutionalEmail: boolean },
) {
  const errors: NexusProfileErrors = {};

  if (!draft.fullName.trim()) errors.fullName = "Nama lengkap wajib diisi.";
  if (draft.alternateEmail.trim() && !nexusValidEmail(draft.alternateEmail)) {
    errors.alternateEmail = "Gunakan alamat email yang valid.";
  }
  if (
    includeInstitutionalEmail &&
    draft.institutionalEmail.trim() &&
    !nexusValidEmail(draft.institutionalEmail)
  ) {
    errors.institutionalEmail = "Gunakan alamat email yang valid.";
  }

  return errors;
}

/**
 * Writes the shared personal fields to the canonical member record. Only name, nickname, personal
 * contact, summary and photo are written; organisation fields, expertise fields and academic
 * identifiers on the same record are kept as they are.
 */
export function applyNexusPersonalProfileToMember(
  member: NexusMemberRecord,
  draft: NexusProfileDraft,
): NexusMemberRecord {
  return {
    ...member,
    avatarOriginalSrc: draft.avatarSrc ? draft.avatarOriginalSrc : undefined,
    avatarPosition: draft.avatarSrc ? { ...draft.avatarPosition } : undefined,
    avatarSrc: draft.avatarSrc,
    biography: draft.biography.trim(),
    contact: {
      ...member.contact,
      alternateEmail: draft.alternateEmail.trim() || undefined,
      institutionalEmail: draft.institutionalEmail.trim() || undefined,
      phone: draft.phone.trim() || undefined,
    },
    identity: {
      ...member.identity,
      preferredName: draft.preferredName.trim() || draft.fullName.trim(),
    },
    name: draft.fullName.trim(),
    updatedAt: formatAuditTimestamp(),
  };
}

/**
 * Ownership boundary of self-profile editing. Each editor on My Profile may only submit the fields
 * it owns. Organisation-owned fields (CoE assignment, main unit, membership status, join date) are
 * never part of this contract; changing them stays with the Members directory.
 */
export type NexusMemberProfileSettingsPatch = {
  office: string;
  publicProfile: boolean;
};

export type NexusMemberExpertisePatch = {
  primaryExpertise: string;
  secondaryExpertise: string;
};

export type NexusMemberAcademicPatch = {
  googleScholar: string;
  orcid: string;
  researcherId: string;
  scopusAuthorId: string;
  sintaId: string;
};

export type NexusSelfMemberPatch =
  | { kind: "academic"; value: NexusMemberAcademicPatch }
  | { kind: "expertise"; value: NexusMemberExpertisePatch }
  | { kind: "member"; value: NexusMemberProfileSettingsPatch };

/**
 * Applies one self-profile patch to the canonical member record. Only the field groups named by the
 * patch are rewritten; other fields are kept, so editing one card never touches another card's
 * values. Academic identifier normalisation uses the same rules as the Members directory.
 */
export function applyNexusSelfMemberPatch(
  member: NexusMemberRecord,
  patch: NexusSelfMemberPatch,
): NexusMemberRecord {
  const base: NexusMemberRecord = {
    ...member,
    updatedAt: formatAuditTimestamp(),
  };

  if (patch.kind === "member") {
    return {
      ...base,
      affiliation: {
        ...member.affiliation,
        office: patch.value.office.trim() || undefined,
      },
      membership: {
        ...member.membership,
        publicProfile: patch.value.publicProfile,
      },
    };
  }

  if (patch.kind === "expertise") {
    return {
      ...base,
      expertise: {
        primary: patch.value.primaryExpertise.trim() || undefined,
        secondary: memberSecondaryExpertiseList(patch.value.secondaryExpertise),
      },
    };
  }

  const normalized = normalizedMemberDraft({
    ...createEditDraft(member),
    ...patch.value,
  });

  return {
    ...base,
    academic: {
      googleScholar: normalized.googleScholar || undefined,
      orcid: normalized.orcid || undefined,
      researcherId: normalized.researcherId || undefined,
      scopusAuthorId: normalized.scopusAuthorId || undefined,
      sintaId: normalized.sintaId || undefined,
    },
  };
}

export function nexusAccountPersonalProfileFromDraft(
  draft: NexusProfileDraft,
): NexusAccountPersonalProfile {
  return {
    alternateEmail: draft.alternateEmail.trim() || undefined,
    avatarOriginalSrc: draft.avatarSrc ? draft.avatarOriginalSrc : undefined,
    avatarPosition: draft.avatarSrc ? { ...draft.avatarPosition } : undefined,
    avatarSrc: draft.avatarSrc,
    biography: draft.biography.trim() || undefined,
    fullName: draft.fullName.trim() || undefined,
    phone: draft.phone.trim() || undefined,
    preferredName: draft.preferredName.trim() || undefined,
  };
}
