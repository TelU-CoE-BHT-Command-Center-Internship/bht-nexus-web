import clusterScopeTexts from "@data/content/cluster-scope.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof clusterScopeTexts)["id"]> =
  clusterScopeTexts;

/** Words of this feature, from data/content/cluster-scope.json. */
export const clusterScopeText = (locale: Locale) => texts[locale];
export type ClusterScopeText = ReturnType<typeof clusterScopeText>;
