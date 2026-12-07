import type { Metadata } from "next";
import { NexusRagQa } from "@/features/rag-qa/rag-qa";
import { getNexusRagQaContent } from "@/features/rag-qa/rag-qa-content";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/ask-documents">): Promise<Metadata> {
  return pageMetadata(params, "askDocuments");
}

export default async function DocumentQuestionsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/ask-documents">) {
  const [locale, query] = await Promise.all([pageLocale(params), searchParams]);
  const initialDocumentId =
    typeof query.document === "string" ? query.document : undefined;
  return (
    <NexusRagQa
      content={getNexusRagQaContent(locale)}
      initialDocumentId={initialDocumentId}
    />
  );
}
