"use client";

import Cropper, { type Area, type Point } from "react-easy-crop";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { membersText } from "@/shared/members/members-text";
import "react-easy-crop/react-easy-crop.css";
import { AVATAR_MAX_ZOOM } from "@configs/limits";
import { useCallback, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { cropMemberAvatar } from "@/shared/members/member-photo-crop";
import styles from "@/shared/members/member-profile-photo.module.css";

const MIN_ZOOM = 1;

const ZOOM_STEP = 0.1;

type NexusMemberPhotoEditorProps = {
  imageSrc: string;
  onApply: (croppedImage: string) => void;
  onCancel: () => void;
  personName: string;
};

function CloseIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M5 12h14" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function RotateIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M4.5 9A8 8 0 1 1 4 14" />
      <path d="M4.5 4.5V9H9" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M5 7v4h4" />
      <path d="M6.3 16.7A8 8 0 1 0 5.2 8.5L5 11" />
    </svg>
  );
}

function boundedZoom(value: number) {
  return Math.min(AVATAR_MAX_ZOOM, Math.max(MIN_ZOOM, value));
}

export function NexusMemberPhotoEditor({
  imageSrc,
  onApply,
  onCancel,
  personName,
}: NexusMemberPhotoEditorProps) {
  const locale = useLocale();
  const text = membersText(locale);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area>();
  const [error, setError] = useState("");
  const [isApplying, setIsApplying] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(MIN_ZOOM);

  const handleCropComplete = useCallback(
    (_croppedArea: Area, nextCroppedAreaPixels: Area) => {
      setCroppedAreaPixels(nextCroppedAreaPixels);
    },
    [],
  );

  function closeEditor() {
    if (!isApplying) onCancel();
  }

  function resetEditor() {
    setCrop({ x: 0, y: 0 });
    setRotation(0);
    setZoom(MIN_ZOOM);
    setError("");
  }

  async function applyPhoto() {
    if (!croppedAreaPixels || isApplying) return;
    setError("");
    setIsApplying(true);

    try {
      const croppedImage = await cropMemberAvatar(text, {
        crop: croppedAreaPixels,
        imageSrc,
        rotation,
      });
      onApply(croppedImage);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : text.fotoTidakDapatDiterapkanSilakan,
      );
      setIsApplying(false);
    }
  }

  return (
    <Dialog
      disablePointerDismissal={isApplying}
      onOpenChange={(open) => {
        if (!open) closeEditor();
      }}
      open
    >
      <DialogContent
        className="h-[min(48rem,calc(100dvh-2rem))] w-[min(62rem,calc(100vw-2rem))] max-h-none gap-0 overflow-hidden border-0 p-0 text-[var(--color-nexus-text)] shadow-[0_24px_80px_rgb(0_13_38/32%)] sm:max-w-none max-[48rem]:h-dvh max-[48rem]:w-screen max-[48rem]:rounded-none max-[30rem]:h-[calc(100dvh-1rem)]"
        showCloseButton={false}
      >
        <div className={styles.editorShell}>
          <header className={styles.editorHeader}>
            <div>
              <p>{text.fotoProfil}</p>
              <DialogTitle className="text-xl font-[760] tracking-[-0.03em] leading-[1.25] text-[#071c41]">
                {text.aturFotoProfil}
              </DialogTitle>
              <DialogDescription className="mt-[0.3rem] text-[0.72rem] leading-[1.45]">
                {text.geserDanPerbesarFotoHingga}
              </DialogDescription>
            </div>
            <button
              aria-label={text.tutupEditorFoto}
              className={styles.editorCloseButton}
              disabled={isApplying}
              onClick={closeEditor}
              type="button"
            >
              <CloseIcon />
            </button>
          </header>

          <div className={styles.cropStage}>
            <Cropper
              aspect={1}
              classes={{
                containerClassName: styles.cropperContainer,
                cropAreaClassName: styles.cropperArea,
                mediaClassName: styles.cropperMedia,
              }}
              crop={crop}
              cropShape="round"
              cropperProps={{
                "aria-label": fill(text.aturPosisiFotoNama, {
                  name: personName,
                }),
              }}
              disableAutomaticStylesInjection
              image={imageSrc}
              keyboardStep={3}
              maxZoom={AVATAR_MAX_ZOOM}
              mediaProps={{ alt: "" }}
              minZoom={MIN_ZOOM}
              objectFit="contain"
              onCropChange={setCrop}
              onCropComplete={handleCropComplete}
              onZoomChange={setZoom}
              rotation={rotation}
              showGrid={false}
              zoom={zoom}
              zoomSpeed={0.2}
            />
            <p className={styles.cropStageHint}>
              {text.seretFotoUntukMengaturPosisi}
            </p>
          </div>

          <section
            aria-label={text.pengaturanFoto}
            className={styles.editorControls}
          >
            <div className={styles.zoomControl}>
              <span>{text.perbesarFoto}</span>
              <div>
                <button
                  aria-label={text.perkecilFoto}
                  disabled={isApplying || zoom <= MIN_ZOOM}
                  onClick={() =>
                    setZoom((current) => boundedZoom(current - ZOOM_STEP))
                  }
                  type="button"
                >
                  <MinusIcon />
                </button>
                <input
                  aria-label={text.tingkatPembesaranFoto}
                  disabled={isApplying}
                  max={AVATAR_MAX_ZOOM}
                  min={MIN_ZOOM}
                  onChange={(event) =>
                    setZoom(Number(event.currentTarget.value))
                  }
                  step="0.05"
                  type="range"
                  value={zoom}
                />
                <button
                  aria-label={text.perbesarFoto}
                  disabled={isApplying || zoom >= AVATAR_MAX_ZOOM}
                  onClick={() =>
                    setZoom((current) => boundedZoom(current + ZOOM_STEP))
                  }
                  type="button"
                >
                  <PlusIcon />
                </button>
                <output aria-live="polite">{Math.round(zoom * 100)}%</output>
              </div>
            </div>

            <div className={styles.editorToolButtons}>
              <button
                disabled={isApplying}
                onClick={() => setRotation((current) => (current + 90) % 360)}
                type="button"
              >
                <RotateIcon />
                {text.putar90}
              </button>
              <button disabled={isApplying} onClick={resetEditor} type="button">
                <ResetIcon />
                {text.aturUlang}
              </button>
            </div>
          </section>

          {error ? (
            <p className={styles.editorError} role="alert">
              {error}
            </p>
          ) : null}

          <footer className={styles.editorFooter}>
            <p>{text.hasilFotoAkanDipakaiPada}</p>
            <div>
              <NexusWorkspaceButton
                disabled={isApplying}
                onClick={closeEditor}
                type="button"
              >
                {text.batal}
              </NexusWorkspaceButton>
              <NexusWorkspaceButton
                disabled={!croppedAreaPixels || isApplying}
                onClick={applyPhoto}
                tone="primary"
                type="button"
              >
                {isApplying ? text.menyiapkanFoto : text.terapkanFoto}
              </NexusWorkspaceButton>
            </div>
          </footer>
        </div>
      </DialogContent>
    </Dialog>
  );
}
