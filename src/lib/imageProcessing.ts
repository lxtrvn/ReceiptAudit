export function formatDateTimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/**
 * Lightweight binary EXIF DateTimeOriginal (0x9003) / DateTime (0x0132) reader for JPEG files.
 * Falls back to file.lastModified or current time.
 */
export async function extractImageTimestamp(file: File): Promise<{
  isoLocal: string;
  source: 'exif' | 'file' | 'now';
}> {
  try {
    const slice = file.slice(0, 131072);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength > 4 && view.getUint16(0, false) === 0xffd8) {
      let offset = 2;
      while (offset + 4 < view.byteLength) {
        const marker = view.getUint16(offset, false);
        offset += 2;
        if (marker === 0xffe1) {
          const length = view.getUint16(offset, false);
          if (
            offset + 8 < view.byteLength &&
            view.getUint32(offset + 2, false) === 0x45786966
          ) {
            const tiffStart = offset + 8;
            const littleEndian = view.getUint16(tiffStart, false) === 0x4949;
            const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
            const parsed = scanIfdForDate(view, tiffStart, tiffStart + ifd0Offset, littleEndian);
            if (parsed) {
              return { isoLocal: parsed, source: 'exif' };
            }
          }
          offset += length;
        } else if ((marker & 0xff00) !== 0xff00) {
          break;
        } else {
          const segLen = view.getUint16(offset, false);
          offset += segLen;
        }
      }
    }
  } catch {
    // Ignore malformed EXIF and fall through
  }

  if (file.lastModified) {
    return { isoLocal: formatDateTimeLocal(new Date(file.lastModified)), source: 'file' };
  }
  return { isoLocal: formatDateTimeLocal(new Date()), source: 'now' };
}

