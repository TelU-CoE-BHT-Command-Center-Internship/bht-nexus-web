import auditReviewTexts from "@data/content/audit-review.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof auditReviewTexts)["id"]> = auditReviewTexts;

/** Words of this feature, from data/content/audit-review.json. */
export const auditReviewText = (locale: Locale) => texts[locale];
export type AuditReviewText = ReturnType<typeof auditReviewText>;
