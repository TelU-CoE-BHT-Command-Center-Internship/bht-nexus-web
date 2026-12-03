import type { Metadata } from "next";
import { NexusRagQa } from "@/features/rag-qa/rag-qa";
import { getNexusRagQaContent } from "@/features/rag-qa/rag-qa-content";
import { pageLocale } from "@/i18n/page-locale";

const meta = {
  id: {
    title: "Tanya Jawab Dokumen",
    description: "Ajukan pertanyaan dengan jawaban bersitasi di BHT Nexus.",
  },
  en: {
    title: "Document Q&A",
    description: "Ask source-grounded questions in BHT Nexus.",
  },
};

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/ask-documents">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return { ...meta[locale], robots: { follow: false, index: false } };
}

export default async function DocumentQuestionsPage({
  params,
}: PageProps<"/[locale]/nexus/ask-documents">) {
  const locale = await pageLocale(params);
  return <NexusRagQa content={getNexusRagQaContent(locale)} />;
}
