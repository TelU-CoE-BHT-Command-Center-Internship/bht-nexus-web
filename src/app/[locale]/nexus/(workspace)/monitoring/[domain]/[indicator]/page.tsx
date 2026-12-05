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
import { NexusMonitoringIndicatorScreen } from "@/features/monitoring/monitoring-indicator-screen";
import { nexusMonitoringPeriodParam } from "@/features/monitoring/monitoring-period";
import { fill } from "@/i18n/fill";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";
import { kmCategoryLabel } from "@/shared/official-records/monitoring-core-text";
import {
  monitoringHref,
  nexusCategoryFromDomainSlug,
  nexusDomainSlug,
  nexusEvaluations,
  nexusIndicatorEvaluation,
  nexusIndicatorIdFromSlug,
  nexusIndicatorSlug,
} from "@/shared/official-records/monitoring-evaluation";

type NexusMonitoringIndicatorPageProps = {
  params: Promise<{ domain: string; indicator: string; locale: string }>;
  searchParams: Promise<{ periode?: string | string[] }>;
};

export function generateStaticParams() {
  return nexusEvaluations.map((evaluation) => ({
    domain: nexusDomainSlug(evaluation.indicator.category),
    indicator: nexusIndicatorSlug(evaluation.indicator.id),
  }));
}

/**
 * The domain is checked too, so an address like `riset/km-20` never opens an indicator of another
 * domain.
 */
function resolveIndicator(domain: string, indicator: string) {
  const category = nexusCategoryFromDomainSlug(domain);
  if (!category) return undefined;

  const indicatorId = nexusIndicatorIdFromSlug(indicator);
  const evaluation = indicatorId
    ? nexusIndicatorEvaluation(indicatorId)
    : undefined;
  if (!evaluation || evaluation.indicator.category !== category) {
    return undefined;
  }

  return evaluation;
}

export async function generateMetadata({
  params,
}: NexusMonitoringIndicatorPageProps): Promise<Metadata> {
  const { domain, indicator } = await params;
  const locale = await pageLocale(params);
  const { monitoring } = pageText(locale);
  const evaluation = resolveIndicator(domain, indicator);

  return {
    title: evaluation
      ? fill(monitoring.indicatorMetaTitle, { id: evaluation.indicator.id })
      : monitoring.indicatorNotFoundMetaTitle,
    description: evaluation
      ? fill(monitoring.indicatorMetaDescription, {
          category: kmCategoryLabel(evaluation.indicator.category, locale),
          id: evaluation.indicator.id,
        })
      : monitoring.indicatorNotFoundMetaDescription,
    robots: {
      follow: false,
      index: false,
    },
  };
}

/**
 * Detail of one KM indicator: target, achievement from official records, difference, quarterly
 * spread, measurement rules and the records behind the figure.
 */
export default async function NexusMonitoringIndicatorPage({
  params,
  searchParams,
}: NexusMonitoringIndicatorPageProps) {
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const access = await getNexusWorkspaceAccess();
  const { domain, indicator } = await params;
  const { periode } = await searchParams;

  if (!nexusWorkspaceCanOpen(access, "monitoring")) {
    return (
      <NexusWorkspacePage
        description={words.monitoring.indicatorPageDescription}
        descriptionId="monitoring-indicator-no-access-description"
        title={words.monitoring.title}
        titleId="monitoring-indicator-no-access-title"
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

  const evaluation = resolveIndicator(domain, indicator);

  if (!evaluation) {
    return (
      <NexusWorkspacePage
        description={words.monitoring.indicatorPageDescription}
        descriptionId="monitoring-indicator-not-found-description"
        title={words.monitoring.title}
        titleId="monitoring-indicator-not-found-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceLinkButton href={monitoringHref(locale)}>
              {words.monitoring.backToSummary}
            </NexusWorkspaceLinkButton>
          }
          description={words.monitoring.indicatorNotFoundDescription}
          eyebrow={words.monitoring.indicatorNotFoundEyebrow}
          title={words.monitoring.indicatorNotFoundTitle}
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusMonitoringIndicatorScreen
      capabilities={access.monitoringCapabilities}
      indicatorId={evaluation.indicator.id}
      key={evaluation.indicator.id}
      requestedPeriodId={nexusMonitoringPeriodParam(periode)}
    />
  );
}
