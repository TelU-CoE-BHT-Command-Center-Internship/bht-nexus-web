import auditReviewTexts from "@data/content/audit-review.json";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof auditReviewTexts)["id"]> = auditReviewTexts;

/** Words of this feature, from data/content/audit-review.json. */
export const auditReviewText = (locale: Locale) => texts[locale];
export type AuditReviewText = ReturnType<typeof auditReviewText>;

const INCOMPLETE_CANDIDATE_REASON_PATTERN =
  /^Data kandidat belum lengkap untuk menjadi rekam resmi(?:\s*\(([^)]+)\))?\.(?:\s*Koreksi kandidat atau minta perbaikan sebelum menyetujui\.?)?$/;

/** The server writes this reason in Indonesian. This gives it in the page language. */
export function localizePromotionBlockedReason(
  reason: string,
  form: AuditReviewText["decision"]["decideForm"],
) {
  const matched = INCOMPLETE_CANDIDATE_REASON_PATTERN.exec(reason.trim());
  if (!matched) return reason;
  const rawFields = matched[1];
  if (!rawFields) return form.promotionBlockedIncomplete;
  const fieldLabels = form.promotionBlockedFieldLabels as Record<
    string,
    string
  >;
  const translated = rawFields
    .split(",")
    .map((field) => field.trim())
    .filter(Boolean)
    .map((field) => fieldLabels[field] ?? field)
    .join(", ");
  return translated
    ? fill(form.promotionBlockedIncompleteWithFields, { fields: translated })
    : form.promotionBlockedIncomplete;
}
