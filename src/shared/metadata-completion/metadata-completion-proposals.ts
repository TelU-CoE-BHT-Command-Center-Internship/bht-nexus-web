import type { CompletionProposalItem } from "@/lib/api-publications";
import type { MetadataCompletionResolutions } from "@/shared/metadata-completion/metadata-completion-model";

export function toCompletionProposals(
  resolutions: MetadataCompletionResolutions,
): Record<string, CompletionProposalItem> {
  return Object.fromEntries(
    Object.entries(resolutions).flatMap(([field, resolution]) =>
      resolution
        ? [
            [
              field,
              {
                reason: resolution.reason.trim() || undefined,
                status: resolution.status,
                value: resolution.value,
              },
            ],
          ]
        : [],
    ),
  );
}
