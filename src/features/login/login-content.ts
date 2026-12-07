import { LANDING_URL } from "@configs/site";
import loginTexts from "@data/content/nexus-login.json";
import type { Locale } from "@/i18n/locales";
import { COE_BHT_LINKS } from "@/shared/content/coe-bht";

// The words are in data/content/nexus-login.json, one set per language with the same keys.
type NexusLoginTexts = Omit<(typeof loginTexts)["id"], "helpMessage">;

export type NexusLoginContent = NexusLoginTexts & {
  backHref: string;
  destinationHref: string;
  helpHref: string;
  switchLocaleHref: string;
};

const texts: Record<Locale, NexusLoginTexts & { helpMessage: string }> =
  loginTexts;

const routes: Record<
  Locale,
  Pick<NexusLoginContent, "destinationHref" | "switchLocaleHref">
> = {
  id: { destinationHref: "/nexus", switchLocaleHref: "/en/nexus/sign-in" },
  en: { destinationHref: "/en/nexus", switchLocaleHref: "/nexus/sign-in" },
};

export function getNexusLoginContent(locale: Locale): NexusLoginContent {
  const { helpMessage, ...labels } = texts[locale];
  return {
    ...labels,
    ...routes[locale],
    backHref: LANDING_URL,
    helpHref: `${COE_BHT_LINKS.whatsapp}?text=${encodeURIComponent(helpMessage)}`,
  };
}
