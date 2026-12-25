"use client";

import { useCallback, useRef, useState } from "react";
import { nexusServerRoleLabel } from "@/components/shell/workspace-access";
import { personInitials } from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorKind, apiErrorMessage } from "@/lib/api-client";
import { listAllMembers } from "@/lib/api-members";
import {
  getMyProfile,
  type MyProfile,
  removeMyPhoto,
  updateMyAcademicIdentifiers,
  updateMyMemberProfile,
  updateMyPhoto,
  updateMyProfile,
} from "@/lib/api-profile";
import { useLoadEffect } from "@/lib/use-load-effect";
import type { NexusRoleResolution } from "@/shared/access-policy/access-policy";
import type { NexusAccountStatus } from "@/shared/accounts/account-directory";
import type {
  NexusProfileDraft,
  NexusProfileErrors,
  NexusProfileRequiredField,
  NexusProfileView,
} from "@/shared/accounts/profile-model";
import { type ProfileText, profileText } from "@/shared/accounts/profile-text";
import { DEFAULT_MEMBER_AVATAR_POSITION } from "@/shared/members/member-avatar";
import { scholarProfileUrl } from "@/shared/members/member-identity";
import { nexusMemberFromSummary } from "@/shared/members/member-server";
import type { NexusMemberRecord } from "@/shared/members/members-content";
import {
  type MemberProfileDraft,
  type MemberProfileErrors,
  normalizeOrcid,
  validateMemberProfile,
} from "@/shared/members/members-model";
import { membersText } from "@/shared/members/members-text";

/**
 * The only translator from the server account profile to the My Profile page shape. The identity on
 * this page is always the signed-in account, the same as in the header. Fields the server has not
 * answered are left empty.
 */

const accountStatuses: Record<MyProfile["status"], NexusAccountStatus> = {
  active: "ACTIVE",
  invited: "INVITED",
  suspended: "SUSPENDED",
};

