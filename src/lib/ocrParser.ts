import { createWorker, OEM, PSM } from 'tesseract.js';
import type { OcrProgress, ReceiptLineItem } from '../types';

export type OcrPageSegMode = 'receipt_block' | 'receipt_column' | 'sparse_esl' | 'auto';

export interface OcrTuningOptions {
  pageSegMode: OcrPageSegMode;
  whitelistEnabled: boolean;
  preserveSpaces: boolean;
  dpi: number;
  customLangPath?: string;
}

export const DEFAULT_OCR_TUNING: OcrTuningOptions = {
  pageSegMode: 'receipt_block',
  whitelistEnabled: true,
  preserveSpaces: true,
  dpi: 300,
};

export interface ParsedReceiptData {
  rawText: string;
  confidence: number;
  storeChain: string;
  cityState: string;
  purchasedAt?: string;
  items: ReceiptLineItem[];
}

const RECEIPT_CHAR_WHITELIST =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.$/*-:#@%,()'&+ ";

const KNOWN_CHAINS: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\bWAL[-\s]?MART\b/i, canonical: 'Walmart' },
  { pattern: /\bTARGET\b/i, canonical: 'Target' },
  { pattern: /\bKROGER\b/i, canonical: 'Kroger' },
  { pattern: /\bSAFEWAY\b/i, canonical: 'Safeway' },
  { pattern: /\bALBERTSONS\b/i, canonical: 'Albertsons' },
  { pattern: /\bTRADER\s*JOE'?S?\b/i, canonical: "Trader Joe's" },
  { pattern: /\bWHOLE\s*FOODS\b/i, canonical: 'Whole Foods Market' },
  { pattern: /\bALDI\b/i, canonical: 'ALDI' },
  { pattern: /\bPUBLIX\b/i, canonical: 'Publix' },
  { pattern: /\bH-?E-?B\b/i, canonical: 'H-E-B' },
  { pattern: /\bWEGMANS\b/i, canonical: 'Wegmans' },
  { pattern: /\bCOSTCO\b/i, canonical: 'Costco' },
  { pattern: /\bSPROUTS\b/i, canonical: 'Sprouts Farmers Market' },
  { pattern: /\bMEIJER\b/i, canonical: 'Meijer' },
  { pattern: /\bFRY'?S\b/i, canonical: "Fry's Food" },
  { pattern: /\bRALPHS\b/i, canonical: 'Ralphs' },
  { pattern: /\bKING\s*SOOPERS\b/i, canonical: 'King Soopers' },
  { pattern: /\bFOOD\s*LION\b/i, canonical: 'Food Lion' },
  { pattern: /\bWINCO\b/i, canonical: 'WinCo Foods' },
  { pattern: /\bFRED\s*MEYER\b/i, canonical: 'Fred Meyer' },
  { pattern: /\bSMITH'?S\b/i, canonical: "Smith's" },
  { pattern: /\bHY-?VEE\b/i, canonical: 'Hy-Vee' },
  { pattern: /\bGIANT\s*EAGLE\b/i, canonical: 'Giant Eagle' },
  { pattern: /\bGIANT\b/i, canonical: 'Giant' },
  { pattern: /\bSHOPRITE\b/i, canonical: 'ShopRite' },
  { pattern: /\bLIDL\b/i, canonical: 'Lidl' },
  { pattern: /\bPAVILIONS\b/i, canonical: 'Pavilions' },
  { pattern: /\bJEWEL[-\s]?OSCO\b/i, canonical: 'Jewel-Osco' },
  { pattern: /\bACME\b/i, canonical: 'ACME' },
  { pattern: /\bSHAW'?S\b/i, canonical: "Shaw's" },
  { pattern: /\bWEIS\b/i, canonical: 'Weis Markets' },
  { pattern: /\bCVS\b/i, canonical: 'CVS' },
  { pattern: /\bWALGREENS\b/i, canonical: 'Walgreens' },
];

const IGNORE_LINE_KEYWORDS =
  /\b(SUBTOTAL|SUB-TOTAL|TAX|SALES\s*TAX|TOTAL|BALANCE|AMOUNT\s*DUE|CHANGE|CASH|VISA|MASTERCARD|AMEX|DISCOVER|DEBIT|CREDIT|EBT|SNAP|CARD|SAVINGS|YOU\s*SAVED|DISCOUNT|COUPON|VOID|TENDER|TEND|AUTH|APPROVAL|REF#|TERMINAL|STORE\s*#|CASHIER|LOYALTY|ITEMS\s*SOLD)\b/i;

const US_STATE_CODES =
  'AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC';

function mapPsm(mode: OcrPageSegMode): PSM {
  switch (mode) {
    case 'receipt_block':
      return PSM.SINGLE_BLOCK;
    case 'receipt_column':
      return PSM.SINGLE_COLUMN;
    case 'sparse_esl':
      return PSM.SPARSE_TEXT;
    case 'auto':
    default:
      return PSM.AUTO;
  }
}

export async function runReceiptOcr(
  canvas: HTMLCanvasElement,
  onProgress: (p: OcrProgress) => void,
  tuning: OcrTuningOptions = DEFAULT_OCR_TUNING
): Promise<ParsedReceiptData> {
  onProgress({ status: 'Initializing OCR engine…', progress: 0.05 });

  const workerOptions: {
    logger: (m: { status: string; progress: number }) => void;
    langPath?: string;
  } = {
    logger: (m) => {
      if (typeof m.progress === 'number') {
        onProgress({
          status: m.status || 'Recognizing text…',
          progress: m.progress,
        });
      }
    },
  };

  const trimmedLangPath = tuning.customLangPath?.trim();
  if (trimmedLangPath) {
    workerOptions.langPath = trimmedLangPath.replace(/\/+$/, '');
  }

  const worker = await createWorker('eng', OEM.LSTM_ONLY, workerOptions);

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: mapPsm(tuning.pageSegMode),
      preserve_interword_spaces: tuning.preserveSpaces ? '1' : '0',
      user_defined_dpi: String(tuning.dpi || 300),
      tessedit_char_whitelist: tuning.whitelistEnabled ? RECEIPT_CHAR_WHITELIST : '',
    });

    const result = await worker.recognize(canvas);
    const rawText = result.data.text || '';
    const confidence = Number.isFinite(result.data.confidence)
      ? Math.round(result.data.confidence)
      : 0;

    return parseReceiptText(rawText, confidence);
  } finally {
    await worker.terminate();
  }
}

/**
 * Fixes common thermal dot-matrix OCR confusions near trailing prices,
 * e.g. "S6.49" -> "$6.49", "6.O9" -> "6.09", "6,49" -> "6.49".
 */
