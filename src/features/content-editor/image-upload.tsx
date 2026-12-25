"use client";

import { API_BASE_URL } from "@configs/api";
import { useState } from "react";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import { uploadContentImage } from "@/lib/api-content";
import styles from "./content-editor.module.css";
import type { ContentEditorText } from "./content-editor-text";
import { isUploadedImage } from "./content-schema";

/** Uploads a photo and fills in its name. The photo is published together with the draft. */
export function ImageUpload({
  disabled,
  onUploaded,
  onUploading,
  text,
  value,
}: {
  disabled: boolean;
  onUploaded: (name: string) => void;
  /** Locks the whole editor: `onUploaded` writes into the document as it was when the upload began. */
  onUploading: (uploading: boolean) => void;
  text: ContentEditorText;
  value: string;
}) {
  const locale = useLocale();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function upload(file: File) {
    setUploading(true);
    onUploading(true);
    setError(undefined);
    try {
      onUploaded((await uploadContentImage(file)).name);
    } catch (cause: unknown) {
      setError(apiErrorMessage(cause, text.imageUploadError, locale));
    } finally {
      setUploading(false);
      onUploading(false);
    }
  }

  return (
    <>
      {isUploadedImage(value) ? (
        // biome-ignore lint/performance/noImgElement: the image needs the session cookie of the API
        <img
          alt=""
          className={styles.imagePreview}
          src={`${API_BASE_URL}/content/images/${value}`}
        />
      ) : null}
      {disabled && !uploading ? null : (
        <label className={styles.imageUpload} data-busy={uploading}>
          <input
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void upload(file);
            }}
            type="file"
          />
          {uploading ? text.imageUploading : text.imageUpload}
        </label>
      )}
      {error ? (
        <span className={styles.imageError} role="alert">
          {error}
        </span>
      ) : null}
    </>
  );
}
