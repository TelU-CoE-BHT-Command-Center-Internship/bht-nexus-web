import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NexusManualSubmissionPage } from "@/features/manual-submission/manual-submission";
import type { ManualSubmissionDomain } from "@/features/manual-submission/manual-submission-model";
import { manualSubmissionText } from "@/features/manual-submission/manual-submission-text";
import { pageLocale } from "@/i18n/page-locale";

const submissionRouteDomains = {
  akademik: "academic",
  kegiatan: "activity",
  "kekayaan-intelektual": "intellectual-property",
  "kontrak-proposal": "contract",
  publikasi: "publication",
} as const satisfies Record<string, ManualSubmissionDomain>;

type SubmissionRouteSlug = keyof typeof submissionRouteDomains;
type SubmissionPageProps = {
  params: Promise<{ domain: string; locale: string }>;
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
}: SubmissionPageProps) {
  const { domain: slug } = await params;
  if (!isSubmissionRouteSlug(slug)) notFound();

  return <NexusManualSubmissionPage domain={submissionRouteDomains[slug]} />;
}
