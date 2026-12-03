import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import type { NexusCollectionRequest } from "@/features/scraper-search/scraper-search";
import { NexusScraperSearch } from "@/features/scraper-search/scraper-search";
import { getNexusScraperSearchContent } from "@/features/scraper-search/scraper-search-content";

export const metadata: Metadata = {
  title: "Pengumpulan Data",
  description: "Kelola pekerjaan pengumpulan profil publik untuk BHT Nexus.",
  robots: { follow: false, index: false },
};

type CollectionPageProps = {
  searchParams: Promise<{
    member?: string | string[];
    name?: string | string[];
    scholar?: string | string[];
    sinta?: string | string[];
  }>;
};

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CollectionPage({
  searchParams,
}: CollectionPageProps) {
  const access = await getNexusWorkspaceAccess();
  const params = await searchParams;
  const memberId = firstValue(params.member);
  const memberName = firstValue(params.name);
  const sintaUrl = firstValue(params.sinta);
  const scholarUrl = firstValue(params.scholar);
  const initialRequest: NexusCollectionRequest | undefined = memberId
    ? { memberId, memberName, scholarUrl, sintaUrl }
    : undefined;

  return (
    <NexusScraperSearch
      canOpenReviews={nexusWorkspaceCanOpen(access, "reviews")}
      capabilities={access.collectionCapabilities}
      content={getNexusScraperSearchContent("id")}
      initialRequest={initialRequest}
    />
  );
}
