import auditDenialsTexts from "@data/content/audit-denials.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof auditDenialsTexts)["id"]> =
  auditDenialsTexts;

/** Words of this feature, from data/content/audit-denials.json. */
export const auditDenialsText = (locale: Locale) => texts[locale];
export type AuditDenialsText = ReturnType<typeof auditDenialsText>;
