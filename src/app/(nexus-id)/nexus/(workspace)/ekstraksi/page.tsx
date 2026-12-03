import type { Metadata } from "next";
import { getExtractionPageCopy } from "@/features/rag-extraction/rag-extraction-content";
import { NexusRagExtractionPicker } from "@/features/rag-extraction/rag-extraction-picker";

export const metadata: Metadata = {
  title: "Ekstraksi Dokumen",
  description: "Periksa kandidat isian yang diekstrak dari dokumen BHT Nexus.",
  robots: { follow: false, index: false },
};

export default function ExtractionPage() {
  const pageCopy = getExtractionPageCopy("id");
  return (
    <NexusRagExtractionPicker
      description={pageCopy.description}
      locale="id"
      title={pageCopy.title}
    />
  );
}
