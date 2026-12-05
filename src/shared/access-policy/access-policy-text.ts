import accessPolicyTexts from "@data/content/access-policy.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof accessPolicyTexts)["id"]> =
  accessPolicyTexts;

/** Words of this feature, from data/content/access-policy.json. */
export const accessPolicyText = (locale: Locale) => texts[locale];
export type AccessPolicyText = ReturnType<typeof accessPolicyText>;
