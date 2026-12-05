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
import { NexusMonitoringLanding } from "@/features/monitoring/monitoring-landing";
import { nexusMonitoringPeriodParam } from "@/features/monitoring/monitoring-period";
import { fill } from "@/i18n/fill";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";
import { nexusKmIndicatorCategories } from "@/shared/content/nexus-km-indicators";
import { kmCategoryLabel } from "@/shared/official-records/monitoring-core-text";
import {
  monitoringHref,
  nexusCategoryFromDomainSlug,
  nexusDomainSlug,
} from "@/shared/official-records/monitoring-evaluation";

type NexusMonitoringDomainPageProps = {
  params: Promise<{ domain: string; locale: string }>;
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
  const locale = await pageLocale(params);
  const { monitoring } = pageText(locale);
  const category = nexusCategoryFromDomainSlug(domain);
  const categoryLabel = category
    ? kmCategoryLabel(category, locale)
    : undefined;

  return {
    title: categoryLabel
      ? fill(monitoring.domainMetaTitle, { category: categoryLabel })
      : monitoring.domainNotFoundMetaTitle,
    description: categoryLabel
      ? fill(monitoring.domainMetaDescription, { category: categoryLabel })
      : monitoring.domainNotFoundMetaDescription,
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
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const access = await getNexusWorkspaceAccess();
  const { domain } = await params;
  const { periode } = await searchParams;

  if (!nexusWorkspaceCanOpen(access, "monitoring")) {
    return (
      <NexusWorkspacePage
        description={words.monitoring.domainPageDescription}
        descriptionId="monitoring-domain-no-access-description"
        title={words.monitoring.title}
        titleId="monitoring-domain-no-access-title"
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

  const category = nexusCategoryFromDomainSlug(domain);

  if (!category) {
    return (
      <NexusWorkspacePage
        description={words.monitoring.domainPageDescription}
        descriptionId="monitoring-domain-not-found-description"
        title={words.monitoring.title}
        titleId="monitoring-domain-not-found-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceLinkButton href={monitoringHref(locale)}>
              {words.monitoring.backToSummary}
            </NexusWorkspaceLinkButton>
          }
          description={words.monitoring.domainNotFoundDescription}
          eyebrow={words.monitoring.domainNotFoundEyebrow}
          title={words.monitoring.domainNotFoundTitle}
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