function normalizeOcrLineForPrice(line: string): string {
  return line
    .replace(/\s+[S$]\s*(\d{1,3}[.,]\d{2})(\s*[A-Za-z*]{0,2})$/, ' $$$1$2')
    .replace(/(\d)[.,]([Oo])(\d)(\s*[A-Za-z*]{0,2})$/, '$1.0$3$4')
    .replace(/(\d)[.,](\d)([Oo])(\s*[A-Za-z*]{0,2})$/, '$1.$20$4');
}

export function parseReceiptText(rawText: string, confidence = 0): ParsedReceiptData {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // 1. Detect Store Chain
  let storeChain = '';
  for (const line of lines.slice(0, 10)) {
    for (const entry of KNOWN_CHAINS) {
      if (entry.pattern.test(line)) {
        storeChain = entry.canonical;
        break;
      }
    }
    if (storeChain) break;
  }
  if (!storeChain && lines.length > 0) {
    const headerCandidate = lines
      .slice(0, 4)
      .find((l) => /[A-Za-z]{3,}/.test(l) && !/\d{2}\/\d{2}/.test(l));
    if (headerCandidate) {
      storeChain = headerCandidate.replace(/[^A-Za-z0-9 '&-]/g, '').trim().slice(0, 40);
    }
  }

  // 2. Detect City, State
  let cityState = '';
  const cityStateRegex = new RegExp(
    `\\b([A-Za-z][A-Za-z\\s.'-]{1,22}),?\\s+(${US_STATE_CODES})\\b(?:\\s+\\d{5})?`,
    'i'
  );
  for (const line of lines.slice(0, 12)) {
    const match = line.match(cityStateRegex);
    if (match) {
      const city = match[1]
        .replace(/^\d+\s+/, '')
        .trim()
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const st = match[2].toUpperCase();
      cityState = `${city}, ${st}`;
      break;
    }
  }

  // 3. Detect Date & Time
  const purchasedAt = extractDateTimeFromLines(lines);

  // 4. Parse line items matching [ITEM DESCRIPTION] ... [PRICE] + multi-line QTY/UPC patterns
  const items: ReceiptLineItem[] = [];
  const priceLineRegex =
    /^(.{2,}?)\s+\$?\s*(-?\d{1,4}[.,]\d{2})\s*(?:[A-Za-z]{1,2}\*?)?$/;
  const qtyContinuationRegex =
    /^(?:(\d{8,14})\s+)?\d+\s*[@xX]\s*\$?\d+[.,]\d{2}\s+\$?\s*(\d{1,4}[.,]\d{2})\s*(?:[A-Za-z]{1,2}\*?)?$/;
  const upcRegex = /\b(\d{8,14})\b/;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    if (IGNORE_LINE_KEYWORDS.test(rawLine)) continue;

    const line = normalizeOcrLineForPrice(rawLine);

    // Handle 2-line items where line i is description and line i+1 is "2 @ 1.99  3.98"
    if (i + 1 < lines.length) {
      const nextNorm = normalizeOcrLineForPrice(lines[i + 1]);
      const qtyMatch = nextNorm.match(qtyContinuationRegex);
      if (qtyMatch && /[A-Za-z]{2,}/.test(line) && !priceLineRegex.test(line)) {
        const priceNum = Number.parseFloat(qtyMatch[2].replace(',', '.'));
        if (Number.isFinite(priceNum) && priceNum > 0 && priceNum <= 999.99) {
          let desc = line;
          let upc = qtyMatch[1];
          const inlineUpc = desc.match(upcRegex);
          if (inlineUpc) {
            upc = upc || inlineUpc[1];
            desc = desc.replace(inlineUpc[1], '').trim();
          }
          const cleanedName = desc
            .replace(/^[^A-Za-z0-9]+/, '')
            .replace(/\s{2,}/g, ' ')
            .trim();
          if (cleanedName.length >= 2) {
            items.push({
              id: crypto.randomUUID(),
              name: cleanedName,
              upc,
              chargedPrice: Number(priceNum.toFixed(2)),
              shelfMismatch: false,
            });
            i += 1;
            continue;
          }
        }
      }
    }

    const match = line.match(priceLineRegex);
    if (!match) continue;

    let rawDesc = match[1].trim();
    const priceNum = Number.parseFloat(match[2].replace(',', '.'));
    if (!Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 999.99) continue;

    if (/^\d+\s*[@xX]\s*\d/.test(rawDesc)) continue;

    let upc: string | undefined;
    const upcMatch = rawDesc.match(upcRegex);
    if (upcMatch) {
      upc = upcMatch[1];
      rawDesc = rawDesc.replace(upcMatch[1], '').trim();
    } else if (i > 0 && /^\d{8,14}$/.test(lines[i - 1].replace(/\s+/g, ''))) {
      upc = lines[i - 1].replace(/\s+/g, '');
    }

    const cleanedName = rawDesc
      .replace(/^[^A-Za-z0-9]+/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (cleanedName.length < 2 || !/[A-Za-z]/.test(cleanedName)) continue;

    items.push({
      id: crypto.randomUUID(),
      name: cleanedName,
      upc,
      chargedPrice: Number(priceNum.toFixed(2)),
      shelfMismatch: false,
    });
  }

  return {
    rawText,
    confidence,
    storeChain,
    cityState,
    purchasedAt,
    items,
  };
}

function extractDateTimeFromLines(lines: string[]): string | undefined {
  let datePart: string | undefined;
  let timePart = '12:00';

  const usDateRe = /\b(0?[1-9]|1[0-2])[/-](0?[1-9]|[12]\d|3[01])[/-](20\d{2}|\d{2})\b/;
  const isoDateRe = /\b(20\d{2})[/-](0?[1-9]|1[0-2])[/-](0?[1-9]|[12]\d|3[01])\b/;
  const timeRe = /\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*(AM|PM)?\b/i;

  for (const line of lines) {
    if (!datePart) {
      const iso = line.match(isoDateRe);
      if (iso) {
        datePart = `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
      } else {
        const us = line.match(usDateRe);
        if (us) {
          const year = us[3].length === 2 ? `20${us[3]}` : us[3];
          datePart = `${year}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
        }
      }
    }

    const tm = line.match(timeRe);
    if (tm) {
      let hr = Number.parseInt(tm[1], 10);
      const min = tm[2];
      const ampm = tm[3]?.toUpperCase();
      if (ampm === 'PM' && hr < 12) hr += 12;
      if (ampm === 'AM' && hr === 12) hr = 0;
      timePart = `${String(hr).padStart(2, '0')}:${min}`;
    }
  }

  return datePart ? `${datePart}T${timePart}` : undefined;
}
