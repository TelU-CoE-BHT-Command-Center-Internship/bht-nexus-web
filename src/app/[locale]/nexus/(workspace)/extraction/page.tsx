import type { Metadata } from "next";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { getExtractionPageCopy } from "@/features/rag-extraction/rag-extraction-content";
import { NexusRagExtractionPicker } from "@/features/rag-extraction/rag-extraction-picker";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/extraction">): Promise<Metadata> {
  return pageMetadata(params, "extraction");
}

export default async function ExtractionPage({
  params,
}: PageProps<"/[locale]/nexus/extraction">) {
  const [locale, access] = await Promise.all([
    pageLocale(params),
    getNexusWorkspaceAccess(),
  ]);
  const pageCopy = getExtractionPageCopy(locale);
  return (
    <NexusRagExtractionPicker
      canCreateJob={access.collectionCapabilities.canCreateJob}
      description={pageCopy.description}
      locale={locale}
      title={pageCopy.title}
    />
  );
}
