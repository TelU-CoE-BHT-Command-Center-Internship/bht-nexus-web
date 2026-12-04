import type { Metadata } from "next";
import { NexusAuditReview } from "@/features/audit-review/audit-review";
import { pageMetadata } from "@/i18n/page-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/reviews">): Promise<Metadata> {
  return pageMetadata(params, "reviews");
}

export default async function NexusReviewPage({
  searchParams,
}: PageProps<"/[locale]/nexus/reviews">) {
  const requestedRecord = (await searchParams).record;
  const initialRecordId = Array.isArray(requestedRecord)
    ? requestedRecord[0]
    : requestedRecord;

  return <NexusAuditReview initialRecordId={initialRecordId} />;
}
