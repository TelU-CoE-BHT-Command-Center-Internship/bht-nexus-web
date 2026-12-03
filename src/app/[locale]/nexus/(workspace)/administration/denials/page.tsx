import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusAdministrationHomeHref } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusAuditDenials } from "@/features/audit-denials/audit-denials";
import { nexusAuditDenialsContent } from "@/features/audit-denials/audit-denials-content";

const AUDIT_HREF = "/nexus/administrasi/audit";

export const metadata: Metadata = {
  title: "Penolakan Akses",
  description: "Statistik penolakan akses BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function NexusAuditDenialsPage() {
  const access = await getNexusWorkspaceAccess();
  const capabilities = access.administrationCapabilities;

  if (!capabilities.canReadAudit) {
    return (
      <NexusWorkspacePage
        description={nexusAuditDenialsContent.description}
        descriptionId="audit-denials-no-access-description"
        title={nexusAuditDenialsContent.title}
        titleId="audit-denials-no-access-title"
      >
        <NexusWorkspaceNoAccess
          locale="id"
          description="Akun Anda belum memiliki kewenangan untuk meninjau catatan penolakan akses."
          returnHref={nexusFirstAccessibleHref(access)}
          returnLabel="Kembali ke ruang kerja"
          title="Penolakan Akses tidak tersedia untuk akun Anda"
        />
      </NexusWorkspacePage>
    );
  }

  const administrationHref = nexusAdministrationHomeHref(capabilities);

  return (
    <NexusAuditDenials
      administrationHref={
        administrationHref === AUDIT_HREF ? undefined : administrationHref
      }
    />
  );
}
