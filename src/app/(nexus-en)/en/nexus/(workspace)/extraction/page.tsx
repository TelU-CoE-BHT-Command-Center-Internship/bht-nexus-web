import type { Metadata } from "next";
import { getExtractionPageCopy } from "@/features/rag-extraction/rag-extraction-content";
import { NexusRagExtractionPicker } from "@/features/rag-extraction/rag-extraction-picker";

export const metadata: Metadata = {
  title: "Document Extraction",
  description: "Review candidate fields extracted from BHT Nexus documents.",
  robots: { follow: false, index: false },
};

export default function ExtractionPage() {
  const pageCopy = getExtractionPageCopy("en");
  return (
    <NexusRagExtractionPicker
      description={pageCopy.description}
      locale="en"
      title={pageCopy.title}
    />
  );
}
