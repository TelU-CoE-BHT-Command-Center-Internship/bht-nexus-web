import { normalizeWorkspaceSearch } from "@/components/workspace/workspace-format";
import {
  type NexusMemberId,
  parseGoogleScholarUserId,
  parseSintaAuthorId,
} from "@/shared/members/member-identity";
import type { CollectionSource } from "./scraper-search-content";

export type CollectionMemberBinding = {
  memberId: NexusMemberId;
  memberName: string;
  profileUrl: string;
  source: CollectionSource;
  sourcePersonId: string;
};

export type CollectionIdentityInput = {
  memberId?: NexusMemberId;
  memberName?: string;
  profileUrl?: string;
  source?: CollectionSource;
};

export function collectionSourcePersonId(
  urlValue: string,
  source: CollectionSource,
) {
  return source === "sinta"
    ? parseSintaAuthorId(urlValue)
    : parseGoogleScholarUserId(urlValue);
}

export function createCollectionMemberBinding(
  input: CollectionIdentityInput,
): CollectionMemberBinding | undefined {
  const memberId = input.memberId?.trim();
  const memberName = input.memberName?.trim();
  const profileUrl = input.profileUrl?.trim();
  const source = input.source;
  if (!memberId || !memberName || !profileUrl || !source) return undefined;

  const sourcePersonId = collectionSourcePersonId(profileUrl, source);
  if (!sourcePersonId) return undefined;

  return { memberId, memberName, profileUrl, source, sourcePersonId };
}

export function collectionMemberBindingMatches(
  binding: CollectionMemberBinding | undefined,
  input: { memberName: string; profileUrl: string; source: CollectionSource },
) {
  if (!binding || binding.source !== input.source) return false;
  if (
    normalizeWorkspaceSearch(binding.memberName) !==
    normalizeWorkspaceSearch(input.memberName)
  ) {
    return false;
  }

  return (
    collectionSourcePersonId(input.profileUrl, input.source) ===
    binding.sourcePersonId
  );
}

export function collectionProfileMatchesSource(
  urlValue: string,
  source: CollectionSource,
) {
  return Boolean(collectionSourcePersonId(urlValue, source));
}