function readAscii(view: DataView, start: number, count: number): string {
  let out = '';
  for (let i = 0; i < count && start + i < view.byteLength; i++) {
    const code = view.getUint8(start + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function parseExifDateString(raw: string): string | null {
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`;
}

function scanIfdForDate(
  view: DataView,
  tiffStart: number,
  ifdOffset: number,
  littleEndian: boolean
): string | null {
  if (ifdOffset + 2 > view.byteLength) return null;
  const entries = view.getUint16(ifdOffset, littleEndian);
  let fallbackDate: string | null = null;
  let exifSubIfdOffset: number | null = null;

  for (let i = 0; i < entries; i++) {
    const entryOffset = ifdOffset + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    const count = view.getUint32(entryOffset + 4, littleEndian);
    const valueOffset = view.getUint32(entryOffset + 8, littleEndian);

    if (tag === 0x8769) {
      exifSubIfdOffset = tiffStart + valueOffset;
    } else if (tag === 0x0132 && count >= 19) {
      const str = readAscii(view, tiffStart + valueOffset, count);
      fallbackDate = parseExifDateString(str);
    } else if (tag === 0x9003 && count >= 19) {
      const str = readAscii(view, tiffStart + valueOffset, count);
      const exact = parseExifDateString(str);
      if (exact) return exact;
    }
  }

  if (exifSubIfdOffset !== null && exifSubIfdOffset + 2 <= view.byteLength) {
    const subEntries = view.getUint16(exifSubIfdOffset, littleEndian);
    for (let i = 0; i < subEntries; i++) {
      const entryOffset = exifSubIfdOffset + 2 + i * 12;
      if (entryOffset + 12 > view.byteLength) break;
      const tag = view.getUint16(entryOffset, littleEndian);
      const count = view.getUint32(entryOffset + 4, littleEndian);
      const valueOffset = view.getUint32(entryOffset + 8, littleEndian);
      if ((tag === 0x9003 || tag === 0x9004) && count >= 19) {
        const str = readAscii(view, tiffStart + valueOffset, count);
        const exact = parseExifDateString(str);
        if (exact) return exact;
      }
    }
  }

  return fallbackDate;
}

export interface PreprocessOptions {
  maxWidth?: number;
  mode: 'adaptive' | 'grayscale';
  sensitivity?: number; // 0.05 to 0.30, default 0.14
  rotationDeg?: 0 | 90 | 180 | 270;
  deskewDeg?: number; // -6 to +6 degrees fine tilt
  sharpen?: boolean;
  upscaleSmall?: boolean;
}

/**
 * Loads an image File into an offscreen canvas, applies optional rotation/deskew,
 * normalizes width (upscaling small captures if enabled, capping at maxWidth 1200px),
 * converts to grayscale, optionally sharpens edges, and applies Bradley-Roth
 * integral-image adaptive thresholding.
 */
export async function preprocessReceiptImage(
  file: File,
  options: PreprocessOptions = { mode: 'adaptive', sensitivity: 0.14 }
): Promise<HTMLCanvasElement> {
  const maxWidth = options.maxWidth ?? 1200;
  const bitmap = await createImageBitmap(file);

  const rot = options.rotationDeg ?? 0;
  const isQuarterTurn = rot === 90 || rot === 270;
  const orientedW = isQuarterTurn ? bitmap.height : bitmap.width;
  const orientedH = isQuarterTurn ? bitmap.width : bitmap.height;

  let scale = orientedW > maxWidth ? maxWidth / orientedW : 1;
  if (options.upscaleSmall && orientedW < 950) {
    scale = Math.min(2.2, maxWidth / orientedW);
  }

  const width = Math.max(1, Math.round(orientedW * scale));
  const height = Math.max(1, Math.round(orientedH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Unable to acquire 2D canvas context');

  // Fill white background so fine deskew edges stay clean white
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const totalAngleRad = ((rot + (options.deskewDeg ?? 0)) * Math.PI) / 180;
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(totalAngleRad);
  const drawW = bitmap.width * scale;
  const drawH = bitmap.height * scale;
  ctx.drawImage(bitmap, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  bitmap.close();

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const totalPixels = width * height;
  const gray = new Uint8Array(totalPixels);

  let minVal = 255;
  let maxVal = 0;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    gray[p] = lum;
    if (lum < minVal) minVal = lum;
    if (lum > maxVal) maxVal = lum;
  }

  const range = Math.max(1, maxVal - minVal);
  for (let p = 0; p < totalPixels; p++) {
    gray[p] = Math.min(255, Math.max(0, Math.round(((gray[p] - minVal) / range) * 255)));
  }

  // Optional 3x3 text sharpening kernel to separate dot-matrix thermal characters
  let workingGray = gray;
  if (options.sharpen) {
    const sharpened = new Uint8Array(totalPixels);
    sharpened.set(gray);
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        const val =
          5 * gray[idx] -
          gray[idx - 1] -
          gray[idx + 1] -
          gray[idx - width] -
          gray[idx + width];
        sharpened[idx] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
    }
    workingGray = sharpened;
  }

  if (options.mode === 'grayscale') {
    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const v = workingGray[p];
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }

  // Bradley-Roth local adaptive thresholding using an Int32 integral image
  const integral = new Int32Array(totalPixels);
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      rowSum += workingGray[rowOffset + x];
      integral[rowOffset + x] = y === 0 ? rowSum : integral[(y - 1) * width + x] + rowSum;
    }
  }

  const windowRadius = Math.max(8, Math.round(width / 28));
  const thresholdFactor = 1 - (options.sensitivity ?? 0.14);

  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - windowRadius);
    const y2 = Math.min(height - 1, y + windowRadius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - windowRadius);
      const x2 = Math.min(width - 1, x + windowRadius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);

      const br = integral[y2 * width + x2];
      const tr = y1 > 0 ? integral[(y1 - 1) * width + x2] : 0;
      const bl = x1 > 0 ? integral[y2 * width + (x1 - 1)] : 0;
      const tl = x1 > 0 && y1 > 0 ? integral[(y1 - 1) * width + (x1 - 1)] : 0;
      const sum = br - tr - bl + tl;

      const idx = y * width + x;
      const isDarkText = workingGray[idx] * count < sum * thresholdFactor;
      const out = isDarkText ? 0 : 255;

      const p = idx * 4;
      data[p] = out;
      data[p + 1] = out;
      data[p + 2] = out;
      data[p + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Produces a cropped canvas removing everything below cropRatioY (0.15 to 1.0).
 */
export function cropCanvasBottom(
  sourceCanvas: HTMLCanvasElement,
  cropRatioY: number
): HTMLCanvasElement {
  const clamped = Math.min(1, Math.max(0.15, cropRatioY));
  const croppedHeight = Math.max(20, Math.round(sourceCanvas.height * clamped));
  const out = document.createElement('canvas');
  out.width = sourceCanvas.width;
  out.height = croppedHeight;

  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Unable to create cropped canvas context');
  ctx.drawImage(
    sourceCanvas,
    0,
    0,
    sourceCanvas.width,
    croppedHeight,
    0,
    0,
    sourceCanvas.width,
    croppedHeight
  );
  return out;
}

/**
 * Generates a realistic synthetic thermal receipt PNG File on an offscreen canvas
 * so users can test preprocessing, privacy cropping, and Tesseract OCR immediately.
 */
export async function createSampleReceiptFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 1040;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create sample receipt canvas');

  // Subtle uneven paper shadow gradient to demonstrate adaptive thresholding
  const grad = ctx.createLinearGradient(0, 0, 760, 1040);
  grad.addColorStop(0, '#f3f1ea');
  grad.addColorStop(0.55, '#e7e4dc');
  grad.addColorStop(1, '#d8d4ca');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 760, 1040);

  ctx.fillStyle = '#2d2d2d';
  ctx.textBaseline = 'top';

  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.fillText('KROGER MARKETPLACE #621', 70, 56);
  ctx.font = '24px "Courier New", monospace';
  ctx.fillText('1850 S FEDERAL BLVD', 70, 104);
  ctx.fillText('DENVER, CO 80219', 70, 138);
  ctx.fillText('DATE: 12/06/2026  05:42 PM', 70, 184);

  ctx.fillText('----------------------------------------', 50, 232);

  const lines: Array<[string, string]> = [
    ['001111041660 ORGANIC MILK 1 GAL', '6.49 T'],
    ['001111060903 LARGE BROWN EGGS 12CT', '4.79 F'],
    ['004122078911 HASS AVOCADOS 4CT', '5.99 F'],
    ['003800013841 SOURDOUGH LOAF 24OZ', '4.29 F'],
    ['007225001122 HONEYCRISP APPLES 2LB', '5.48 F'],
  ];

  let y = 276;
  ctx.font = '22px "Courier New", monospace';
  for (const [desc, price] of lines) {
    ctx.fillText(desc, 50, y);
    ctx.fillText(price, 600, y);
    y += 54;
  }

  ctx.fillText('----------------------------------------', 50, y + 10);
  y += 56;
  ctx.font = 'bold 26px "Courier New", monospace';
  ctx.fillText('SUBTOTAL', 50, y);
  ctx.fillText('27.04', 600, y);
  y += 44;
  ctx.fillText('TAX', 50, y);
  ctx.fillText('0.52', 614, y);
  y += 48;
  ctx.fillText('TOTAL', 50, y);
  ctx.fillText('$27.56', 586, y);

  // Sensitive bottom block below TOTAL for Privacy Crop demonstration
  y += 78;
  ctx.font = '21px "Courier New", monospace';
  ctx.fillStyle = '#404040';
  ctx.fillText('VISA TEND ************4821 CHIP', 50, y);
  ctx.fillText('AUTH CODE: 08924A  REF# 99120412', 50, y + 38);
  ctx.fillText('LOYALTY ID: 4000-8812-3910', 50, y + 76);
  ctx.fillText('CASHIER: JORDAN K.  LANE 04', 50, y + 114);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode sample receipt'))), 'image/png');
  });
  return new File([blob], 'sample-kroger-receipt.png', {
    type: 'image/png',
    lastModified: Date.now(),
  });
}
