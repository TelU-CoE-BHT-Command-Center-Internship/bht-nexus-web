import workspaceTexts from "@data/content/workspace.json";
import type { Locale } from "@/i18n/locales";

type WorkspaceTexts = (typeof workspaceTexts)["id"];

const texts: Record<Locale, WorkspaceTexts> = workspaceTexts;

/** Words of the shared workspace parts, from data/content/workspace.json. */
export const workspaceText = (locale: Locale) => texts[locale];
