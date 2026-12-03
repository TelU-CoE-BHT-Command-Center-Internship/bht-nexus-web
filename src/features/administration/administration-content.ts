import type { NexusRoleRecord } from "@/features/access-policy/access-policy";
import type {
  NexusAccountDirectoryRecord,
  NexusAccountMemberRelationship,
  NexusAccountStatus,
} from "@/features/accounts/account-directory";
import type { AdministrationText } from "@/features/administration/administration-text";

export type NexusAdministrationRole = NexusRoleRecord;

export type NexusAdministrationMemberOption = {
  assignment: string;
  id: string;
  name: string;
};

export type NexusAdministrationAccount = NexusAccountDirectoryRecord;

export type NexusAdministrationContent = {
  description: string;
  title: string;
};

export type {
  NexusAccountSpecialAccess,
  NexusAccountSpecialAccessReader,
} from "@/features/accounts/account-special-access";

export type { NexusAccountMemberRelationship, NexusAccountStatus };

export function getNexusAdministrationContent(
  text: AdministrationText,
): NexusAdministrationContent {
  return {
    description: text.kelolaAkunHubunganAnggotaPeran,
    title: text.administrasi,
  };
}
