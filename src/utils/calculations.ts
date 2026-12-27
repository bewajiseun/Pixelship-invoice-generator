import type { CalculationResult, InvoiceDocument } from '../types';

export const VAT_RATE = 7.5;

/**
 * Decimal-safe half-up rounding to 2 decimal places.
 * Uses Number.EPSILON compensation so exact halves like 6946.875 and 99571.875
 * consistently round up to 6946.88 and 99571.88.
 */
export function roundHalfUp(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  const sign = value < 0 ? -1 : 1;
  const absScaled = Math.abs(value) * factor;
  // Add a tiny epsilon relative to scale to guard against IEEE-754 representation like 1.005 * 100 = 100.49999999999999
  const rounded = Math.floor(absScaled + 0.5 + 1e-9);
  return (sign * rounded) / factor;
}

/** Strict numeric parser allowing empty string -> NaN. Rejects non-finite strings. */
export function parseNumericInput(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim();
  if (cleaned === '') return Number.NaN;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : Number.NaN;
}

/**
 * Format an NGN figure with 2 decimal places and thousands separators.
 * Note: Always computes from full-precision values rounded half-up for display.
 */
export function formatNGN(value: number, withPrefix = true): string {
  const safe = Number.isFinite(value) ? roundHalfUp(value, 2) : 0;
  const absVal = Math.abs(safe);
  const [intPart, decPart] = absVal.toFixed(2).split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = safe < 0 ? '-' : '';
  return withPrefix ? `${sign}NGN ${formattedInt}.${decPart}` : `${sign}${formattedInt}.${decPart}`;
}

export function formatNumberCompact(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (Number.isInteger(value)) return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const trimmed = value.toFixed(4).replace(/\.?0+$/, '');
  const [intPart, decPart] = trimmed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart ? `${formattedInt}.${decPart}` : formattedInt;
}

const ONES = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];

const TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
];

const SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function convertBelowHundred(n: number): string {
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one === 0 ? TENS[ten] : `${TENS[ten]}-${ONES[one]}`;
}

function convertBelowThousand(n: number): string {
  const hundreds = Math.floor(n / 100);
  const remainder = n % 100;
  if (hundreds === 0) return convertBelowHundred(remainder);
  if (remainder === 0) return `${ONES[hundreds]} hundred`;
  return `${ONES[hundreds]} hundred and ${convertBelowHundred(remainder)}`;
}

function integerToWords(n: number): string {
  if (n === 0) return 'zero';
  const chunks: number[] = [];
  let remaining = Math.floor(Math.abs(n));
  while (remaining > 0) {
    chunks.push(remaining % 1000);
    remaining = Math.floor(remaining / 1000);
  }

  const parts: { value: number; text: string }[] = [];
  for (let i = chunks.length - 1; i >= 0; i--) {
    const val = chunks[i];
    if (val === 0) continue;
    const chunkWords = convertBelowThousand(val);
    const scale = SCALES[i];
    parts.push({
      value: val,
      text: scale ? `${chunkWords} ${scale}` : chunkWords,
    });
  }

  if (parts.length === 1) return parts[0].text;

  // British / Nigerian style: use "and" before a final chunk below 100
  const last = parts[parts.length - 1];
  if (last.value < 100) {
    const head = parts.slice(0, -1).map((p) => p.text).join(', ');
    return `${head} and ${last.text}`;
  }
  return parts.map((p) => p.text).join(', ');
}

/**
 * Convert an NGN amount to words following Nigerian English convention.
 * Example: 74642.86 -> "Seventy-four thousand, six hundred and forty-two naira, eighty-six kobo only"
 */
export function amountToNairaWords(rawAmount: number): string {
  if (!Number.isFinite(rawAmount) || rawAmount < 0) {
    return 'Invalid amount';
  }
  const rounded = roundHalfUp(rawAmount, 2);
  const totalKobo = Math.round(rounded * 100);
  const naira = Math.floor(totalKobo / 100);
  const kobo = totalKobo % 100;

  let result = `${integerToWords(naira)} naira`;
  if (kobo > 0) {
    result += `, ${convertBelowHundred(kobo)} kobo`;
  }
  result += ' only';
  return result.charAt(0).toUpperCase() + result.slice(1);
}

/**
 * Calculate all document figures at full precision before rounding half-up for display.
 * Invalid/negative entries are ignored in the running total (and flagged by the validation engine)
 * so totals never display misleading negative sums while editing.
 */
export function calculateDocumentTotals(doc: InvoiceDocument): CalculationResult {
  const lines = doc.items.map((item) => {
    const qty = parseNumericInput(item.quantity);
    const price = parseNumericInput(item.unitPrice);
    const valid =
      Number.isFinite(qty) &&
      qty >= 0 &&
      Number.isFinite(price) &&
      price >= 0;
    const lineTotal = valid ? qty * price : 0;
    return {
      id: item.id,
      quantity: Number.isFinite(qty) ? qty : 0,
      unitPrice: Number.isFinite(price) ? price : 0,
      lineTotal,
      valid,
    };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);

  const rawDiscount = parseNumericInput(doc.discountValue);
  let discountAmount = 0;
  if (Number.isFinite(rawDiscount) && rawDiscount >= 0) {
    if (doc.discountType === 'percent') {
      if (rawDiscount <= 100) {
        discountAmount = (subtotal * rawDiscount) / 100;
      }
    } else if (rawDiscount <= subtotal) {
      discountAmount = rawDiscount;
    }
  }

  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const vatAmount = doc.vatEnabled ? (taxableAmount * VAT_RATE) / 100 : 0;
  const grandTotal = taxableAmount + vatAmount;

  const displaySubtotal = roundHalfUp(subtotal, 2);
  const displayDiscountAmount = roundHalfUp(discountAmount, 2);
  const displayTaxableAmount = roundHalfUp(taxableAmount, 2);
  const displayVatAmount = roundHalfUp(vatAmount, 2);
  const displayGrandTotal = roundHalfUp(grandTotal, 2);

  return {
    lines,
    subtotal,
    discountAmount,
    taxableAmount,
    vatAmount,
    grandTotal,
    displaySubtotal,
    displayDiscountAmount,
    displayTaxableAmount,
    displayVatAmount,
    displayGrandTotal,
    amountInWords: amountToNairaWords(displayGrandTotal),
  };
}

/**
 * Normalize a hex colour string (#RGB, RGB, #RRGGBB, RRGGBB) to uppercase #RRGGBB.
 * Returns null if invalid.
 */
export function normalizeHexColor(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

/**
 * Determine whether white or dark ink provides higher contrast on a given hex colour.
 */
export function getReadableTextColor(hex: string): '#FFFFFF' | '#0F172A' {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return '#FFFFFF';
  const clean = normalized.slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.45 ? '#0F172A' : '#FFFFFF';
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return [4, 120, 87];
  const clean = normalized.slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}
