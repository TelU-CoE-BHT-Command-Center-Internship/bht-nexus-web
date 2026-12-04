import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusMonitoringLanding } from "@/features/monitoring/monitoring-landing";
import { nexusMonitoringPeriodParam } from "@/features/monitoring/monitoring-period";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return pageMetadata(params, "monitoring");
}

type NexusMonitoringPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ periode?: string | string[] }>;
};

export default async function NexusMonitoringPage({
  params,
  searchParams,
}: NexusMonitoringPageProps) {
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const access = await getNexusWorkspaceAccess();
  const { periode } = await searchParams;

  if (!nexusWorkspaceCanOpen(access, "monitoring")) {
    return (
      <NexusWorkspacePage
        description={words.monitoring.description}
        descriptionId="monitoring-no-access-description"
        title={words.monitoring.title}
        titleId="monitoring-no-access-title"
      >
        <NexusWorkspaceNoAccess
          description={words.monitoring.noAccessDescription}
          locale={locale}
          returnHref={nexusFirstAccessibleHref(access, locale)}
          returnLabel={words.common.returnToWorkspace}
          title={words.monitoring.noAccessTitle}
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
