"use client";

import { MAX_PROFILE_PHOTO_BYTES } from "@configs/limits";
import dynamic from "next/dynamic";
import Image, { type ImageProps } from "next/image";
import { type ChangeEvent, type DragEvent, useId, useState } from "react";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { personInitials } from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import {
  DEFAULT_MEMBER_AVATAR_POSITION,
  type NexusMemberAvatarPosition,
} from "@/shared/members/member-avatar";
import styles from "@/shared/members/member-profile-photo.module.css";
import { membersText } from "@/shared/members/members-text";

const NexusMemberPhotoEditor = dynamic(
  () =>
    import("@/shared/members/member-photo-editor").then(
      (module) => module.NexusMemberPhotoEditor,
    ),
  { ssr: false },
);

const ACCEPTED_PROFILE_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

/**
 * One profile photo control for all person forms in the workspace. The Members directory and My
 * Profile use the same control and editor; only the word for the person adapts to the surface.
 */
type NexusMemberProfilePhotoProps = {
  onChange: (value: {
    avatarSrc?: ImageProps["src"];
    originalSrc?: ImageProps["src"];
    position: NexusMemberAvatarPosition;
  }) => void;
  originalValue?: ImageProps["src"];
  loadOriginalImage?: () => Promise<string>;
  /** Word for the person in the accessible name, for example "member" or "user". */
  personLabel?: string;
  personName: string;
  position: NexusMemberAvatarPosition;
  value?: ImageProps["src"];
};

function UploadIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
      <path d="M5 15.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2.5" />
    </svg>
  );
}

function AdjustIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M4 7h10M18 7h2M4 17h3M11 17h9M14 4v6M8 14v6" />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M4 7h16M9 7V4.5h6V7M7 7l.75 13h8.5L17 7M10 11v5M14 11v5" />
    </svg>
  );
}

function imageSourceValue(value: ImageProps["src"]) {
  if (typeof value === "string") return value;
  if ("src" in value) return value.src;
  return value.default.src;
}

export function NexusMemberProfilePhoto({
  onChange,
  originalValue,
  loadOriginalImage,
  personLabel,
  personName,
  position,
  value,
}: NexusMemberProfilePhotoProps) {
  const locale = useLocale();
  const text = membersText(locale);
  const [editorImage, setEditorImage] = useState("");
  const [error, setError] = useState("");
  const [isFileDragging, setIsFileDragging] = useState(false);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const technicalId = useId();
  const helpId = `${technicalId}-photo-help`;
  const errorId = `${technicalId}-photo-error`;
  const personDisplayName = personName.trim() || personLabel || text.pengguna;

  function closeEditor() {
    setEditorImage("");
  }

  async function openCurrentPhoto() {
    if (!value) return;
    setError("");
    const source = imageSourceValue(originalValue ?? value);
    setIsLoadingImage(true);
    try {
      setEditorImage(
        !source.startsWith("data:") && loadOriginalImage
          ? await loadOriginalImage()
          : source,
      );
    } catch {
      setError(text.fotoAsliBelumDapatDimuat);
    } finally {
      setIsLoadingImage(false);
    }
  }

  function openPhotoFile(file?: File) {
    if (!file) return;
    if (
      !ACCEPTED_PROFILE_PHOTO_TYPES.includes(
        file.type as (typeof ACCEPTED_PROFILE_PHOTO_TYPES)[number],
      )
    ) {
      setError(text.gunakanFotoBerformatJpgPng);
      return;
    }
    if (file.size > MAX_PROFILE_PHOTO_BYTES) {
      setError(text.ukuranFotoMaksimal2Mb);
      return;
    }

    const reader = new FileReader();
    reader.addEventListener(
      "load",
      () => {
        if (typeof reader.result !== "string") {
          setError(text.fotoTidakDapatDibacaSilakan);
          return;
        }
        setError("");
        setEditorImage(reader.result);
      },
      { once: true },
    );
    reader.addEventListener(
      "error",
      () => setError(text.fotoTidakDapatDibacaSilakan),
      { once: true },
    );
    reader.readAsDataURL(file);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    openPhotoFile(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  }

  function handleDrop(event: DragEvent<HTMLFieldSetElement>) {
    event.preventDefault();
    setIsFileDragging(false);
    openPhotoFile(event.dataTransfer.files[0]);
  }

  return (
    <>
      <fieldset
        className={styles.field}
        data-dragging={isFileDragging || undefined}
        data-wide="true"
        onDragEnter={(event) => {
          event.preventDefault();
          setIsFileDragging(true);
        }}
        onDragLeave={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null)
          ) {
            setIsFileDragging(false);
          }
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <legend className={styles.visuallyHidden}>{text.fotoProfil2}</legend>
        <div className={styles.preview}>
          {value ? (
            <Image
              alt={fill(text.fotoPersondisplaynameYangDipilih, {
                personDisplayName,
              })}
              fill
              sizes="72px"
              src={value}
              style={{ objectPosition: `${position.x}% ${position.y}%` }}
              unoptimized={typeof value === "string"}
            />
          ) : (
            <span
              aria-label={fill(text.inisialNama, { name: personDisplayName })}
              role="img"
            >
              {personInitials(personDisplayName)}
            </span>
          )}
        </div>

        <div className={styles.copy}>
          <strong>{text.fotoProfil2}</strong>
          <p id={helpId}>{text.tarikFotoKeAreaIni}</p>
          {error ? (
            <p className={styles.error} id={errorId} role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className={styles.actions}>
          {value ? (
            <NexusWorkspaceButton
              disabled={isLoadingImage}
              onClick={openCurrentPhoto}
              type="button"
            >
              <AdjustIcon />
              {isLoadingImage ? text.memuatFoto : text.aturFoto}
            </NexusWorkspaceButton>
          ) : null}
          <label className={styles.uploadButton}>
            <input
              accept={ACCEPTED_PROFILE_PHOTO_TYPES.join(",")}
              aria-describedby={`${helpId}${error ? ` ${errorId}` : ""}`}
              className={styles.input}
              onChange={handleInputChange}
              type="file"
            />
            <UploadIcon />
            <span>{value ? text.gantiFoto : text.pilihFoto}</span>
          </label>
          {value ? (
            <NexusWorkspaceButton
              onClick={() => {
                setError("");
                onChange({
                  avatarSrc: undefined,
                  originalSrc: undefined,
                  position: { ...DEFAULT_MEMBER_AVATAR_POSITION },
                });
              }}
              tone="danger"
              type="button"
            >
              <DeleteIcon />
              {text.hapus}
            </NexusWorkspaceButton>
          ) : null}
        </div>
      </fieldset>

      {editorImage ? (
        <NexusMemberPhotoEditor
          imageSrc={editorImage}
          key={editorImage}
          onApply={(croppedImage) => {
            onChange({
              avatarSrc: croppedImage,
              originalSrc: editorImage,
              position: { x: 50, y: 50 },
            });
            closeEditor();
          }}
          onCancel={closeEditor}
          personName={personDisplayName}
        />
      ) : null}
    </>
  );
}
