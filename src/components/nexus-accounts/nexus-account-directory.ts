import type { ImageProps } from "next/image";
import type { NexusMemberAvatarPosition } from "@/components/nexus-members/nexus-member-avatar";

export type NexusAccountStatus = "ACTIVE" | "INVITED" | "SUSPENDED";

/**
 * Personal information owned by the account itself, used when the account is not linked to a member
 * profile, without making a second copy of a profile.
 */
export type NexusAccountPersonalProfile = {
  alternateEmail?: string;
  avatarOriginalSrc?: ImageProps["src"];
  avatarPosition?: NexusMemberAvatarPosition;
  avatarSrc?: ImageProps["src"];
  biography?: string;
  fullName?: string;
  phone?: string;
  preferredName?: string;
};

export type NexusAccountMemberRelationship =
  | { kind: "LINKED"; memberId: string }
  | { kind: "NON_MEMBER" }
  | { kind: "UNLINKED" }
  | {
      conflictingAccountId?: string;
      kind: "CONFLICT";
      memberId?: string;
    };

export type NexusAccountDirectoryRecord = {
  createdAt: string;
  createdBy: string;
  createdByActorId?: string;
  displayName: string;
  email: string;
  id: string;
  invitedAt?: string;
  lastActiveAt?: string;
  lastInvitationAt?: string;
  personalProfile?: NexusAccountPersonalProfile;
  /**
   * `false` when the personal information was not read with the account list, so it must not be
   * taken as empty.
   */
  personalProfileKnown?: boolean;
  relationship: NexusAccountMemberRelationship;
  roleId?: string;
  status: NexusAccountStatus;
  updatedAt: string;
};

export type NexusAccountInvitationInput = {
  displayName: string;
  email: string;
  relationship: NexusAccountMemberRelationship;
  roleId: string;
};

export const nexusAccountStatusLabels: Record<NexusAccountStatus, string> = {
  ACTIVE: "Aktif",
  INVITED: "Menunggu aktivasi",
  SUSPENDED: "Ditangguhkan",
};

export function nexusAccountRelationshipMemberId(
  relationship: NexusAccountMemberRelationship,
) {
  return relationship.kind === "LINKED" || relationship.kind === "CONFLICT"
    ? relationship.memberId
    : undefined;
}

/**
 * Normalises conflicts decidable from the account directory alone: two accounts must not both count
 * as validly linked to one member.
 */
export function resolveNexusAccountRelationship(
  account: NexusAccountDirectoryRecord,
  accounts: readonly NexusAccountDirectoryRecord[],
): NexusAccountMemberRelationship {
  const relationship = account.relationship;
  if (relationship.kind !== "LINKED") return { ...relationship };

  const conflictingAccount = accounts.find(
    (candidate) =>
      candidate.id !== account.id &&
      nexusAccountRelationshipMemberId(candidate.relationship) ===
        relationship.memberId,
  );

  return conflictingAccount
    ? {
        conflictingAccountId: conflictingAccount.id,
        kind: "CONFLICT",
        memberId: relationship.memberId,
      }
    : { ...relationship };
}
