import type { Metadata } from "next";
import { NexusRagLibrary } from "@/features/rag-library/rag-library";
import { getNexusRagLibraryContent } from "@/features/rag-library/rag-library-content";

export const metadata: Metadata = {
  title: "Documents",
  description: "Manage authorised documents in BHT Nexus.",
  robots: { follow: false, index: false },
};

export default function DocumentsPage() {
  return <NexusRagLibrary content={getNexusRagLibraryContent("en")} />;
}
