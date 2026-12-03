import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import {
  nexusAdministrationHomeHref,
  nexusWorkspaceCanOpen,
} from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { getNexusAdministrationContent } from "@/features/administration/administration-content";
import { NexusAdministrationLive } from "@/features/administration/administration-server";

export const metadata: Metadata = {
  title: "Administrasi",
  description: "Kelola akun dan akses pengguna BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

type NexusAdministrationPageProps = {
  searchParams: Promise<{
    account?: string | string[];
    inviteMember?: string | string[];
  }>;
};

function firstSearchParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NexusAdministrationPage({
  searchParams,
}: NexusAdministrationPageProps) {
  const content = getNexusAdministrationContent();
  const access = await getNexusWorkspaceAccess();
  const params = await searchParams;

  const capabilities = access.administrationCapabilities;
  const administrationHome = nexusAdministrationHomeHref(capabilities);

  /*
   * An account that may only open Roles or the access denial log is sent to the Administration page
   * it may open.
   */
  if (
    nexusWorkspaceCanOpen(access, "administration") &&
    !capabilities.canReadAccounts &&
    administrationHome
  ) {
    redirect(administrationHome);
  }

  if (
    !nexusWorkspaceCanOpen(access, "administration") ||
    !capabilities.canReadAccounts
  ) {
    return (
      <NexusWorkspacePage
        description={content.description}
        descriptionId="administration-no-access-description"
        title={content.title}
        titleId="administration-no-access-title"
      >
        <NexusWorkspaceNoAccess
          locale="id"
          description="Akun Anda belum memiliki kewenangan untuk meninjau atau mengelola akun pengguna."
          returnHref={nexusFirstAccessibleHref(access)}
          returnLabel="Kembali ke ruang kerja"
          title="Administrasi tidak tersedia untuk akun Anda"
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusAdministrationLive
      canOpenAudit={capabilities.canReadAudit}
      canOpenMembers={nexusWorkspaceCanOpen(access, "members")}
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      capabilities={capabilities}
      content={content}
      hasInitialAccountContext={Object.hasOwn(params, "account")}
      hasInitialInviteMemberContext={Object.hasOwn(params, "inviteMember")}
      initialAccountId={firstSearchParam(params.account)}
      initialInviteMemberId={firstSearchParam(params.inviteMember)}
    />
  );
}
