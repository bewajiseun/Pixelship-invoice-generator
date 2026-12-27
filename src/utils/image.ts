const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/svg+xml']);
const MAX_SOURCE_BYTES = 5 * 1024 * 1024; // 5 MB raw upload limit
const MAX_RASTER_DIM = 480; // Keep localStorage lean while staying crisp on A4 headers

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image.'));
    img.src = src;
  });
}

export async function processLogoUpload(
  file: File,
): Promise<{ dataUrl: string; name: string }> {
  const lower = file.name.toLowerCase();
  const isSvg = file.type === 'image/svg+xml' || lower.endsWith('.svg');
  const isPng = file.type === 'image/png' || lower.endsWith('.png');
  const isJpg =
    file.type === 'image/jpeg' || lower.endsWith('.jpg') || lower.endsWith('.jpeg');

  if (!ALLOWED_TYPES.has(file.type) && !isSvg && !isPng && !isJpg) {
    throw new Error('Please upload a PNG, JPG, or SVG logo file.');
  }

  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('Logo file must be 5 MB or smaller.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);

  // Keep compact SVG logos as crisp vector data URLs (bounded size)
  if (isSvg) {
    if (file.size > 300 * 1024) {
      throw new Error('SVG logo must be 300 KB or smaller.');
    }
    return { dataUrl: rawDataUrl, name: file.name };
  }

  // Downscale large PNG/JPG logos gently so localStorage saves stay fast and reliable
  const img = await loadImage(rawDataUrl);
  if (
    Math.max(img.naturalWidth || 1, img.naturalHeight || 1) <= MAX_RASTER_DIM &&
    rawDataUrl.length < 300_000
  ) {
    return { dataUrl: rawDataUrl, name: file.name };
  }

  let maxDim = MAX_RASTER_DIM;
  let outputDataUrl = rawDataUrl;
  const outputMime = isPng ? 'image/png' : 'image/jpeg';

  for (let attempt = 0; attempt < 3; attempt++) {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) break;
    if (!isPng) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    outputDataUrl = canvas.toDataURL(outputMime, 0.85 - attempt * 0.12);
    if (outputDataUrl.length < 350_000) break;
    maxDim = Math.round(maxDim * 0.72);
  }

  return { dataUrl: outputDataUrl, name: file.name };
}

/**
 * Rasterize any logo (including SVG) into a crisp PNG data URL with aspect ratio
 * for reliable embedding in jsPDF vector documents.
 */
export async function rasterizeLogoForPdf(
  dataUrl: string,
): Promise<{ pngDataUrl: string; width: number; height: number } | null> {
  try {
    const img = await loadImage(dataUrl);
    const natW = img.naturalWidth || 240;
    const natH = img.naturalHeight || 100;
    const targetMax = 520;
    const scale = targetMax / Math.max(natW, natH);
    const w = Math.max(1, Math.round(natW * Math.min(scale, 3)));
    const h = Math.max(1, Math.round(natH * Math.min(scale, 3)));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return {
      pngDataUrl: canvas.toDataURL('image/png'),
      width: w,
      height: h,
    };
  } catch {
    return null;
  }
}
