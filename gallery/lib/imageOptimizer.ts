export interface OptimizedUploadPair {
  mainFile: File;
  thumbFile: File;
  originalBytes: number;
  optimizedBytes: number;
}

function stripExtension(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

function renderScaledBlob(
  bitmap: ImageBitmap,
  maxDimension: number,
  mimeType: string,
  quality: number,
): Promise<Blob> {
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode image'));
      },
      mimeType,
      quality,
    );
  });
}

/**
 * Optimizes a photo in the browser before upload:
 * - Main image: max 2048px WebP (quality 0.85)
 * - Thumbnail: max 480px WebP (quality 0.78)
 */
export async function optimizePhotoForUpload(file: File): Promise<OptimizedUploadPair> {
  const bitmap = await createImageBitmap(file);
  try {
    let mimeType = 'image/webp';
    let ext = 'webp';

    let mainBlob = await renderScaledBlob(bitmap, 2048, mimeType, 0.85);
    // Fallback to JPEG if browser does not support WebP canvas encoding
    if (mainBlob.type !== 'image/webp') {
      mimeType = 'image/jpeg';
      ext = 'jpg';
      mainBlob = await renderScaledBlob(bitmap, 2048, mimeType, 0.85);
    }

    const thumbBlob = await renderScaledBlob(bitmap, 480, mimeType, 0.78);
    const baseName = stripExtension(file.name).replace(/[^a-zA-Z0-9._-]/g, '_');
    const finalName = `${baseName}.${ext}`;

    return {
      mainFile: new File([mainBlob], finalName, { type: mimeType }),
      thumbFile: new File([thumbBlob], finalName, { type: mimeType }),
      originalBytes: file.size,
      optimizedBytes: mainBlob.size + thumbBlob.size,
    };
  } finally {
    bitmap.close();
  }
}
