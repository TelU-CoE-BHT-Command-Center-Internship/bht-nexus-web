import { apiFetch } from "@/lib/api-client";

export type ContentJsonValue =
  | boolean
  | null
  | number
  | string
  | ContentJsonValue[]
  | { [key: string]: ContentJsonValue };

export type ContentJsonDocument =
  | ContentJsonValue[]
  | Record<string, ContentJsonValue>;

export type ContentDraftMeta = {
  updatedAt: string;
  version: number;
};

export type ContentListEntry = {
  draft: ContentDraftMeta | null;
  key: string;
  path: string;
};

export type ContentFile = {
  content: ContentJsonDocument;
  key: string;
  path: string;
  source: "draft" | "published";
  version: number;
};

export type ContentVersion = {
  key: string;
  version: number;
};

export type PublishedContent = {
  keys: string[];
  pullRequestUrl: string;
};

export function listContentFiles(): Promise<ContentListEntry[]> {
  return apiFetch("/content");
}

export function getContentFile(key: string): Promise<ContentFile> {
  return apiFetch(`/content/${encodeURIComponent(key)}`);
}

export function saveContentDraft(
  key: string,
  content: ContentJsonDocument,
  expectedVersion: number,
): Promise<ContentVersion> {
  return apiFetch(`/content/${encodeURIComponent(key)}`, {
    body: JSON.stringify({ content, expectedVersion }),
    method: "PUT",
  });
}

export function discardContentDraft(key: string): Promise<ContentVersion> {
  return apiFetch(`/content/${encodeURIComponent(key)}`, {
    method: "DELETE",
  });
}

export function uploadContentImage(file: File): Promise<{ name: string }> {
  const form = new FormData();
  form.append("file", file);
  return apiFetch("/content/images", { body: form, method: "POST" });
}

export function publishContentDrafts(title: string): Promise<PublishedContent> {
  return apiFetch("/content/publish", {
    body: JSON.stringify({ title }),
    method: "POST",
  });
}