function optional(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

function googleScholarUrl(id: string | null): string | undefined {
  return scholarProfileUrl(id);
}

function roleResolution(
  profile: MyProfile,
  locale: Locale,
): NexusRoleResolution {
  if (profile.roles.length === 0) return { kind: "UNASSIGNED" };
  return {
    kind: "KNOWN",
    role: {
      description: "",
      id: profile.roles[0].name,
      kind: "SYSTEM",
      label: profile.roles
        .map((role) => nexusServerRoleLabel(role.name, locale))
        .join(", "),
      permissions: [],
      status: "ACTIVE",
    },
  };
}

/** Record owned by the session owner; no permission to read other members is needed. */
function memberFromProfile(profile: MyProfile): NexusMemberRecord | undefined {
  const member = profile.member;
  if (!member) return undefined;
  return {
    academic: {
      googleScholar: googleScholarUrl(member.googleScholarId),
      scopusAuthorId: optional(member.scopusId) || undefined,
      sintaId: optional(member.sintaId) || undefined,
      orcid: optional(member.orcid) || undefined,
      researcherId: optional(member.researcherId) || undefined,
    },
    affiliation: {
      institution: "Telkom University",
      primaryUnit: member.primaryUnit,
      office: optional(member.office),
    },
    biography: optional(member.biography),
    coeAssignment: optional(member.coeAssignment),
    contact: {
      phone: optional(member.phone),
      institutionalEmail: optional(member.institutionalEmail),
      alternateEmail: optional(member.alternateEmail),
    },
    expertise: {
      primary: optional(member.primaryExpertise),
      secondary: member.secondaryExpertise,
    },
    avatarSrc: member.avatarSrc ?? profile.image ?? undefined,
    avatarOriginalSrc: member.avatarOriginalSrc ?? undefined,
    avatarPosition: member.avatarPosition ?? {
      ...DEFAULT_MEMBER_AVATAR_POSITION,
    },
    id: member.publicId,
    identity: { preferredName: optional(member.preferredName) },
    membership: {
      joinedAt: optional(member.joinedAt) || undefined,
      publicProfile: member.isPublic,
      status: member.status,
    },
    name: member.name,
  };
}

function missingRequiredFields(fullName: string, phone: string) {
  const missing: NexusProfileRequiredField[] = [];
  if (!fullName.trim()) missing.push("fullName");
  if (!phone.trim()) missing.push("phone");
  return missing;
}

export function nexusProfileFromServer(
  profile: MyProfile,
  linkedMember: NexusMemberRecord | undefined,
  locale: Locale,
): NexusProfileView {
  const member = linkedMember ?? memberFromProfile(profile);
  /*
   * An account linked to a member reads its personal information from the member record when that
   * record can be read; otherwise from the account itself.
   */
  const fullName = member ? member.name : profile.name;
  const preferredName = member?.identity.preferredName ?? "";
  const phone = member
    ? optional(member.contact.phone)
    : optional(profile.phone);
  const biography = member ? member.biography : optional(profile.bio);
  const missing = missingRequiredFields(fullName, phone);

  return {
    account: {
      createdAt: "",
      createdBy: "",
      displayName: profile.name,
      email: profile.email,
      id: profile.publicId,
      /*
       * The server only knows whether an account is linked to a member; an unlinked account is
       * treated as a non-member.
       */
      relationship: member
        ? { kind: "LINKED", memberId: member.id }
        : { kind: "NON_MEMBER" },
      roleId: profile.roles[0]?.name,
      status: accountStatuses[profile.status],
      updatedAt: "",
    },
    alternateEmail: optional(member?.contact.alternateEmail),
    avatarOriginalSrc: member?.avatarOriginalSrc,
    avatarPosition: member?.avatarPosition
      ? { ...member.avatarPosition }
      : { ...DEFAULT_MEMBER_AVATAR_POSITION },
    avatarSrc: member ? member.avatarSrc : optional(profile.image) || undefined,
    biography,
    displayName:
      preferredName.trim() || fullName.trim() || profile.name || profile.email,
    fullName,
    hasPersonalData: [fullName, preferredName, phone, biography].some(
      (value) => value.trim() !== "",
    ),
    initials: personInitials(fullName || profile.name),
    institutionalEmail: optional(member?.contact.institutionalEmail),
    isComplete: missing.length === 0,
    missingRequiredFields: missing,
    phone,
    preferredName,
    relationship: member ? { kind: "LINKED", member } : { kind: "NON_MEMBER" },
    role: roleResolution(profile, locale),
    source: member ? "MEMBER" : "ACCOUNT",
  };
}

export type NexusProfileLoadState = "error" | "loading" | "ready";

/** Result of saving from My Profile; empty when saved. */
export type NexusProfileSaveResult<Errors> =
  | { fieldErrors?: Errors; message?: string }
  | undefined;

/** Length limits the server accepts for an account's personal information. */
function accountProfileLimitErrors(
  text: ProfileText,
  draft: NexusProfileDraft,
) {
  const errors: NexusProfileErrors = {};
  if (draft.fullName.trim().length > 255) {
    errors.fullName = text.namaLengkapMaksimal255Karakter;
  }
  if (draft.phone.trim().length > 50) {
    errors.phone = text.nomorHpMaksimal50Karakter;
  }
  if (draft.biography.trim().length > 1000) {
    errors.biography = text.ringkasanProfilMaksimal1000;
  }
  return errors;
}

/** The server stores only the Google Scholar identifier, not the profile link. */
function googleScholarId(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).searchParams.get("user") ?? trimmed;
  } catch {
    return trimmed;
  }
}

/** Academic identifiers the account owner can save through the server. */
export const nexusSelfAcademicFields = [
  "sintaId",
  "googleScholar",
  "scopusAuthorId",
  "orcid",
  "researcherId",
] as const satisfies readonly (keyof MemberProfileDraft)[];

