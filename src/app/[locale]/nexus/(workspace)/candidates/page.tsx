import { redirect } from "next/navigation";
import { pageLocale } from "@/i18n/page-locale";
import { workspaceHref } from "@/lib/nexus-routes";

export default async function CandidatesRedirectPage({
  params,
}: PageProps<"/[locale]/nexus/candidates">) {
  redirect(workspaceHref(await pageLocale(params), "reviews"));
}
