import {
  AVATAR_OUTPUT_SIZE,
  MAX_WORKING_CANVAS_EDGE,
  MEMBER_ORIGINAL_EDGE,
  MEMBER_ORIGINAL_MAX_CHARS,
} from "@configs/limits";
import type { Area } from "react-easy-crop";
import type { MembersText } from "@/shared/members/members-text";

type CropMemberAvatarOptions = {
  crop: Area;
  imageSrc: string;
  rotation: number;
};

function angleToRadians(degrees: number) {
  return (degrees * Math.PI) / 180;
}

function rotatedBounds(width: number, height: number, rotation: number) {
  const radians = angleToRadians(rotation);

  return {
    height:
      Math.abs(Math.sin(radians) * width) +
      Math.abs(Math.cos(radians) * height),
    width:
      Math.abs(Math.cos(radians) * width) +
      Math.abs(Math.sin(radians) * height),
  };
}

function loadImage(text: MembersText, imageSrc: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.addEventListener("load", () => resolve(image), { once: true });
    image.addEventListener(
      "error",
      () => reject(new Error(text.fotoTidakDapatDimuat)),
      { once: true },
    );
    image.src = imageSrc;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });
}

function blobToDataUrl(text: MembersText, blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener(
      "load",
      () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error(text.hasilFotoTidakDapatDibaca));
      },
      { once: true },
    );
    reader.addEventListener(
      "error",
      () => reject(new Error(text.hasilFotoTidakDapatDibaca)),
      { once: true },
    );
    reader.readAsDataURL(blob);
  });
}

export async function shrinkMemberPhoto(text: MembersText, imageSrc: string) {
  const image = await loadImage(text, imageSrc);
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  let edge = Math.min(longest, MEMBER_ORIGINAL_EDGE);

  while (true) {
    const scale = edge / longest;
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error(text.editorFotoTidakTersedia);
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob =
      (await canvasToBlob(canvas, "image/webp", 0.85)) ??
      (await canvasToBlob(canvas, "image/jpeg", 0.85));
    if (!blob) throw new Error(text.hasilFotoTidakDapatDisiapkan);
    const encoded = await blobToDataUrl(text, blob);
    if (encoded.length <= MEMBER_ORIGINAL_MAX_CHARS || edge <= 1) {
      return encoded;
    }
    edge = Math.floor(edge * 0.8);
  }
}

export async function cropMemberAvatar(
  text: MembersText,
  { crop, imageSrc, rotation }: CropMemberAvatarOptions,
) {
  const image = await loadImage(text, imageSrc);
  const bounds = rotatedBounds(
    image.naturalWidth,
    image.naturalHeight,
    rotation,
  );
  const workingScale = Math.min(
    1,
    MAX_WORKING_CANVAS_EDGE / Math.max(bounds.width, bounds.height),
  );
  const workingCanvas = document.createElement("canvas");
  workingCanvas.width = Math.max(1, Math.round(bounds.width * workingScale));
  workingCanvas.height = Math.max(1, Math.round(bounds.height * workingScale));

  const workingContext = workingCanvas.getContext("2d");
  if (!workingContext) throw new Error(text.editorFotoTidakTersedia);

  workingContext.imageSmoothingEnabled = true;
  workingContext.imageSmoothingQuality = "high";
  workingContext.scale(workingScale, workingScale);
  workingContext.translate(bounds.width / 2, bounds.height / 2);
  workingContext.rotate(angleToRadians(rotation));
  workingContext.translate(-image.naturalWidth / 2, -image.naturalHeight / 2);
  workingContext.drawImage(image, 0, 0);

  const outputCanvas = document.createElement("canvas");
  outputCanvas.width = AVATAR_OUTPUT_SIZE;
  outputCanvas.height = AVATAR_OUTPUT_SIZE;
  const outputContext = outputCanvas.getContext("2d");
  if (!outputContext) throw new Error(text.editorFotoTidakTersedia);

  outputContext.imageSmoothingEnabled = true;
  outputContext.imageSmoothingQuality = "high";
  outputContext.drawImage(
    workingCanvas,
    crop.x * workingScale,
    crop.y * workingScale,
    crop.width * workingScale,
    crop.height * workingScale,
    0,
    0,
    AVATAR_OUTPUT_SIZE,
    AVATAR_OUTPUT_SIZE,
  );

  const blob =
    (await canvasToBlob(outputCanvas, "image/webp", 0.9)) ??
    (await canvasToBlob(outputCanvas, "image/jpeg", 0.92));

  if (!blob) throw new Error(text.hasilFotoTidakDapatDisiapkan);
  return blobToDataUrl(text, blob);
}
