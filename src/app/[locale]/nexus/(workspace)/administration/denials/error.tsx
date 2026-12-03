"use client";

import { NexusRouteError } from "@/components/workspace/route-states";

export default function NexusAuditDenialsErrorBoundary({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return <NexusRouteError error={error} retry={retry} section="denials" />;
}
