import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NexusManualSubmissionPage } from "@/features/manual-submission/manual-submission";
import { pageLocale } from "@/i18n/page-locale";
import type { ManualSubmissionDomain } from "@/shared/review-session/manual-submission-model";
import { manualSubmissionText } from "@/shared/review-session/manual-submission-text";

const submissionRouteDomains = {
  academic: "academic",
  activity: "activity",
  contract: "contract",
  "intellectual-property": "intellectual-property",
  publication: "publication",
} as const satisfies Record<string, ManualSubmissionDomain>;

type SubmissionRouteSlug = keyof typeof submissionRouteDomains;
type SubmissionPageProps = {
  params: Promise<{ domain: string; locale: string }>;
  searchParams: Promise<{ revision?: string | string[] }>;
};

function isSubmissionRouteSlug(value: string): value is SubmissionRouteSlug {
  return value in submissionRouteDomains;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(submissionRouteDomains).map((domain) => ({ domain }));
}

export async function generateMetadata({
  params,
}: SubmissionPageProps): Promise<Metadata> {
  const { domain: slug } = await params;
  if (!isSubmissionRouteSlug(slug)) notFound();

  const locale = await pageLocale(params);
  const copy =
    manualSubmissionText(locale).domains[submissionRouteDomains[slug]];
  return {
    description: copy.submitDescription,
    robots: { follow: false, index: false },
    title: copy.title,
  };
}

export default async function NexusManualSubmissionRoute({
  params,
  searchParams,
}: SubmissionPageProps) {
  const { domain: slug } = await params;
  if (!isSubmissionRouteSlug(slug)) notFound();

  const { revision } = await searchParams;
  const revisionId = typeof revision === "string" ? revision : undefined;
  return (
    <NexusManualSubmissionPage
      domain={submissionRouteDomains[slug]}
      key={`${slug}:${revisionId ?? "new"}`}
      revisionId={revisionId}
    />
  );
}
