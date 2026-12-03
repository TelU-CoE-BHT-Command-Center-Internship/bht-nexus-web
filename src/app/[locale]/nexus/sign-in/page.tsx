import type { Metadata } from "next";
import { NexusLogin } from "@/features/login/login";
import { pageLocale } from "@/i18n/page-locale";
import { safeWorkspaceReturnPath } from "@/lib/nexus-request-path";

const meta = {
  id: {
    title: "Masuk",
    description: "Masuk ke ruang kerja digital internal BHT Nexus.",
  },
  en: {
    title: "Sign in",
    description: "Sign in to the internal BHT Nexus digital workspace.",
  },
};

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/sign-in">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return { ...meta[locale], robots: { follow: false, index: false } };
}

export default async function NexusLoginPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/sign-in">) {
  const locale = await pageLocale(params);
  const requested = (await searchParams).next;
  const returnPath = safeWorkspaceReturnPath(
    Array.isArray(requested) ? requested[0] : requested,
  );

  return <NexusLogin locale={locale} returnPath={returnPath} />;
}
