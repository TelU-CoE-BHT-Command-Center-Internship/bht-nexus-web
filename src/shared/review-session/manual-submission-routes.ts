import type { Locale } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import type { ManualSubmissionDomain } from "@/shared/review-session/manual-submission-model";
import { manualSubmissionText } from "@/shared/review-session/manual-submission-text";

export type ManualSubmissionRoute = {
  formHref: string;
  officialHref: string;
  officialLabel: string;
};

const domainSlugs: Record<
  ManualSubmissionDomain,
  { officialEn: string; submitDomain: string }
> = {
  publication: { officialEn: "publications", submitDomain: "publikasi" },
  "intellectual-property": {
    officialEn: "intellectual-property",
    submitDomain: "kekayaan-intelektual",
  },
  contract: { officialEn: "contracts", submitDomain: "kontrak-proposal" },
  academic: { officialEn: "academic", submitDomain: "akademik" },
  activity: { officialEn: "activities", submitDomain: "kegiatan" },
};

export function manualSubmissionRoutes(
  locale: Locale,
): Record<ManualSubmissionDomain, ManualSubmissionRoute> {
  const text = manualSubmissionText(locale);
  return Object.fromEntries(
    (Object.keys(domainSlugs) as ManualSubmissionDomain[]).map((domain) => {
      const slugs = domainSlugs[domain];
      return [
        domain,
        {
          formHref: workspaceHref(locale, `submit/${slugs.submitDomain}`),
          officialHref: workspaceHref(locale, slugs.officialEn),
          officialLabel: text.domains[domain].officialLabel,
        },
      ];
    }),
  ) as Record<ManualSubmissionDomain, ManualSubmissionRoute>;
}
