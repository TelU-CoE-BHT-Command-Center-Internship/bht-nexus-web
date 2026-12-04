import documentWorkspaceTexts from "@data/content/document-workspace.json";
import type { Locale } from "@/i18n/locales";

type DocumentWorkspaceTexts = (typeof documentWorkspaceTexts)["id"];

const texts: Record<Locale, DocumentWorkspaceTexts> = documentWorkspaceTexts;

/** Words of the document workspace shared parts, from data/content/document-workspace.json. */
export const documentWorkspaceText = (locale: Locale) => texts[locale];
