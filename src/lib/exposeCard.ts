import type { ExposeCardPayload } from '../types';

export function renderExposeCardCanvas(payload: ExposeCardPayload): HTMLCanvasElement {
  const { submission, item, previousPrice, previousDate } = payload;
  const W = 1080;
  const H = 1350;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to acquire 2D context for Expose Card');

  const isMismatch = item.shelfMismatch && item.shelfPrice !== undefined;
  const hasSurge = !isMismatch && previousPrice !== undefined && item.chargedPrice > previousPrice;

  const compareLabel = isMismatch
    ? 'DIGITAL SHELF TAG'
    : hasSurge
    ? `PRIOR LOG (${previousDate ? formatShortDate(previousDate) : 'EARLIER'})`
    : 'CAPTURE SOURCE';

  const comparePrice = isMismatch
    ? item.shelfPrice!
    : hasSurge
    ? previousPrice!
    : undefined;

  const diffAmount = comparePrice !== undefined ? item.chargedPrice - comparePrice : 0;
  const diffPct = comparePrice && comparePrice > 0 ? (diffAmount / comparePrice) * 100 : 0;

  // High-contrast deep pine-obsidian canvas
  ctx.fillStyle = '#0b1b18';
  ctx.fillRect(0, 0, W, H);

  // Outer perimeter frame
  ctx.strokeStyle = isMismatch ? '#dc2626' : hasSurge ? '#d97706' : '#0d7a5f';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Top Alert Banner
  ctx.fillStyle = isMismatch ? '#dc2626' : hasSurge ? '#d97706' : '#0d7a5f';
  ctx.fillRect(56, 56, W - 112, 92);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  const badgeText = isMismatch
    ? 'SHELF TAG PRICE MISMATCH'
    : hasSurge
    ? 'GROCERY PRICE SURGE REPORT'
    : 'VERIFIED RECEIPT PRICE LOG';
  ctx.fillText(badgeText, 88, 102);

  // Store & Location Block
  let cursorY = 205;
  ctx.fillStyle = '#8bb3aa';
  ctx.font = '600 23px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('STORE LOCATION & TIMESTAMP', 64, cursorY);

  cursorY += 54;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  cursorY = drawWrappedText(
    ctx,
    submission.storeChain || 'Grocery Store',
    64,
    cursorY,
    W - 128,
    62
  );

  ctx.fillStyle = '#d4e6e1';
  ctx.font = '600 31px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  const locLine = [
    submission.cityState || 'Location Unspecified',
    formatReadableTimestamp(submission.purchasedAt),
  ].join('  ·  ');
  cursorY = drawWrappedText(ctx, locLine, 64, cursorY + 10, W - 128, 42);

  // Hairline divider
  cursorY += 28;
  ctx.fillStyle = '#1f423b';
  ctx.fillRect(64, cursorY, W - 128, 3);
  cursorY += 48;

  // Item Description Block
  ctx.fillStyle = '#8bb3aa';
  ctx.font = '600 23px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(item.upc ? `ITEM DESCRIPTION  ·  UPC ${item.upc}` : 'ITEM DESCRIPTION', 64, cursorY);

  cursorY += 54;
  ctx.fillStyle = '#f4faf8';
  ctx.font = '800 54px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  cursorY = drawWrappedText(ctx, item.name, 64, cursorY, W - 128, 66, 3);

  // Price Comparison Split Boxes
  const boxTop = Math.max(cursorY + 42, 690);
  const boxHeight = 310;
  const gap = 28;
  const boxWidth = (W - 128 - gap) / 2;

  // Left Box: Shelf Tag / Prior Price
  ctx.fillStyle = '#122824';
  ctx.fillRect(64, boxTop, boxWidth, boxHeight);
  ctx.strokeStyle = '#1f423b';
  ctx.lineWidth = 3;
  ctx.strokeRect(64, boxTop, boxWidth, boxHeight);

  ctx.fillStyle = '#8bb3aa';
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(compareLabel, 92, boxTop + 52);

  if (comparePrice !== undefined) {
    ctx.fillStyle = '#34d399';
    ctx.font = '700 92px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(`$${comparePrice.toFixed(2)}`, 92, boxTop + 182);
  } else {
    ctx.fillStyle = '#d4e6e1';
    ctx.font = '700 42px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(submission.captureType === 'esl' ? 'ESL TAG' : 'RECEIPT', 92, boxTop + 182);
  }

  // Right Box: Register Charged Price
  const rightX = 64 + boxWidth + gap;
  ctx.fillStyle = isMismatch || hasSurge ? '#450a0a' : '#122824';
  ctx.fillRect(rightX, boxTop, boxWidth, boxHeight);
  ctx.strokeStyle = isMismatch || hasSurge ? '#dc2626' : '#1f423b';
  ctx.lineWidth = 4;
  ctx.strokeRect(rightX, boxTop, boxWidth, boxHeight);

  ctx.fillStyle = isMismatch || hasSurge ? '#fca5a5' : '#8bb3aa';
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('CHARGED AT REGISTER', rightX + 28, boxTop + 52);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 92px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`$${item.chargedPrice.toFixed(2)}`, rightX + 28, boxTop + 182);

  // Delta Strip
  const deltaY = boxTop + boxHeight + 28;
  if (comparePrice !== undefined && Math.abs(diffAmount) > 0.001) {
    const sign = diffAmount > 0 ? '+' : '-';
    ctx.fillStyle = diffAmount > 0 ? '#dc2626' : '#0d7a5f';
    ctx.fillRect(64, deltaY, W - 128, 90);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px "JetBrains Mono", ui-monospace, monospace';
    const deltaLabel = isMismatch
      ? `${sign}$${Math.abs(diffAmount).toFixed(2)} OVERCHARGE (${sign}${Math.abs(diffPct).toFixed(
          1
        )}% VS SHELF TAG)`
      : `${sign}$${Math.abs(diffAmount).toFixed(2)} PRICE JUMP (${sign}${Math.abs(diffPct).toFixed(
          1
        )}% VS PRIOR LOG)`;
    ctx.fillText(deltaLabel, 92, deltaY + 46);
  } else {
    ctx.fillStyle = '#122824';
    ctx.fillRect(64, deltaY, W - 128, 90);
    ctx.fillStyle = '#d4e6e1';
    ctx.font = '700 28px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('LOGGED TO PUBLIC GROCERY PRICE LEDGER', 92, deltaY + 46);
  }

  // Clean Watermark Footer
  ctx.fillStyle = '#122824';
  ctx.fillRect(24, H - 140, W - 48, 116);
  ctx.fillStyle = '#34d399';
  ctx.font = '800 28px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('PriceWatch · Receipt & Shelf-Tag Ledger', 64, H - 94);
  ctx.fillStyle = '#8bb3aa';
  ctx.font = '500 22px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Crowdsourced Price Transparency · Verify Your Register Total', 64, H - 52);

  return canvas;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      lineCount++;
      if (lineCount >= maxLines) return currentY + lineHeight;
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function formatReadableTimestamp(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatShortDate(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 10);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
