import type { Metadata } from "next";
import {
  nexusCanOpenRoleManagement,
  nexusWorkspaceCanOpen,
} from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusRoleManagement } from "@/features/access-policy/role-management";

export const metadata: Metadata = {
  title: "Peran & Hak Akses",
  description: "Atur hak akses bawaan untuk setiap peran pengguna BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

type NexusRolePageProps = {
  searchParams: Promise<{ role?: string | string[] }>;
};

const PAGE_DESCRIPTION =
  "Atur hak akses bawaan untuk setiap peran pengguna BHT Nexus.";

export default async function NexusRolePage({
  searchParams,
}: NexusRolePageProps) {
  const access = await getNexusWorkspaceAccess();
  const params = await searchParams;
  const role = Array.isArray(params.role) ? params.role[0] : params.role;

  if (
    !nexusWorkspaceCanOpen(access, "administration") ||
    !nexusCanOpenRoleManagement(access.administrationCapabilities)
  ) {
    return (
      <NexusWorkspacePage
        description={PAGE_DESCRIPTION}
        descriptionId="role-management-no-access-description"
        title="Peran & Hak Akses"
        titleId="role-management-no-access-title"
      >
        <NexusWorkspaceNoAccess
          locale="id"
          description="Akun Anda belum memiliki kewenangan untuk meninjau atau menyetel peran dan hak akses."
          returnHref="/nexus/administrasi"
          returnLabel="Kembali ke Administrasi"
          title="Peran & Hak Akses tidak tersedia untuk akun Anda"
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusRoleManagement
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      capabilities={access.administrationCapabilities}
      hasInitialRoleContext={Object.hasOwn(params, "role")}
      initialRoleId={role}
    />
  );
}
