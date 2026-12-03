import type { ImageProps } from "next/image";
import type { NexusAccountStatus } from "@/features/accounts/account-directory";
import type { NexusMemberAvatarPosition } from "@/features/members/member-avatar";
import type { MembersText } from "@/features/members/members-text";

export type NexusMemberStatus = "active" | "inactive" | "on_leave";

export type NexusMemberAccountStatus = NexusAccountStatus;

/** BHT Nexus accounts linked to the member, as the server answers. */
export type NexusMemberAccount = {
  email: string;
  id: string;
  roleLabel?: string;
  status?: NexusMemberAccountStatus;
};

export type NexusMemberAccountAccess =
  | { kind: "NONE" }
  | { account: NexusMemberAccount; kind: "LINKED" }
  | { accountIds: readonly string[]; kind: "CONFLICT" };

export type NexusMemberRecord = {
  division?: { publicId: string; name?: string };
  academic: {
    googleScholar?: string;
    orcid?: string;
    researcherId?: string;
    scopusAuthorId?: string;
    sintaId?: string;
  };
  coeAssignment: string;
  affiliation: {
    institution: string;
    office?: string;
    primaryUnit: string;
  };
  avatarOriginalSrc?: ImageProps["src"];
  avatarPosition?: NexusMemberAvatarPosition;
  avatarSrc?: ImageProps["src"];
  biography: string;
  contact: {
    alternateEmail?: string;
    institutionalEmail?: string;
    phone?: string;
  };
  expertise: {
    primary?: string;
    secondary: string[];
  };
  id: string;
  identity: {
    preferredName: string;
  };
  membership: {
    joinedAt?: string;
    publicProfile: boolean;
    status: NexusMemberStatus;
  };
  name: string;
  updatedAt?: string;
};

export type NexusMemberViewRecord = NexusMemberRecord & {
  accountAccess: NexusMemberAccountAccess;
};

export type NexusMembersContent = {
  description: string;
  title: string;
};

/** Title and description of the Members page. The member directory is read from the server. */
export function getNexusMembersContent(text: MembersText): NexusMembersContent {
  return {
    description: text.kelolaIdentitasDanKeanggotaanCoe,
    title: text.anggota2,
  };
}
