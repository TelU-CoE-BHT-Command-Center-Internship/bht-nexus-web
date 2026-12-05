import { redirect } from "next/navigation";
import { workspaceHref } from "@/i18n/nexus-routes";
import { pageLocale } from "@/i18n/page-locale";

export default async function CandidatesRedirectPage({
  params,
}: PageProps<"/[locale]/nexus/candidates">) {
  redirect(workspaceHref(await pageLocale(params), "reviews"));
}
