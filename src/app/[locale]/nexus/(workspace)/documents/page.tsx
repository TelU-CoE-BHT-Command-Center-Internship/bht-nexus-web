import type { Metadata } from "next";
import { NexusRagLibrary } from "@/features/rag-library/rag-library";
import { getNexusRagLibraryContent } from "@/features/rag-library/rag-library-content";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/documents">): Promise<Metadata> {
  return pageMetadata(params, "documents");
}

export default async function DocumentsPage({
  params,
}: PageProps<"/[locale]/nexus/documents">) {
  const locale = await pageLocale(params);
  return <NexusRagLibrary content={getNexusRagLibraryContent(locale)} />;
}
