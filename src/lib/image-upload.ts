/**
 * Client-side image compression and conversion to a compact data URL.
 */

export function compressImageElement(
  img: HTMLImageElement,
  maxDim: number,
  quality: number
): string {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  // Fill opaque background so transparent PNGs do not render black when converted to JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function processImageFileToDataUrl(
  file: File,
  options?: {
    maxDataUrlLength?: number;
    primaryDim?: number;
    primaryQuality?: number;
    fallbackDim?: number;
    fallbackQuality?: number;
  }
): Promise<string> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    throw new Error('Please select a PNG, JPG, WebP, or GIF image');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image must be under 10 MB');
  }

  const maxLen = options?.maxDataUrlLength ?? 450_000;
  const primaryDim = options?.primaryDim ?? 900;
  const primaryQuality = options?.primaryQuality ?? 0.82;
  const fallbackDim = options?.fallbackDim ?? 640;
  const fallbackQuality = options?.fallbackQuality ?? 0.62;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        let compressed = compressImageElement(img, primaryDim, primaryQuality);
        if (compressed.length > maxLen) {
          compressed = compressImageElement(img, fallbackDim, fallbackQuality);
        }
        resolve(compressed || rawUrl);
      };
      img.onerror = () => reject(new Error('Unsupported image format'));
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });

  if (dataUrl.length > maxLen) {
    throw new Error('Image is still too large after compression. Please crop or use a smaller image.');
  }

  return dataUrl;
}

