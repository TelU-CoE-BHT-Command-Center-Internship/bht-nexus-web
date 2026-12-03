import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import type { NexusCollectionRequest } from "@/features/scraper-search/scraper-search";
import { NexusScraperSearch } from "@/features/scraper-search/scraper-search";
import { getNexusScraperSearchContent } from "@/features/scraper-search/scraper-search-content";
import { pageLocale } from "@/i18n/page-locale";
import { isEnglishReady } from "@/lib/nexus-routes";

const meta = {
  id: {
    title: "Pengumpulan Data",
    description: "Kelola pekerjaan pengumpulan profil publik untuk BHT Nexus.",
  },
  en: {
    title: "Data Collection",
    description: "Manage public profile collection jobs in BHT Nexus.",
  },
};

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/collection">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return { ...meta[locale], robots: { follow: false, index: false } };
}

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CollectionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/collection">) {
  const locale = await pageLocale(params);
  const access = await getNexusWorkspaceAccess();
  const query = await searchParams;
  const memberId = firstValue(query.member);
  const memberName = firstValue(query.name);
  const sintaUrl = firstValue(query.sinta);
  const scholarUrl = firstValue(query.scholar);
  const initialRequest: NexusCollectionRequest | undefined = memberId
    ? { memberId, memberName, scholarUrl, sintaUrl }
    : undefined;

  return (
    <NexusScraperSearch
      canOpenReviews={
        nexusWorkspaceCanOpen(access, "reviews") &&
        (locale === "id" || isEnglishReady("reviews"))
      }
      capabilities={access.collectionCapabilities}
      content={getNexusScraperSearchContent(locale)}
      initialRequest={initialRequest}
    />
  );
}
