import type { Metadata } from "next";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { NEXUS_CLUSTER_COOKIE } from "@/features/cluster-scope/cluster-cookie";
import { NexusDashboardOverview } from "@/features/dashboard-overview/dashboard-overview";
import { getNexusDashboardOverviewContent } from "@/features/dashboard-overview/dashboard-overview-content";
import { loadNexusDashboardLiveContent } from "@/features/dashboard-overview/dashboard-overview-server";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { pageText } from "@/i18n/page-text";
import { getServerSession } from "@/lib/api-server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return pageMetadata(params, "dashboard");
}

export default async function NexusDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  await connection();
  const locale = await pageLocale(params);
  const words = pageText(locale).dashboard;
  const session = await getServerSession();
  const access = await getNexusWorkspaceAccess();
  if (!nexusWorkspaceCanOpen(access, "dashboard"))
    return (
      <NexusWorkspaceState
        description={words.noAccessDescription}
        eyebrow={words.noAccessEyebrow}
        title={words.noAccessTitle}
      />
    );
  const viewerName =
    session.kind === "authenticated"
      ? session.user.name
      : words.defaultViewerName;
  const preference = (await cookies()).get(NEXUS_CLUSTER_COOKIE)?.value;
  const divisionPublicId =
    session.kind === "authenticated" &&
    session.dataScope?.kind === "all" &&
    preference &&
    /^[0-9a-f-]{36}$/i.test(preference)
      ? preference
      : undefined;
  const live = await loadNexusDashboardLiveContent(divisionPublicId, locale);
  const content = getNexusDashboardOverviewContent(
    viewerName,
    new Date(),
    live,
    locale,
  );

  return <NexusDashboardOverview content={content} locale={locale} />;
}
