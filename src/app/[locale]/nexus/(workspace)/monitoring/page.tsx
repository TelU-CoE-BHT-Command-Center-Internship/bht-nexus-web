import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusMonitoringLanding } from "@/features/monitoring/monitoring-landing";
import { nexusMonitoringPeriodParam } from "@/features/monitoring/monitoring-period";

export const metadata: Metadata = {
  title: "Monitoring KM",
  description:
    "Pemantauan indikator KM CoE BHT berdasarkan data resmi BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

type NexusMonitoringPageProps = {
  searchParams: Promise<{ periode?: string | string[] }>;
};

export default async function NexusMonitoringPage({
  searchParams,
}: NexusMonitoringPageProps) {
  const access = await getNexusWorkspaceAccess();
  const { periode } = await searchParams;

  if (!nexusWorkspaceCanOpen(access, "monitoring")) {
    return (
      <NexusWorkspacePage
        description="Pemantauan indikator KM CoE BHT."
        descriptionId="monitoring-no-access-description"
        title="Monitoring KM"
        titleId="monitoring-no-access-title"
      >
        <NexusWorkspaceNoAccess
          locale="id"
          description="Akun Anda belum memiliki izin untuk membuka pemantauan indikator KM. Silakan kembali ke ruang kerja atau hubungi pengelola jika akses tersebut diperlukan."
          returnHref={nexusFirstAccessibleHref(access)}
          returnLabel="Kembali ke ruang kerja"
          title="Monitoring KM tidak tersedia untuk akun Anda"
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusMonitoringLanding
      capabilities={access.monitoringCapabilities}
      requestedPeriodId={nexusMonitoringPeriodParam(periode)}
    />
  );
}
