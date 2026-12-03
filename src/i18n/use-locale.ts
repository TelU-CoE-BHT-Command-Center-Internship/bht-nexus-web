"use client";

import { useParams } from "next/navigation";
import { isLocale, type Locale } from "./locales";

/** The language of the page, for client parts that are not handed a `locale`. */
export function useLocale(): Locale {
  const { locale } = useParams<{ locale?: string }>();
  return locale && isLocale(locale) ? locale : "id";
}
