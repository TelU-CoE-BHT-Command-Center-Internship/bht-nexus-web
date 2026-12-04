import contentEditorTexts from "@data/content/content-editor.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof contentEditorTexts)["id"]> =
  contentEditorTexts;

/** Words of the Content Editor feature, from data/content/content-editor.json. */
export const contentEditorText = (locale: Locale) => texts[locale];
export type ContentEditorText = ReturnType<typeof contentEditorText>;
