export interface PreparedImage {
  base64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  previewUrl: string;
  width: number;
  height: number;
  bytes: number;
}

const MAX_DIMENSION = 1400;
const JPEG_QUALITY = 0.84;
const MAX_SOURCE_BYTES = 18 * 1024 * 1024;

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image data."));
    };
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(blob);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Unsupported or unreadable image file."));
    img.src = src;
  });
}

/**
 * Downscales and compresses user question photos in memory via canvas so uploads
 * stay fast, accurate on text/diagrams, and well below serverless payload limits.
 */
export async function prepareQuestionImage(file: Blob): Promise<PreparedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (PNG, JPG, or WebP).");
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error("Image is larger than 18 MB. Please pick or crop a smaller photo.");
  }

  const rawDataUrl = await readDataUrl(file);
  const img = await loadHtmlImage(rawDataUrl);

  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser canvas is unavailable for image preparation.");
  }

  // Fill dark-friendly neutral background in case PNG has transparency.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Keep PNG for crisp small screenshots if tiny, otherwise encode compressed JPEG.
  const targetMime: "image/jpeg" | "image/png" =
    file.type === "image/png" && width * height <= 900 * 900 && file.size <= 350 * 1024
      ? "image/png"
      : "image/jpeg";

  const outDataUrl =
    targetMime === "image/png"
      ? canvas.toDataURL("image/png")
      : canvas.toDataURL("image/jpeg", JPEG_QUALITY);

  const commaIdx = outDataUrl.indexOf(",");
  if (commaIdx === -1) {
    throw new Error("Failed to encode image.");
  }
  const base64 = outDataUrl.slice(commaIdx + 1);
  const bytes = Math.floor((base64.length * 3) / 4);

  return {
    base64,
    mimeType: targetMime,
    previewUrl: outDataUrl,
    width,
    height,
    bytes,
  };
}
