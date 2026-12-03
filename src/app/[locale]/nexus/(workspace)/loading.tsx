"use client";

import { useParams } from "next/navigation";
import { NexusWorkspaceLoading } from "@/components/workspace/workspace-loading";
import type { Locale } from "@/i18n/locales";

const labels: Record<Locale, string> = {
  id: "Memuat ruang kerja…",
  en: "Loading workspace…",
};

export default function Loading() {
  const { locale } = useParams<{ locale: Locale }>();
  return <NexusWorkspaceLoading label={labels[locale]} />;
}
