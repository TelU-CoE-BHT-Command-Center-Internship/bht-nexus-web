import type { Metadata } from "next";
import { NexusRagLibrary } from "@/features/rag-library/rag-library";
import { getNexusRagLibraryContent } from "@/features/rag-library/rag-library-content";
import { pageLocale } from "@/i18n/page-locale";

const meta = {
  id: {
    title: "Dokumen",
    description: "Kelola dokumen yang diizinkan di BHT Nexus.",
  },
  en: {
    title: "Documents",
    description: "Manage authorised documents in BHT Nexus.",
  },
};

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/documents">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return { ...meta[locale], robots: { follow: false, index: false } };
}

export default async function DocumentsPage({
  params,
}: PageProps<"/[locale]/nexus/documents">) {
  const locale = await pageLocale(params);
  return <NexusRagLibrary content={getNexusRagLibraryContent(locale)} />;
}
