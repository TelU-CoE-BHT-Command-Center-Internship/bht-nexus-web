import { redirect } from "next/navigation";
import { workspaceHref } from "@/i18n/nexus-routes";
import { pageLocale } from "@/i18n/page-locale";

export default async function SearchRedirectPage({
  params,
}: PageProps<"/[locale]/nexus/search">) {
  redirect(workspaceHref(await pageLocale(params), "collection"));
}