/** Profile of the signed-in account, read from the server each time the page opens. */
export function useNexusSessionProfile() {
  const locale = useLocale();
  const text = profileText(locale);
  const [profile, setProfile] = useState<NexusProfileView>();
  const [state, setState] = useState<NexusProfileLoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const latestRequest = useRef(0);
  /*
   * The photo last answered by the server, used to tell replace/remove apart from saving personal
   * information without a photo change.
   */
  const latestProfile = useRef<MyProfile>(undefined);

  const load = useCallback(() => {
    const request = ++latestRequest.current;
    setState("loading");
    getMyProfile()
      .then((me) => {
        if (request !== latestRequest.current) return;
        latestProfile.current = me;
        setProfile(nexusProfileFromServer(me, undefined, locale));
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(
          apiErrorMessage(error, text.profilAndaBelumDapatDimuat, locale),
        );
        setState("error");
      });
  }, [locale, text]);

  useLoadEffect(load);

  /** Saves the session owner's personal information and, when changed, the photo. */
  const saveAccountProfile = useCallback(
    async (
      draft: NexusProfileDraft,
    ): Promise<NexusProfileSaveResult<NexusProfileErrors>> => {
      const current = latestProfile.current;
      if (!current) {
        return {
          message: text.profilAndaBelumDapatDisimpan,
        };
      }
      const fieldErrors = accountProfileLimitErrors(text, draft);
      if (Object.keys(fieldErrors).length > 0) return { fieldErrors };
      try {
        latestProfile.current = await updateMyProfile({
          bio: draft.biography.trim() || null,
          name: draft.fullName.trim(),
          phone: draft.phone.trim() || null,
          ...(current.member
            ? {
                preferredName: draft.preferredName.trim() || null,
                institutionalEmail: draft.institutionalEmail.trim() || null,
                alternateEmail: draft.alternateEmail.trim() || null,
              }
            : {}),
        });
      } catch (error) {
        return {
          message: apiErrorMessage(
            error,
            text.informasiPribadiBelumDapatDisimpan,
            locale,
          ),
        };
      }
      const initialPhoto =
        current.member?.avatarSrc ?? current.image ?? undefined;
      if (draft.avatarSrc !== initialPhoto) {
        try {
          latestProfile.current =
            typeof draft.avatarSrc === "string" && draft.avatarSrc
              ? await updateMyPhoto(
                  draft.avatarSrc,
                  typeof draft.avatarOriginalSrc === "string"
                    ? draft.avatarOriginalSrc
                    : draft.avatarSrc,
                  locale,
                )
              : await removeMyPhoto();
        } catch (error) {
          load();
          return {
            message: fill(text.informasiPribadiTersimpanValue, {
              value: apiErrorMessage(
                error,
                text.fotoBelumDapatDisimpanCoba,
                locale,
              ),
            }),
          };
        }
      }
      load();
      return undefined;
    },
    [load, text, locale],
  );

  /**
   * Saves the five academic identifiers of the member linked to this account. Uniqueness is checked
   * against the Members directory when readable, so a conflict shows on its field; the server still
   * rejects conflicts.
   */
  const saveAcademicIdentifiers = useCallback(
    async (
      draft: MemberProfileDraft,
      memberId: string,
    ): Promise<NexusProfileSaveResult<MemberProfileErrors>> => {
      /* Without the Members directory, conflicts are only checked by the server. */
      const records = await listAllMembers()
        .then((members) => members.map(nexusMemberFromSummary))
        .catch(() => undefined);
      if (records) {
        const errors = validateMemberProfile(
          membersText(locale),
          draft,
          records,
          memberId,
        );
        const fieldErrors: MemberProfileErrors = {};
        for (const field of nexusSelfAcademicFields) {
          if (errors[field]) fieldErrors[field] = errors[field];
        }
        if (Object.keys(fieldErrors).length > 0) return { fieldErrors };
      }
      try {
        await updateMyAcademicIdentifiers({
          googleScholarId: googleScholarId(draft.googleScholar),
          scopusId: draft.scopusAuthorId.trim() || null,
          sintaId: draft.sintaId.trim() || null,
          orcid: normalizeOrcid(draft.orcid) || null,
          researcherId: draft.researcherId.trim() || null,
        });
      } catch (error) {
        return {
          message:
            apiErrorKind(error) === "conflict"
              ? text.salahSatuIdentitasAkademikIni
              : apiErrorMessage(
                  error,
                  text.identitasAkademikBelumDapatDisimpan,
                  locale,
                ),
        };
      }
      load();
      return undefined;
    },
    [
      load,
      text.identitasAkademikBelumDapatDisimpan,
      text.salahSatuIdentitasAkademikIni,
      locale,
    ],
  );

  const saveMemberProfile = useCallback(
    async (
      draft: MemberProfileDraft,
      kind: "expertise" | "member",
    ): Promise<NexusProfileSaveResult<MemberProfileErrors>> => {
      try {
        await updateMyMemberProfile(
          kind === "member"
            ? {
                office: draft.office.trim() || null,
                isPublic: draft.publicProfile,
              }
            : {
                primaryExpertise: draft.primaryExpertise.trim() || null,
                secondaryExpertise: [
                  ...new Set(
                    draft.secondaryExpertise
                      .split(",")
                      .map((value) => value.trim())
                      .filter(Boolean),
                  ),
                ],
              },
        );
      } catch (error) {
        return {
          message: apiErrorMessage(
            error,
            text.profilAnggotaBelumDapatDisimpan,
            locale,
          ),
        };
      }
      load();
      return undefined;
    },
    [load, text.profilAnggotaBelumDapatDisimpan, locale],
  );

  return {
    errorMessage,
    profile,
    retry: load,
    saveAcademicIdentifiers,
    saveAccountProfile,
    saveMemberProfile,
    state,
  };
}
