import type { Metadata } from "next";
import { NexusProfile } from "@/features/profile/profile";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/profile">): Promise<Metadata> {
  const { title, description } = pageText(await pageLocale(params)).profile;
  return { title, description, robots: { follow: false, index: false } };
}

export default async function NexusProfilePage({
  params,
}: PageProps<"/[locale]/nexus/profile">) {
  const { title, intro } = pageText(await pageLocale(params)).profile;
  return <NexusProfile content={{ description: intro, title }} />;
}
