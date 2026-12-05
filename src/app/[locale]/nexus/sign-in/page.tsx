import type { Metadata } from "next";
import { NexusLogin } from "@/features/login/login";
import { safeWorkspaceReturnPath } from "@/i18n/nexus-request-path";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/sign-in">): Promise<Metadata> {
  return pageMetadata(params, "signIn");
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
