"use client";

import { useParams } from "next/navigation";
import { NexusWorkspaceError } from "@/components/workspace/workspace-error";
import type { Locale } from "@/i18n/locales";

const copy = {
  id: {
    description:
      "Ruang kerja tidak dapat dimuat saat ini. Data resmi tidak berubah. Coba muat kembali bagian ini.",
    referenceLabel: "Referensi kendala",
    retryLabel: "Coba lagi",
    title: "Terjadi kendala saat memuat ruang kerja",
  },
  en: {
    description:
      "The workspace cannot be loaded right now. Official data remains unchanged. Try loading this section again.",
    referenceLabel: "Error reference",
    retryLabel: "Try again",
    title: "We could not load the workspace",
  },
} satisfies Record<Locale, Record<string, string>>;

export default function WorkspaceErrorBoundary({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const { locale } = useParams<{ locale: Locale }>();
  return (
    <NexusWorkspaceError
      {...copy[locale]}
      errorReference={error.digest}
      retry={retry}
    />
  );
}
