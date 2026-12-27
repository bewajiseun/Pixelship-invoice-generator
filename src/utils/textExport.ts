import type { BusinessProfile, CalculationResult, InvoiceDocument } from '../types';
import { formatNGN, formatNumberCompact, parseNumericInput } from './calculations';
import { formatDisplayDate } from './storage';

/**
 * Formats an invoice or quote as clean plain text for WhatsApp or email.
 */
export function formatDocumentAsPlainText(
  profile: BusinessProfile,
  doc: InvoiceDocument,
  calc: CalculationResult,
): string {
  const title = doc.type === 'invoice' ? 'INVOICE' : 'QUOTE';
  const secondaryLabel = doc.type === 'invoice' ? 'Due date' : 'Valid until';
  const lines: string[] = [];

  lines.push(`${title} ${doc.number}`);
  if (profile.name) lines.push(profile.name);
  if (profile.address) lines.push(profile.address);
  const contactParts = [profile.phone, profile.email].filter(Boolean);
  if (contactParts.length > 0) lines.push(contactParts.join(' | '));
  const regParts = [
    profile.rcNumber ? `RC: ${profile.rcNumber}` : '',
    profile.tin ? `TIN: ${profile.tin}` : '',
  ].filter(Boolean);
  if (regParts.length > 0) lines.push(regParts.join(' | '));

  lines.push('');
  lines.push(`Issue date: ${formatDisplayDate(doc.issueDate)}`);
  if (doc.secondaryDate) lines.push(`${secondaryLabel}: ${formatDisplayDate(doc.secondaryDate)}`);
  if (doc.convertedFromQuoteNumber) {
    lines.push(`Reference quote: ${doc.convertedFromQuoteNumber}`);
  }

  lines.push('');
  lines.push(doc.type === 'invoice' ? 'BILL TO:' : 'PREPARED FOR:');
  if (doc.customer.name) lines.push(doc.customer.name);
  if (doc.customer.company) lines.push(doc.customer.company);
  if (doc.customer.address) lines.push(doc.customer.address);
  const custContacts = [doc.customer.phone, doc.customer.email].filter(Boolean);
  if (custContacts.length > 0) lines.push(custContacts.join(' | '));

  lines.push('');
  lines.push('ITEMS:');
  doc.items.forEach((item, index) => {
    const row = calc.lines[index];
    const qty = row ? formatNumberCompact(row.quantity) : item.quantity;
    const price = row ? formatNGN(row.unitPrice) : item.unitPrice;
    const total = row ? formatNGN(row.lineTotal) : 'NGN 0.00';
    lines.push(`${index + 1}. ${item.description || 'Item'} — ${qty} x ${price} = ${total}`);
  });

  lines.push('');
  lines.push(`Subtotal: ${formatNGN(calc.subtotal)}`);
  if (calc.discountAmount > 0) {
    const discLabel =
      doc.discountType === 'percent'
        ? `Discount (${parseNumericInput(doc.discountValue)}%):`
        : 'Discount:';
    lines.push(`${discLabel} -${formatNGN(calc.discountAmount)}`);
    lines.push(`Taxable amount: ${formatNGN(calc.taxableAmount)}`);
  }
  lines.push(doc.vatEnabled ? `VAT (7.5%): ${formatNGN(calc.vatAmount)}` : 'VAT (7.5%): Not applied (NGN 0.00)');
  lines.push(`GRAND TOTAL: ${formatNGN(calc.grandTotal)}`);
  lines.push(`Amount in words: ${calc.amountInWords}`);

  if (profile.bankName || profile.accountName || profile.accountNumber) {
    lines.push('');
    lines.push('PAYMENT DETAILS:');
    if (profile.bankName) lines.push(`Bank: ${profile.bankName}`);
    if (profile.accountName) lines.push(`Account name: ${profile.accountName}`);
    if (profile.accountNumber) lines.push(`Account number: ${profile.accountNumber}`);
  }

  if (doc.paymentTerms.trim()) {
    lines.push('');
    lines.push(`Payment terms: ${doc.paymentTerms.trim()}`);
  }

  if (doc.notes.trim()) {
    lines.push('');
    lines.push(`Notes: ${doc.notes.trim()}`);
  }

  if (profile.footerNote.trim()) {
    lines.push('');
    lines.push(profile.footerNote.trim());
  }

  return lines.join('\n');
}

/**
 * Copy text to clipboard with graceful fallback inside restricted iframes.
 */
export async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    area.style.top = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
