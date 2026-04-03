/**
 * Client-only: compress an image file to a JPEG data URL under `maxBytes` (default 100KB).
 */
export async function fileToJpegDataUrlUnderSize(
  file: File,
  maxBytes = 100_000,
): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("fileToJpegDataUrlUnderSize is client-only");
  }

  const img = new Image();
  const objectUrl = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("이미지를 불러올 수 없습니다."));
      img.src = objectUrl;
    });

    let maxDim = 384;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("canvas");
    }

    for (let round = 0; round < 10; round++) {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let quality = 0.92;
      while (quality >= 0.35) {
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        const base64 = dataUrl.split(",")[1] ?? "";
        const approxBytes = Math.round((base64.length * 3) / 4);
        if (approxBytes <= maxBytes) {
          return dataUrl;
        }
        quality -= 0.07;
      }
      maxDim = Math.floor(maxDim * 0.72);
    }

    return canvas.toDataURL("image/jpeg", 0.35);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
