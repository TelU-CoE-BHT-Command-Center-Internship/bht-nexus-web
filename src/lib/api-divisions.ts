import { apiFetch } from "@/lib/api-client";

/** One CoE BHT research cluster as the server records it. */
export type NexusDivision = {
  description?: string | null;
  leader?: { publicId: string; name: string } | null;
  code: string | null;
  name: string;
  publicId: string;
};

/**
 * Data scope of the signed-in account per the server. A cluster head only sees records involving
 * their cluster's members; other roles see all clusters and may pick one as a filter.
 */
export type NexusDataScope =
  | { kind: "all" }
  | { division: NexusDivision; kind: "division" }
  | { kind: "none" };

export function listDivisions(): Promise<NexusDivision[]> {
  return apiFetch("/divisions");
}

export type DivisionWriteBody = {
  name: string;
  code?: string | null;
  description?: string | null;
  leaderMemberPublicId?: string | null;
};

export function createDivision(
  body: DivisionWriteBody,
): Promise<NexusDivision> {
  return apiFetch("/divisions", { method: "POST", body: JSON.stringify(body) });
}

export function updateDivision(
  publicId: string,
  body: DivisionWriteBody,
): Promise<NexusDivision> {
  return apiFetch(`/divisions/${encodeURIComponent(publicId)}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

/** Cluster query parameter, empty when all clusters are shown. */
export function divisionQuery(divisionPublicId: string | undefined) {
  return divisionPublicId
    ? `divisionPublicId=${encodeURIComponent(divisionPublicId)}`
    : "";
}
