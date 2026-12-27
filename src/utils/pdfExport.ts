import { jsPDF } from 'jspdf';
import type { BusinessProfile, CalculationResult, InvoiceDocument } from '../types';
import {
  formatNGN,
  formatNumberCompact,
  getReadableTextColor,
  hexToRgb,
  normalizeHexColor,
  parseNumericInput,
} from './calculations';
import { rasterizeLogoForPdf } from './image';
import { formatDisplayDate } from './storage';

const PAGE_W = 210; // A4 width mm
const PAGE_H = 297; // A4 height mm

function sanitizeFilePart(input: string): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
}

/**
 * Generates and downloads a pure client-side vector A4 PDF matching the active
 * template (Classic, Modern, Minimal) with zero external API calls.
 */
export async function exportDocumentPdf(
  profile: BusinessProfile,
  doc: InvoiceDocument,
  calc: CalculationResult,
): Promise<string> {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const accentHex = normalizeHexColor(profile.accentColor) ?? '#047857';
  const [ar, ag, ab] = hexToRgb(accentHex);
  const accentTextHex = getReadableTextColor(accentHex);
  const [atr, atg, atb] = hexToRgb(accentTextHex);

  const docTitle = doc.type === 'invoice' ? 'INVOICE' : 'QUOTE';
  const secondaryLabel = doc.type === 'invoice' ? 'Due date' : 'Valid until';
  const billToLabel = doc.type === 'invoice' ? 'BILL TO' : 'PREPARED FOR';

  const logoAsset = profile.logoDataUrl
    ? await rasterizeLogoForPdf(profile.logoDataUrl)
    : null;

  const margin = doc.template === 'minimal' ? 18 : 15;
  const contentW = PAGE_W - margin * 2;
  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > PAGE_H - 22) {
      pdf.addPage();
      y = 18;
    }
  };

  // --- HEADER PER TEMPLATE ---
  if (doc.template === 'modern') {
    const bandH = 44;
    pdf.setFillColor(ar, ag, ab);
    pdf.rect(0, 0, PAGE_W, bandH, 'F');

    let leftX = margin;
    if (logoAsset) {
      const boxH = 19;
      const boxW = Math.min(34, (logoAsset.width / logoAsset.height) * boxH + 4);
      pdf.setFillColor(255, 255, 255);
      pdf.roundedRect(margin, 11, boxW, boxH, 1.5, 1.5, 'F');
      const imgW = boxW - 4;
      const imgH = (logoAsset.height / logoAsset.width) * imgW;
      const drawH = Math.min(boxH - 4, imgH);
      const drawW = (logoAsset.width / logoAsset.height) * drawH;
      pdf.addImage(
        logoAsset.pngDataUrl,
        'PNG',
        margin + (boxW - drawW) / 2,
        11 + (boxH - drawH) / 2,
        drawW,
        drawH,
      );
      leftX = margin + boxW + 5;
    }

    pdf.setTextColor(atr, atg, atb);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text(profile.name || 'Your Business Name', leftX, 16);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    let infoY = 21.5;
    const maxBizW = PAGE_W - leftX - 62;
    if (profile.address) {
      const addrLines = pdf.splitTextToSize(profile.address, maxBizW) as string[];
      pdf.text(addrLines.slice(0, 2), leftX, infoY);
      infoY += addrLines.slice(0, 2).length * 3.8;
    }
    const contact = [profile.phone, profile.email].filter(Boolean).join('  |  ');
    if (contact) {
      pdf.text(contact, leftX, infoY);
      infoY += 3.8;
    }
    const reg = [
      profile.rcNumber ? `RC: ${profile.rcNumber}` : '',
      profile.tin ? `TIN: ${profile.tin}` : '',
    ]
      .filter(Boolean)
      .join('  |  ');
    if (reg) {
      pdf.text(reg, leftX, infoY);
    }

    // Right side document title
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(22);
    pdf.text(docTitle, PAGE_W - margin, 18, { align: 'right' });
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(11);
    pdf.text(doc.number, PAGE_W - margin, 25, { align: 'right' });
    if (doc.isSample || profile.isSample) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.text('Sample preview', PAGE_W - margin, 31, { align: 'right' });
    }

    // Metadata strip
    pdf.setFillColor(248, 250, 252);
    pdf.rect(0, bandH, PAGE_W, 30, 'F');
    pdf.setDrawColor(226, 232, 240);
    pdf.line(0, bandH + 30, PAGE_W, bandH + 30);

    y = bandH + 8;
    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text(billToLabel, margin, y);

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.text(doc.customer.name || 'Customer Name', margin, y + 5);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    let cy = y + 9.5;
    if (doc.customer.company) {
      pdf.text(doc.customer.company, margin, cy);
      cy += 3.8;
    }
    const custAddr = [doc.customer.address, [doc.customer.phone, doc.customer.email].filter(Boolean).join(' | ')]
      .filter(Boolean)
      .join(' — ');
    if (custAddr) {
      const lines = pdf.splitTextToSize(custAddr, 105) as string[];
      pdf.setTextColor(71, 85, 105);
      pdf.text(lines.slice(0, 2), margin, cy);
    }

    // Dates on right
    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text('ISSUE DATE', PAGE_W - margin - 46, y, { align: 'right' });
    pdf.text(secondaryLabel.toUpperCase(), PAGE_W - margin, y, { align: 'right' });

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.text(formatDisplayDate(doc.issueDate), PAGE_W - margin - 46, y + 5.5, { align: 'right' });
    pdf.text(formatDisplayDate(doc.secondaryDate), PAGE_W - margin, y + 5.5, { align: 'right' });

    if (doc.convertedFromQuoteNumber) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`Converted from quote ${doc.convertedFromQuoteNumber}`, PAGE_W - margin, y + 13, {
        align: 'right',
      });
    }

    y = bandH + 40;
  } else if (doc.template === 'classic') {
    let headerBottomY = y;
    if (logoAsset) {
      const maxW = 48;
      const maxH = 17;
      const ratio = logoAsset.width / logoAsset.height;
      let drawW = maxW;
      let drawH = drawW / ratio;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = drawH * ratio;
      }
      pdf.addImage(logoAsset.pngDataUrl, 'PNG', margin, y, drawW, drawH);
      headerBottomY = y + drawH + 4;
    }

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15);
    pdf.text(profile.name || 'Your Business Name', margin, headerBottomY + 4);
    let infoY = headerBottomY + 9;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(71, 85, 105);
    if (profile.address) {
      const lines = pdf.splitTextToSize(profile.address, 100) as string[];
      pdf.text(lines, margin, infoY);
      infoY += lines.length * 4;
    }
    const contact = [profile.phone, profile.email].filter(Boolean).join('  |  ');
    if (contact) {
      pdf.text(contact, margin, infoY);
      infoY += 4;
    }
    const reg = [
      profile.rcNumber ? `RC: ${profile.rcNumber}` : '',
      profile.tin ? `TIN: ${profile.tin}` : '',
    ]
      .filter(Boolean)
      .join('  |  ');
    if (reg) {
      pdf.setFont('courier', 'normal');
      pdf.setFontSize(8);
      pdf.text(reg, margin, infoY);
      infoY += 4;
    }

    // Right title
    pdf.setTextColor(ar, ag, ab);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(23);
    pdf.text(docTitle, PAGE_W - margin, y + 8, { align: 'right' });
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(11);
    pdf.text(doc.number, PAGE_W - margin, y + 15, { align: 'right' });
    if (doc.convertedFromQuoteNumber) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`From quote ${doc.convertedFromQuoteNumber}`, PAGE_W - margin, y + 20.5, {
        align: 'right',
      });
    }
    if (doc.isSample || profile.isSample) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(180, 83, 9);
      pdf.text('Sample preview', PAGE_W - margin, y + 25.5, { align: 'right' });
    }

    y = Math.max(infoY + 4, y + 32);
    pdf.setDrawColor(ar, ag, ab);
    pdf.setLineWidth(0.7);
    pdf.line(margin, y, PAGE_W - margin, y);
    y += 8;

    // Customer & meta grid
    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.text(billToLabel, margin, y);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.text(doc.customer.name || 'Customer Name', margin, y + 5.5);
    let cy = y + 10;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    if (doc.customer.company) {
      pdf.text(doc.customer.company, margin, cy);
      cy += 4;
    }
    pdf.setTextColor(71, 85, 105);
    if (doc.customer.address) {
      const lines = pdf.splitTextToSize(doc.customer.address, 95) as string[];
      pdf.text(lines, margin, cy);
      cy += lines.length * 3.8;
    }
    if (doc.customer.phone) {
      pdf.text(doc.customer.phone, margin, cy);
      cy += 3.8;
    }
    if (doc.customer.email) {
      pdf.text(doc.customer.email, margin, cy);
      cy += 3.8;
    }

    const metaX = PAGE_W - margin - 68;
    pdf.setFontSize(8.5);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);

    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'normal');
    pdf.text('Issue date', metaX, y + 4);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.text(formatDisplayDate(doc.issueDate), PAGE_W - margin, y + 4, { align: 'right' });
    pdf.line(metaX, y + 6.5, PAGE_W - margin, y + 6.5);

    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'normal');
    pdf.text(secondaryLabel, metaX, y + 11.5);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.text(formatDisplayDate(doc.secondaryDate), PAGE_W - margin, y + 11.5, { align: 'right' });
    pdf.line(metaX, y + 14, PAGE_W - margin, y + 14);

    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'normal');
    pdf.text('Currency', metaX, y + 19);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('courier', 'bold');
    pdf.text('NGN', PAGE_W - margin, y + 19, { align: 'right' });

    y = Math.max(cy, y + 23) + 6;
    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y, PAGE_W - margin, y);
    y += 7;
  } else {
    // MINIMAL
    let leftY = y;
    if (logoAsset) {
      const maxW = 42;
      const maxH = 14;
      const ratio = logoAsset.width / logoAsset.height;
      let drawW = maxW;
      let drawH = drawW / ratio;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = drawH * ratio;
      }
      pdf.addImage(logoAsset.pngDataUrl, 'PNG', margin, leftY, drawW, drawH);
      leftY += drawH + 4;
    }

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text(profile.name || 'Your Business Name', margin, leftY + 4);
    leftY += 8.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.2);
    pdf.setTextColor(71, 85, 105);
    if (profile.address) {
      const lines = pdf.splitTextToSize(profile.address, 95) as string[];
      pdf.text(lines, margin, leftY);
      leftY += lines.length * 3.8;
    }
    const contact = [profile.phone, profile.email].filter(Boolean).join('  ·  ');
    if (contact) {
      pdf.text(contact, margin, leftY);
      leftY += 3.8;
    }
    const reg = [
      profile.rcNumber ? `RC ${profile.rcNumber}` : '',
      profile.tin ? `TIN ${profile.tin}` : '',
    ]
      .filter(Boolean)
      .join('  ·  ');
    if (reg) {
      pdf.setFont('courier', 'normal');
      pdf.setFontSize(7.8);
      pdf.text(reg, margin, leftY);
      leftY += 4;
    }

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.text(docTitle, PAGE_W - margin, y + 4, { align: 'right' });
    pdf.setTextColor(ar, ag, ab);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(13);
    pdf.text(doc.number, PAGE_W - margin, y + 10.5, { align: 'right' });

    pdf.setTextColor(71, 85, 105);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.2);
    pdf.text(`Issued ${formatDisplayDate(doc.issueDate)}`, PAGE_W - margin, y + 19, { align: 'right' });
    pdf.text(`${secondaryLabel} ${formatDisplayDate(doc.secondaryDate)}`, PAGE_W - margin, y + 23.5, {
      align: 'right',
    });

    y = Math.max(leftY + 4, y + 29);
    pdf.setDrawColor(ar, ag, ab);
    pdf.setLineWidth(0.6);
    pdf.line(margin, y, PAGE_W - margin, y);
    y += 8;

    pdf.setTextColor(100, 116, 139);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    pdf.text(billToLabel === 'BILL TO' ? 'Bill to' : 'Prepared for', margin, y);
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.text(doc.customer.name || 'Customer Name', margin, y + 5.2);
    let cy = y + 9.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    if (doc.customer.company) {
      pdf.text(doc.customer.company, margin, cy);
      cy += 3.8;
    }
    pdf.setTextColor(71, 85, 105);
    if (doc.customer.address) {
      const lines = pdf.splitTextToSize(doc.customer.address, 100) as string[];
      pdf.text(lines, margin, cy);
      cy += lines.length * 3.8;
    }
    const cc = [doc.customer.phone, doc.customer.email].filter(Boolean).join(' · ');
    if (cc) {
      pdf.text(cc, margin, cy);
      cy += 3.8;
    }
    if (doc.convertedFromQuoteNumber) {
      pdf.text(`Ref quote: ${doc.convertedFromQuoteNumber}`, PAGE_W - margin, y + 5, {
        align: 'right',
      });
    }
    y = cy + 6;
  }

  // --- LINE ITEMS TABLE ---
  const showRowIndex = doc.template === 'classic';
  const colIdxW = showRowIndex ? 11 : 0;
  const colQtyW = 19;
  const colRateW = 36;
  const colTotalW = 38;
  const colDescW = contentW - colIdxW - colQtyW - colRateW - colTotalW;

  const drawTableHeader = () => {
    const headerH = 9;
    if (doc.template === 'classic') {
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(148, 163, 184);
      pdf.setLineWidth(0.3);
      pdf.rect(margin, y, contentW, headerH, 'FD');
      pdf.line(margin + colIdxW, y, margin + colIdxW, y + headerH);
      pdf.line(margin + colIdxW + colDescW, y, margin + colIdxW + colDescW, y + headerH);
      pdf.line(
        margin + colIdxW + colDescW + colQtyW,
        y,
        margin + colIdxW + colDescW + colQtyW,
        y + headerH,
      );
      pdf.line(
        margin + colIdxW + colDescW + colQtyW + colRateW,
        y,
        margin + colIdxW + colDescW + colQtyW + colRateW,
        y + headerH,
      );
    } else if (doc.template === 'modern') {
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.5);
      pdf.line(margin, y + headerH, margin + contentW, y + headerH);
    } else {
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.35);
      pdf.line(margin, y + headerH, margin + contentW, y + headerH);
    }

    pdf.setTextColor(51, 65, 85);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    const ty = y + 5.8;
    if (showRowIndex) pdf.text('#', margin + 3, ty);
    pdf.text('Description', margin + colIdxW + 2.5, ty);
    pdf.text('Qty', margin + colIdxW + colDescW + colQtyW - 2.5, ty, { align: 'right' });
    pdf.text(
      'Unit Price (NGN)',
      margin + colIdxW + colDescW + colQtyW + colRateW - 2.5,
      ty,
      { align: 'right' },
    );
    pdf.text('Line Total (NGN)', margin + contentW - 2.5, ty, { align: 'right' });
    y += headerH;
  };

  drawTableHeader();

  doc.items.forEach((item, idx) => {
    const line = calc.lines[idx];
    pdf.setFont('helvetica', doc.template === 'modern' ? 'bold' : 'normal');
    pdf.setFontSize(8.8);
    const descLines = pdf.splitTextToSize(
      item.description || 'Untitled item',
      colDescW - 5,
    ) as string[];
    const rowH = Math.max(9.5, descLines.length * 4.4 + 4.8);

    if (y + rowH > PAGE_H - 36) {
      pdf.addPage();
      y = 18;
      drawTableHeader();
    }

    if (doc.template === 'classic') {
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.25);
      pdf.rect(margin, y, contentW, rowH, 'S');
      pdf.line(margin + colIdxW, y, margin + colIdxW, y + rowH);
      pdf.line(margin + colIdxW + colDescW, y, margin + colIdxW + colDescW, y + rowH);
      pdf.line(
        margin + colIdxW + colDescW + colQtyW,
        y,
        margin + colIdxW + colDescW + colQtyW,
        y + rowH,
      );
      pdf.line(
        margin + colIdxW + colDescW + colQtyW + colRateW,
        y,
        margin + colIdxW + colDescW + colQtyW + colRateW,
        y + rowH,
      );
    } else {
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.2);
      pdf.line(margin, y + rowH, margin + contentW, y + rowH);
    }

    const rowTextY = y + 5.8;
    pdf.setTextColor(15, 23, 42);
    if (showRowIndex) {
      pdf.setFont('courier', 'normal');
      pdf.setFontSize(8.2);
      pdf.setTextColor(100, 116, 139);
      pdf.text(String(idx + 1), margin + 3, rowTextY);
      pdf.setTextColor(15, 23, 42);
    }

    pdf.setFont('helvetica', doc.template === 'modern' ? 'bold' : 'normal');
    pdf.setFontSize(8.8);
    pdf.text(descLines, margin + colIdxW + 2.5, rowTextY);

    pdf.setFont('courier', 'normal');
    pdf.setFontSize(8.5);
    pdf.text(
      line?.valid ? formatNumberCompact(line.quantity) : '-',
      margin + colIdxW + colDescW + colQtyW - 2.5,
      rowTextY,
      { align: 'right' },
    );
    pdf.text(
      line?.valid ? formatNGN(line.unitPrice, false) : '-',
      margin + colIdxW + colDescW + colQtyW + colRateW - 2.5,
      rowTextY,
      { align: 'right' },
    );
    pdf.setFont('courier', 'bold');
    pdf.text(
      line?.valid ? formatNGN(line.lineTotal, false) : '0.00',
      margin + contentW - 2.5,
      rowTextY,
      { align: 'right' },
    );
    y += rowH;
  });

  // --- TOTALS SECTION ---
  const showDiscount = calc.discountAmount > 0;
  const neededTotalsH = (showDiscount ? 68 : 54) + 36;
  ensureSpace(neededTotalsH);
  y += 8;

  const totalsW = 78;
  const totalsX = PAGE_W - margin - totalsW;

  const drawTotalRow = (label: string, val: string, bold = false) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(bold ? 15 : 71, bold ? 23 : 85, bold ? 42 : 105);
    pdf.text(label, totalsX + 2, y);
    pdf.setFont('courier', bold ? 'bold' : 'normal');
    pdf.setTextColor(15, 23, 42);
    pdf.text(val, PAGE_W - margin - 2, y, { align: 'right' });
    y += 6;
  };

  drawTotalRow('Subtotal', formatNGN(calc.subtotal));
  if (showDiscount) {
    const discNum = parseNumericInput(doc.discountValue);
    const discLabel =
      doc.discountType === 'percent' && Number.isFinite(discNum)
        ? `Discount (${formatNumberCompact(discNum)}%)`
        : 'Discount';
    drawTotalRow(discLabel, `-${formatNGN(calc.discountAmount)}`);
    pdf.setDrawColor(226, 232, 240);
    pdf.line(totalsX, y - 4, PAGE_W - margin, y - 4);
    drawTotalRow('Taxable amount', formatNGN(calc.taxableAmount), true);
  }
  drawTotalRow(
    `VAT (7.5%)${doc.vatEnabled ? '' : ' - off'}`,
    formatNGN(calc.vatAmount),
  );

  y += 1;
  if (doc.template === 'modern') {
    pdf.setFillColor(ar, ag, ab);
    pdf.roundedRect(totalsX, y - 4.5, totalsW, 11, 1.2, 1.2, 'F');
    pdf.setTextColor(atr, atg, atb);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.text('Grand Total', totalsX + 3.5, y + 2.5);
    pdf.setFont('courier', 'bold');
    pdf.text(formatNGN(calc.grandTotal), PAGE_W - margin - 3.5, y + 2.5, { align: 'right' });
    y += 12;
  } else {
    pdf.setDrawColor(doc.template === 'classic' ? ar : 15, doc.template === 'classic' ? ag : 23, doc.template === 'classic' ? ab : 42);
    pdf.setLineWidth(doc.template === 'classic' ? 0.6 : 0.4);
    pdf.line(totalsX, y - 3.5, PAGE_W - margin, y - 3.5);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text('Grand Total', totalsX + 2, y + 2.5);
    pdf.setFont('courier', 'bold');
    if (doc.template === 'classic') pdf.setTextColor(ar, ag, ab);
    pdf.text(formatNGN(calc.grandTotal), PAGE_W - margin - 2, y + 2.5, { align: 'right' });
    if (doc.template === 'classic') {
      pdf.line(totalsX, y + 5.5, PAGE_W - margin, y + 5.5);
    }
    y += 12;
  }

  // --- AMOUNT IN WORDS ---
  const wordsLines = pdf.splitTextToSize(
    `Amount in words: ${calc.amountInWords}`,
    contentW - 8,
  ) as string[];
  const wordsH = wordsLines.length * 4.5 + 6;
  ensureSpace(wordsH + 6);
  if (doc.template === 'minimal') {
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);
    pdf.line(margin, y, PAGE_W - margin, y);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(51, 65, 85);
    pdf.text(wordsLines, margin, y + 5.5);
    y += wordsH + 4;
  } else {
    pdf.setFillColor(248, 250, 252);
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);
    pdf.rect(margin, y, contentW, wordsH, 'FD');
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(8.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(wordsLines, margin + 4, y + 5.8);
    y += wordsH + 8;
  }

  // --- PAYMENT DETAILS & TERMS ---
  const hasBank = Boolean(
    profile.bankName.trim() ||
      profile.accountName.trim() ||
      profile.accountNumber.trim(),
  );
  ensureSpace(34);

  const bankColW = hasBank ? contentW * 0.45 : 0;
  const termsX = hasBank ? margin + bankColW + 8 : margin;
  const termsW = hasBank ? contentW - bankColW - 8 : contentW;

  if (hasBank) {
    if (doc.template === 'classic') {
      pdf.setDrawColor(203, 213, 225);
      pdf.setLineWidth(0.3);
      pdf.rect(margin, y, bankColW, 27, 'S');
    }
    const bx = doc.template === 'classic' ? margin + 3.5 : margin;
    let by = doc.template === 'classic' ? y + 5.5 : y + 3;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    if (doc.template === 'modern') {
      pdf.setTextColor(ar, ag, ab);
    } else {
      pdf.setTextColor(100, 116, 139);
    }
    pdf.text('PAYMENT DETAILS', bx, by);
    by += 5;
    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(8.5);
    if (profile.bankName) {
      pdf.setFont('helvetica', 'bold');
      pdf.text(`Bank: ${profile.bankName}`, bx, by);
      by += 4.5;
    }
    if (profile.accountName) {
      pdf.setFont('helvetica', 'normal');
      pdf.text(`Name: ${profile.accountName}`, bx, by);
      by += 4.5;
    }
    if (profile.accountNumber) {
      pdf.setFont('courier', 'bold');
      pdf.text(`Acct: ${profile.accountNumber}`, bx, by);
      by += 4.5;
    }
  }

  let ty = y + (doc.template === 'classic' ? 4 : 3);
  if (doc.paymentTerms.trim()) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('PAYMENT TERMS', termsX, ty);
    ty += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.3);
    pdf.setTextColor(51, 65, 85);
    const termLines = pdf.splitTextToSize(doc.paymentTerms.trim(), termsW) as string[];
    pdf.text(termLines, termsX, ty);
    ty += termLines.length * 4 + 4;
  }
  if (doc.notes.trim()) {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('NOTES', termsX, ty);
    ty += 4.5;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.3);
    pdf.setTextColor(51, 65, 85);
    const noteLines = pdf.splitTextToSize(doc.notes.trim(), termsW) as string[];
    pdf.text(noteLines, termsX, ty);
  }

  // --- FOOTER ON ALL PAGES ---
  const totalPages = pdf.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    const fy = PAGE_H - 12;
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.25);
    pdf.line(margin, fy - 4.5, PAGE_W - margin, fy - 4.5);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(profile.footerNote || 'Thank you for your business.', margin, fy);
    pdf.setFont('courier', 'normal');
    const rightFoot = totalPages > 1 ? `${doc.number}  ·  Page ${p} of ${totalPages}` : doc.number;
    pdf.text(rightFoot, PAGE_W - margin, fy, { align: 'right' });
  }

  const custPart = sanitizeFilePart(doc.customer.name || 'Customer');
  const filename = `${doc.number}_${custPart || 'Document'}.pdf`;

  const cap = (
    window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
        Plugins?: {
          Filesystem?: {
            writeFile: (opts: {
              path: string;
              data: string;
              directory: string;
              recursive?: boolean;
            }) => Promise<{ uri: string }>;
          };
          Share?: {
            share: (opts: {
              title?: string;
              text?: string;
              url?: string;
              dialogTitle?: string;
            }) => Promise<void>;
          };
        };
      };
    }
  ).Capacitor;

  if (cap?.isNativePlatform?.() && cap.Plugins?.Filesystem) {
    const dataUri = pdf.output('datauristring');
    const base64 = dataUri.includes('base64,') ? dataUri.split('base64,')[1] : dataUri;
    const saved = await cap.Plugins.Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: 'CACHE',
      recursive: true,
    });
    if (cap.Plugins.Share) {
      await cap.Plugins.Share.share({
        title: filename,
        text: `${docTitle} ${doc.number}`,
        url: saved.uri,
        dialogTitle: 'Save or share PDF',
      });
    }
    return filename;
  }

  pdf.save(filename);
  return filename;
}
