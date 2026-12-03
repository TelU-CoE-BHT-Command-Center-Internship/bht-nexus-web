import type { NexusRoleRecord } from "@/features/access-policy/access-policy";
import type {
  NexusAccountDirectoryRecord,
  NexusAccountMemberRelationship,
  NexusAccountStatus,
} from "@/features/accounts/account-directory";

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

export function getNexusAdministrationContent(): NexusAdministrationContent {
  return {
    description: "Kelola akun, hubungan anggota, peran, dan status akses.",
    title: "Administrasi",
  };
}
