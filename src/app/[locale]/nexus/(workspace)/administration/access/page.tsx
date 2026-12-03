import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusUserAccessLive } from "@/features/access-policy/user-access-server";

export const metadata: Metadata = {
  title: "Akses Khusus Pengguna",
  description:
    "Sesuaikan hak akses satu akun terhadap hak akses bawaan perannya.",
  robots: {
    follow: false,
    index: false,
  },
};

type NexusUserAccessPageProps = {
  searchParams: Promise<{ account?: string | string[] }>;
};

const PAGE_DESCRIPTION =
  "Sesuaikan hak akses satu akun terhadap hak akses bawaan perannya.";

export default async function NexusUserAccessPage({
  searchParams,
}: NexusUserAccessPageProps) {
  const access = await getNexusWorkspaceAccess();
  const params = await searchParams;
  const account = Array.isArray(params.account)
    ? params.account[0]
    : params.account;

  if (
    !nexusWorkspaceCanOpen(access, "administration") ||
    !access.administrationCapabilities.canManageUserOverrides
  ) {
    return (
      <NexusWorkspacePage
        description={PAGE_DESCRIPTION}
        descriptionId="user-access-no-access-description"
        title="Akses Khusus Pengguna"
        titleId="user-access-no-access-title"
      >
        <NexusWorkspaceNoAccess
          locale="id"
          description="Akun Anda belum memiliki kewenangan untuk meninjau atau menyetel akses khusus pengguna."
          returnHref="/nexus/administrasi"
          returnLabel="Kembali ke Administrasi"
          title="Akses Khusus Pengguna tidak tersedia untuk akun Anda"
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusUserAccessLive
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      capabilities={access.administrationCapabilities}
      initialAccountId={account}
    />
  );
}
