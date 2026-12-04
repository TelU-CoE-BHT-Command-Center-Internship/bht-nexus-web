import type { Metadata } from "next";
import { NexusProfile } from "@/features/profile/profile";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/profile">): Promise<Metadata> {
  return pageMetadata(params, "profile");
}

export default async function NexusProfilePage({
  params,
}: PageProps<"/[locale]/nexus/profile">) {
  const { title, intro } = pageText(await pageLocale(params)).profile;
  return <NexusProfile content={{ description: intro, title }} />;
}
