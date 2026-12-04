import { redirect } from "next/navigation";
import { pageLocale } from "@/i18n/page-locale";
import { workspaceHref } from "@/lib/nexus-routes";

export default async function SearchRedirectPage({
  params,
}: PageProps<"/[locale]/nexus/search">) {
  redirect(workspaceHref(await pageLocale(params), "collection"));
}
