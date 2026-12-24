import { resolveNexusAccountRelationship } from "@/shared/accounts/account-directory";
import type {
  NexusAdministrationAccount,
  NexusAdministrationMemberOption,
} from "@/shared/accounts/administration-content";
import type { AdministrationText } from "@/shared/accounts/administration-text";

export type NexusResolvedAdministrationRelationship =
  | { kind: "LINKED"; member: NexusAdministrationMemberOption }
  | { kind: "NON_MEMBER" }
  | { kind: "UNLINKED" }
  | {
      conflictingAccountId?: string;
      kind: "CONFLICT";
      member?: NexusAdministrationMemberOption;
    };

export function resolveAdministrationRelationship(
  account: NexusAdministrationAccount,
  members: readonly NexusAdministrationMemberOption[],
  accounts: readonly NexusAdministrationAccount[],
): NexusResolvedAdministrationRelationship {
  const relationship = resolveNexusAccountRelationship(account, accounts);

  if (relationship.kind === "NON_MEMBER") return relationship;
  if (relationship.kind === "UNLINKED") return relationship;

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

export function administrationRelationshipLabel(
  text: AdministrationText,
  relationship: NexusResolvedAdministrationRelationship,
) {
  if (relationship.kind === "LINKED") return text.terhubungKeAnggota;
  if (relationship.kind === "NON_MEMBER") return text.akunNonAnggota;
  if (relationship.kind === "UNLINKED") return text.belumDihubungkan;
  return text.perluDiperiksa;
}
