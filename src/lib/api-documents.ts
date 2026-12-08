import { DOCUMENT_UPLOAD_CLASSIFICATION } from "@configs/api";
import { apiFetch, apiFetchPaginated, fetchAllPages } from "@/lib/api-client";

export type DocumentClassification =
  | "confidential"
  | "internal"
  | "public"
  | "restricted";

export type DocumentQuarantineStatus = "passed" | "pending" | "rejected";

export type DocumentIndexStatus =
  | "failed"
  | "not_indexed"
  | "queued"
  | "ready"
  | "running";

export type DocumentSummary = {
  classification: DocumentClassification;
  createdAt: string;
  indexStatus: DocumentIndexStatus;
  latestVersionNo: number;
  mimeType: string;
  originalName: string;
  ownerEmail?: string | null;
  publicId: string;
  quarantineStatus: DocumentQuarantineStatus;
  sizeBytes: number;
  title: string;
};

export type UploadedDocument = {
  publicId: string;
  quarantineStatus: DocumentQuarantineStatus;
  title: string;
};

export function listDocuments(
  params: { limit?: number; page?: number } = {},
): Promise<{ data: DocumentSummary[]; meta: { total: number } }> {
  const search = new URLSearchParams({
    limit: String(params.limit ?? 100),
    page: String(params.page ?? 1),
  });
  return apiFetchPaginated(`/documents?${search.toString()}`);
}

/** All documents this account may read, read page by page. */
export function listAllDocuments(): Promise<DocumentSummary[]> {
  return fetchAllPages((page) => listDocuments({ limit: 100, page }));
}

/** Queues the index of a document whose indexing failed again. */
export function reindexDocument(publicId: string): Promise<unknown> {
  return apiFetch(`/documents/${encodeURIComponent(publicId)}/reindex`, {
    method: "POST",
  });
}

export function uploadDocument(file: File): Promise<UploadedDocument> {
  const body = new FormData();
  body.append("file", file);
  body.append("title", file.name.replace(/\.[^.]+$/, ""));
  body.append("classification", DOCUMENT_UPLOAD_CLASSIFICATION);
  return apiFetch("/documents/upload", { body, method: "POST" });
}
