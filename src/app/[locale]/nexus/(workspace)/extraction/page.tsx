import type { Metadata } from "next";
import { getExtractionPageCopy } from "@/features/rag-extraction/rag-extraction-content";
import { NexusRagExtractionPicker } from "@/features/rag-extraction/rag-extraction-picker";
import { pageLocale } from "@/i18n/page-locale";

const meta = {
  id: {
    title: "Ekstraksi Dokumen",
    description:
      "Periksa kandidat isian yang diekstrak dari dokumen BHT Nexus.",
  },
  en: {
    title: "Document Extraction",
    description: "Review candidate fields extracted from BHT Nexus documents.",
  },
};

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/extraction">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return { ...meta[locale], robots: { follow: false, index: false } };
}

export default async function ExtractionPage({
  params,
}: PageProps<"/[locale]/nexus/extraction">) {
  const locale = await pageLocale(params);
  const pageCopy = getExtractionPageCopy(locale);
  return (
    <NexusRagExtractionPicker
      description={pageCopy.description}
      locale={locale}
      title={pageCopy.title}
    />
  );
}
