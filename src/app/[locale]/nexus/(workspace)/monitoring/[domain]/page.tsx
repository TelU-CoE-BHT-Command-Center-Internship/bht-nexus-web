import { nexusKmIndicatorCategories } from "@data/content/nexus-km-indicators";
import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import {
  NexusWorkspaceNoAccess,
  NexusWorkspaceState,
} from "@/components/workspace/workspace-state";
import {
  NEXUS_MONITORING_HREF,
  nexusCategoryFromDomainSlug,
  nexusDomainSlug,
} from "@/features/monitoring/monitoring-evaluation";
import { NexusMonitoringLanding } from "@/features/monitoring/monitoring-landing";
import { nexusMonitoringPeriodParam } from "@/features/monitoring/monitoring-period";

type NexusMonitoringDomainPageProps = {
  params: Promise<{ domain: string }>;
  searchParams: Promise<{ periode?: string | string[] }>;
};

export function generateStaticParams() {
  return nexusKmIndicatorCategories.map((category) => ({
    domain: nexusDomainSlug(category),
  }));
}

export async function generateMetadata({
  params,
}: NexusMonitoringDomainPageProps): Promise<Metadata> {
  const { domain } = await params;
  const category = nexusCategoryFromDomainSlug(domain);

  return {
    title: category
      ? `Monitoring KM · ${category}`
      : "Domain tidak ditemukan · Monitoring KM",
    description: category
      ? `Capaian indikator KM domain ${category} berdasarkan data resmi BHT Nexus.`
      : "Domain KM yang diminta tidak tersedia pada Monitoring KM.",
    robots: {
      follow: false,
      index: false,
    },
  };
}

/**
 * Fixed address of one KM domain. It uses the same Monitoring frame as the summary and only
 * switches its domain on from the start.
 */
export default async function NexusMonitoringDomainPage({
  params,
  searchParams,
}: NexusMonitoringDomainPageProps) {
  const access = await getNexusWorkspaceAccess();
  const { domain } = await params;
  const { periode } = await searchParams;

  if (!nexusWorkspaceCanOpen(access, "monitoring")) {
    return (
      <NexusWorkspacePage
        description="Capaian indikator KM per domain."
        descriptionId="monitoring-domain-no-access-description"
        title="Monitoring KM"
        titleId="monitoring-domain-no-access-title"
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

  const category = nexusCategoryFromDomainSlug(domain);

  if (!category) {
    return (
      <NexusWorkspacePage
        description="Capaian indikator KM per domain."
        descriptionId="monitoring-domain-not-found-description"
        title="Monitoring KM"
        titleId="monitoring-domain-not-found-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceLinkButton href={NEXUS_MONITORING_HREF}>
              Kembali ke Ringkasan
            </NexusWorkspaceLinkButton>
          }
          description="Alamat yang dibuka tidak menunjuk domain KM yang dipantau. Pilih domain dari Ringkasan Monitoring KM agar konteksnya tetap benar."
          eyebrow="Domain tidak ditemukan"
          title="Domain KM ini tidak tersedia pada Monitoring KM"
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusMonitoringLanding
      capabilities={access.monitoringCapabilities}
      initialDomain={category}
      requestedPeriodId={nexusMonitoringPeriodParam(periode)}
    />
  );
}
