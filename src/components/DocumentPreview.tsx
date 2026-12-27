import React, { useEffect, useRef, useState } from 'react';
import type { BusinessProfile, CalculationResult, InvoiceDocument } from '../types';
import {
  formatNGN,
  formatNumberCompact,
  getReadableTextColor,
  normalizeHexColor,
  parseNumericInput,
} from '../utils/calculations';
import { formatDisplayDate } from '../utils/storage';

interface DocumentPreviewProps {
  profile: BusinessProfile;
  doc: InvoiceDocument;
  calc: CalculationResult;
}

const SHEET_WIDTH_PX = 794; // 210mm at 96dpi
const SHEET_MIN_HEIGHT_PX = 1123; // 297mm at 96dpi

export const DocumentPreview: React.FC<DocumentPreviewProps> = ({
  profile,
  doc,
  calc,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(SHEET_MIN_HEIGHT_PX);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const available = containerRef.current.clientWidth;
        if (available > 0) {
          setScale(Math.min(1, available / SHEET_WIDTH_PX));
        }
      }
      if (sheetRef.current) {
        const measured = sheetRef.current.scrollHeight;
        setSheetHeight(Math.max(SHEET_MIN_HEIGHT_PX, measured));
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (containerRef.current) ro.observe(containerRef.current);
    if (sheetRef.current) ro.observe(sheetRef.current);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [profile, doc, calc]);

  const accent = normalizeHexColor(profile.accentColor) ?? '#047857';
  const accentText = getReadableTextColor(accent);
  const docTitle = doc.type === 'invoice' ? 'INVOICE' : 'QUOTE';
  const secondaryLabel = doc.type === 'invoice' ? 'Due date' : 'Valid until';
  const billToLabel = doc.type === 'invoice' ? 'Bill to' : 'Prepared for';
  const hasBank = Boolean(
    profile.bankName.trim() ||
      profile.accountName.trim() ||
      profile.accountNumber.trim(),
  );
  const hasReg = Boolean(profile.rcNumber.trim() || profile.tin.trim());
  const discountNumeric = parseNumericInput(doc.discountValue);
  const showDiscountRow = calc.discountAmount > 0;
  const discountLabel =
    doc.discountType === 'percent' && Number.isFinite(discountNumeric)
      ? `Discount (${formatNumberCompact(discountNumeric)}%)`
      : 'Discount';

  const scaledHeight = Math.ceil(sheetHeight * scale);

  return (
    <div ref={containerRef} className="w-full overflow-hidden">
      <div
        className="mx-auto relative print:static"
        style={{
          width: `${Math.round(SHEET_WIDTH_PX * scale)}px`,
          height: `${scaledHeight}px`,
        }}
      >
        <article
          ref={sheetRef}
          aria-label={`${docTitle} ${doc.number} preview`}
          className="print-only-sheet bg-white text-slate-900 border border-slate-200 shadow-sm origin-top-left flex flex-col justify-between"
          style={{
            width: `${SHEET_WIDTH_PX}px`,
            minHeight: `${SHEET_MIN_HEIGHT_PX}px`,
            transform: `scale(${scale})`,
          }}
        >
          {/* TEMPLATE 1: CLASSIC */}
          {doc.template === 'classic' && (
            <div className="p-12 flex flex-col flex-1 justify-between">
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-8 pb-7 border-b-2" style={{ borderColor: accent }}>
                  <div className="min-w-0 flex-1">
                    {profile.logoDataUrl && (
                      <div className="mb-4">
                        <img
                          src={profile.logoDataUrl}
                          alt={`${profile.name || 'Business'} logo`}
                          className="max-h-16 max-w-[200px] object-contain"
                        />
                      </div>
                    )}
                    <h2 className="text-[22px] font-bold tracking-tight text-slate-900 leading-tight">
                      {profile.name || 'Your Business Name'}
                    </h2>
                    <div className="mt-2 space-y-0.5 text-[12.5px] leading-relaxed text-slate-600">
                      {profile.address && <p className="whitespace-pre-line">{profile.address}</p>}
                      {(profile.phone || profile.email) && (
                        <p>{[profile.phone, profile.email].filter(Boolean).join(' · ')}</p>
                      )}
                      {hasReg && (
                        <p className="font-mono text-[11.5px] text-slate-700">
                          {[
                            profile.rcNumber ? `RC: ${profile.rcNumber}` : '',
                            profile.tin ? `TIN: ${profile.tin}` : '',
                          ]
                            .filter(Boolean)
                            .join('  ·  ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className="text-[32px] font-bold tracking-[0.06em] leading-none"
                      style={{ color: accent }}
                    >
                      {docTitle}
                    </p>
                    <p className="mt-2 font-mono text-[15px] font-semibold text-slate-900 tabular-nums">
                      {doc.number}
                    </p>
                    {doc.convertedFromQuoteNumber && (
                      <p className="mt-1 text-[11.5px] text-slate-500">
                        From quote {doc.convertedFromQuoteNumber}
                      </p>
                    )}
                    {profile.isSample ? (
                      <p className="mt-2 text-[11px] font-medium text-amber-700">
                        Sample business
                      </p>
                    ) : doc.isSample ? (
                      <p className="mt-2 text-[11px] font-medium text-amber-700">
                        Sample items
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Bill To + Meta */}
                <div className="grid grid-cols-12 gap-8 py-7 border-b border-slate-200">
                  <div className="col-span-7">
                    <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mb-2">
                      {billToLabel}
                    </p>
                    <p className="text-[15px] font-semibold text-slate-900">
                      {doc.customer.name || 'Customer Name'}
                    </p>
                    {doc.customer.company && (
                      <p className="text-[13px] font-medium text-slate-700 mt-0.5">
                        {doc.customer.company}
                      </p>
                    )}
                    <div className="mt-1.5 space-y-0.5 text-[12.5px] text-slate-600">
                      {doc.customer.address && (
                        <p className="whitespace-pre-line">{doc.customer.address}</p>
                      )}
                      {doc.customer.phone && <p>{doc.customer.phone}</p>}
                      {doc.customer.email && <p>{doc.customer.email}</p>}
                    </div>
                  </div>
                  <div className="col-span-5">
                    <dl className="space-y-2 text-[13px]">
                      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2">
                        <dt className="text-slate-500">Issue date</dt>
                        <dd className="font-medium text-slate-900 tabular-nums">
                          {formatDisplayDate(doc.issueDate)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2">
                        <dt className="text-slate-500">{secondaryLabel}</dt>
                        <dd className="font-semibold text-slate-900 tabular-nums">
                          {formatDisplayDate(doc.secondaryDate)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-slate-500">Currency</dt>
                        <dd className="font-mono font-medium text-slate-900">NGN</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                {/* Ruled Table */}
                <div className="mt-7">
                  <table className="w-full border-collapse border border-slate-300 text-[13px]">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-300">
                        <th className="py-2.5 px-3 text-left font-semibold text-slate-800 border-r border-slate-200 w-[44px]">
                          #
                        </th>
                        <th className="py-2.5 px-3 text-left font-semibold text-slate-800 border-r border-slate-200">
                          Description
                        </th>
                        <th className="py-2.5 px-3 text-right font-semibold text-slate-800 border-r border-slate-200 w-[76px]">
                          Qty
                        </th>
                        <th className="py-2.5 px-3 text-right font-semibold text-slate-800 border-r border-slate-200 w-[138px]">
                          Unit Price (NGN)
                        </th>
                        <th className="py-2.5 px-3 text-right font-semibold text-slate-800 w-[144px]">
                          Line Total (NGN)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {doc.items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 px-3 text-center text-slate-400">
                            No line items added yet.
                          </td>
                        </tr>
                      ) : (
                        doc.items.map((item, idx) => {
                          const line = calc.lines[idx];
                          return (
                            <tr
                              key={item.id}
                              className="border-b border-slate-200 last:border-b-0 align-top"
                            >
                              <td className="py-3 px-3 text-slate-500 border-r border-slate-200 font-mono tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="py-3 px-3 text-slate-900 border-r border-slate-200 break-words">
                                {item.description || (
                                  <span className="text-slate-400 italic">Untitled item</span>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right text-slate-800 border-r border-slate-200 font-mono tabular-nums">
                                {line?.valid ? formatNumberCompact(line.quantity) : '—'}
                              </td>
                              <td className="py-3 px-3 text-right text-slate-800 border-r border-slate-200 font-mono tabular-nums">
                                {line?.valid ? formatNGN(line.unitPrice, false) : '—'}
                              </td>
                              <td className="py-3 px-3 text-right font-medium text-slate-900 font-mono tabular-nums">
                                {line?.valid ? formatNGN(line.lineTotal, false) : '0.00'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Totals + Words */}
                <div className="mt-6 flex justify-end">
                  <div className="w-[330px] space-y-2 text-[13px]">
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">Subtotal</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatNGN(calc.subtotal)}
                      </span>
                    </div>
                    {showDiscountRow && (
                      <>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-600">{discountLabel}</span>
                          <span className="font-mono tabular-nums text-slate-900">
                            -{formatNGN(calc.discountAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 border-t border-slate-200 pt-2">
                          <span className="text-slate-700 font-medium">Taxable amount</span>
                          <span className="font-mono tabular-nums text-slate-900 font-medium">
                            {formatNGN(calc.taxableAmount)}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">
                        VAT (7.5%){doc.vatEnabled ? '' : ' — off'}
                      </span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatNGN(calc.vatAmount)}
                      </span>
                    </div>
                    <div
                      className="flex justify-between gap-4 pt-3 mt-2 border-t-2 border-b-2 py-2.5 text-[15px] font-bold"
                      style={{ borderColor: accent }}
                    >
                      <span className="text-slate-900">Grand Total</span>
                      <span className="font-mono tabular-nums" style={{ color: accent }}>
                        {formatNGN(calc.grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Amount in words */}
                <div className="mt-5 py-3 px-4 bg-slate-50 border border-slate-200 text-[12.5px]">
                  <span className="font-semibold text-slate-700">Amount in words: </span>
                  <span className="text-slate-900 italic">{calc.amountInWords}</span>
                </div>

                {/* Payment + Terms */}
                <div className="mt-7 grid grid-cols-12 gap-6">
                  {hasBank && (
                    <div className="col-span-6 p-4 border border-slate-300 bg-white">
                      <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mb-2">
                        Payment Details
                      </p>
                      <dl className="space-y-1 text-[12.5px]">
                        {profile.bankName && (
                          <div className="flex gap-2">
                            <dt className="text-slate-500 w-24 shrink-0">Bank:</dt>
                            <dd className="font-medium text-slate-900">{profile.bankName}</dd>
                          </div>
                        )}
                        {profile.accountName && (
                          <div className="flex gap-2">
                            <dt className="text-slate-500 w-24 shrink-0">Account name:</dt>
                            <dd className="font-medium text-slate-900">{profile.accountName}</dd>
                          </div>
                        )}
                        {profile.accountNumber && (
                          <div className="flex gap-2">
                            <dt className="text-slate-500 w-24 shrink-0">Account no.:</dt>
                            <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                              {profile.accountNumber}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  )}
                  <div className={hasBank ? 'col-span-6 space-y-3' : 'col-span-12 space-y-3'}>
                    {doc.paymentTerms.trim() && (
                      <div>
                        <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mb-1">
                          Payment Terms
                        </p>
                        <p className="text-[12.5px] leading-relaxed text-slate-700 whitespace-pre-line">
                          {doc.paymentTerms}
                        </p>
                      </div>
                    )}
                    {doc.notes.trim() && (
                      <div>
                        <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mb-1">
                          Notes
                        </p>
                        <p className="text-[12.5px] leading-relaxed text-slate-700 whitespace-pre-line">
                          {doc.notes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-6 mt-8 border-t border-slate-200 flex items-center justify-between gap-4 text-[11.5px] text-slate-500">
                <p>{profile.footerNote || 'Thank you for your business.'}</p>
                <p className="font-mono shrink-0">{doc.number}</p>
              </div>
            </div>
          )}

          {/* TEMPLATE 2: MODERN */}
          {doc.template === 'modern' && (
            <div className="flex flex-col flex-1 justify-between">
              <div>
                {/* Full-width brand header band */}
                <div
                  className="px-12 py-9 flex items-start justify-between gap-8"
                  style={{ backgroundColor: accent, color: accentText }}
                >
                  <div className="flex items-start gap-5 min-w-0">
                    {profile.logoDataUrl && (
                      <div className="bg-white rounded-md p-2 shrink-0 flex items-center justify-center">
                        <img
                          src={profile.logoDataUrl}
                          alt={`${profile.name || 'Business'} logo`}
                          className="max-h-14 max-w-[120px] object-contain"
                        />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-[22px] font-bold tracking-tight leading-tight">
                        {profile.name || 'Your Business Name'}
                      </h2>
                      <div className="mt-2 space-y-0.5 text-[12px] opacity-90 leading-relaxed">
                        {profile.address && <p className="whitespace-pre-line">{profile.address}</p>}
                        {(profile.phone || profile.email) && (
                          <p>{[profile.phone, profile.email].filter(Boolean).join(' · ')}</p>
                        )}
                        {hasReg && (
                          <p className="font-mono text-[11px]">
                            {[
                              profile.rcNumber ? `RC: ${profile.rcNumber}` : '',
                              profile.tin ? `TIN: ${profile.tin}` : '',
                            ]
                              .filter(Boolean)
                              .join('  ·  ')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[32px] font-bold tracking-tight leading-none">
                      {docTitle}
                    </p>
                    <p className="mt-2 font-mono text-[15px] font-semibold tabular-nums opacity-95">
                      {doc.number}
                    </p>
                    {profile.isSample ? (
                      <p className="mt-2 text-[11px] font-medium opacity-85">Sample business</p>
                    ) : doc.isSample ? (
                      <p className="mt-2 text-[11px] font-medium opacity-85">Sample items</p>
                    ) : null}
                  </div>
                </div>

                {/* Metadata strip */}
                <div className="px-12 py-5 bg-slate-50 border-b border-slate-200 grid grid-cols-12 gap-6 items-start">
                  <div className="col-span-6">
                    <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mb-1.5">
                      {billToLabel}
                    </p>
                    <p className="text-[15px] font-bold text-slate-900">
                      {doc.customer.name || 'Customer Name'}
                    </p>
                    {doc.customer.company && (
                      <p className="text-[13px] font-medium text-slate-700">
                        {doc.customer.company}
                      </p>
                    )}
                    <div className="mt-1 space-y-0.5 text-[12.5px] text-slate-600">
                      {doc.customer.address && (
                        <p className="whitespace-pre-line">{doc.customer.address}</p>
                      )}
                      {(doc.customer.phone || doc.customer.email) && (
                        <p>{[doc.customer.phone, doc.customer.email].filter(Boolean).join(' · ')}</p>
                      )}
                    </div>
                  </div>
                  <div className="col-span-6 grid grid-cols-2 gap-4 text-right">
                    <div>
                      <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">
                        Issue date
                      </p>
                      <p className="mt-1 text-[13.5px] font-semibold text-slate-900 tabular-nums">
                        {formatDisplayDate(doc.issueDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">
                        {secondaryLabel}
                      </p>
                      <p className="mt-1 text-[13.5px] font-semibold text-slate-900 tabular-nums">
                        {formatDisplayDate(doc.secondaryDate)}
                      </p>
                    </div>
                    {doc.convertedFromQuoteNumber && (
                      <div className="col-span-2">
                        <p className="text-[11.5px] text-slate-500">
                          Converted from quote{' '}
                          <span className="font-mono font-medium text-slate-800">
                            {doc.convertedFromQuoteNumber}
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Items */}
                <div className="px-12 pt-7">
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr className="border-b-2 border-slate-900 text-[11.5px] uppercase tracking-wider text-slate-600">
                        <th className="py-2.5 pr-3 text-left font-semibold">Item Description</th>
                        <th className="py-2.5 px-3 text-right font-semibold w-[76px]">Qty</th>
                        <th className="py-2.5 px-3 text-right font-semibold w-[140px]">Unit Price</th>
                        <th className="py-2.5 pl-3 text-right font-semibold w-[150px]">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {doc.items.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-slate-400">
                            No line items added yet.
                          </td>
                        </tr>
                      ) : (
                        doc.items.map((item, idx) => {
                          const line = calc.lines[idx];
                          return (
                            <tr
                              key={item.id}
                              className="border-b border-slate-100 align-top"
                            >
                              <td className="py-3.5 pr-3 text-slate-900 font-medium break-words">
                                {item.description || (
                                  <span className="text-slate-400 italic font-normal">
                                    Untitled item
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                {line?.valid ? formatNumberCompact(line.quantity) : '—'}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                                {line?.valid ? formatNGN(line.unitPrice) : '—'}
                              </td>
                              <td className="py-3.5 pl-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                                {line?.valid ? formatNGN(line.lineTotal) : 'NGN 0.00'}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>

                  {/* Totals band */}
                  <div className="mt-7 grid grid-cols-12 gap-8 items-start">
                    <div className="col-span-6 space-y-3">
                      <div className="p-4 rounded-md bg-slate-50 border border-slate-200">
                        <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mb-1">
                          Total in words
                        </p>
                        <p className="text-[12.5px] leading-relaxed text-slate-800">
                          {calc.amountInWords}
                        </p>
                      </div>
                    </div>

                    <div className="col-span-6 space-y-2 text-[13px]">
                      <div className="flex justify-between px-3">
                        <span className="text-slate-600">Subtotal</span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {formatNGN(calc.subtotal)}
                        </span>
                      </div>
                      {showDiscountRow && (
                        <>
                          <div className="flex justify-between px-3">
                            <span className="text-slate-600">{discountLabel}</span>
                            <span className="font-mono tabular-nums text-slate-900">
                              -{formatNGN(calc.discountAmount)}
                            </span>
                          </div>
                          <div className="flex justify-between px-3 pt-1 border-t border-slate-200">
                            <span className="text-slate-700 font-medium">Taxable amount</span>
                            <span className="font-mono tabular-nums text-slate-900 font-medium">
                              {formatNGN(calc.taxableAmount)}
                            </span>
                          </div>
                        </>
                      )}
                      <div className="flex justify-between px-3">
                        <span className="text-slate-600">
                          VAT (7.5%){doc.vatEnabled ? '' : ' — off'}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {formatNGN(calc.vatAmount)}
                        </span>
                      </div>
                      <div
                        className="mt-2 rounded-md px-4 py-3 flex items-center justify-between font-bold text-[15px]"
                        style={{ backgroundColor: accent, color: accentText }}
                      >
                        <span>Grand Total</span>
                        <span className="font-mono tabular-nums">
                          {formatNGN(calc.grandTotal)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bank + Terms */}
                  <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-12 gap-8">
                    {hasBank && (
                      <div className="col-span-5">
                        <p
                          className="text-[11px] font-semibold tracking-wider uppercase mb-2"
                          style={{ color: accent }}
                        >
                          Bank Transfer Details
                        </p>
                        <div className="space-y-1 text-[12.5px] text-slate-800">
                          {profile.bankName && <p className="font-semibold">{profile.bankName}</p>}
                          {profile.accountName && <p>{profile.accountName}</p>}
                          {profile.accountNumber && (
                            <p className="font-mono text-[14px] font-bold tracking-wide text-slate-900 tabular-nums">
                              {profile.accountNumber}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                    <div className={hasBank ? 'col-span-7 space-y-3' : 'col-span-12 space-y-3'}>
                      {doc.paymentTerms.trim() && (
                        <div>
                          <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mb-1">
                            Payment Terms
                          </p>
                          <p className="text-[12.5px] leading-relaxed text-slate-600 whitespace-pre-line">
                            {doc.paymentTerms}
                          </p>
                        </div>
                      )}
                      {doc.notes.trim() && (
                        <div>
                          <p className="text-[11px] font-semibold tracking-wider uppercase text-slate-500 mb-1">
                            Notes
                          </p>
                          <p className="text-[12.5px] leading-relaxed text-slate-600 whitespace-pre-line">
                            {doc.notes}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-12 py-6 mt-8 border-t border-slate-200 flex items-center justify-between gap-4 text-[11.5px] text-slate-500">
                <p>{profile.footerNote || 'Thank you for choosing us.'}</p>
                <p className="font-mono shrink-0">{doc.number}</p>
              </div>
            </div>
          )}

          {/* TEMPLATE 3: MINIMAL */}
          {doc.template === 'minimal' && (
            <div className="p-14 flex flex-col flex-1 justify-between text-slate-950">
              <div>
                <div
                  className="flex items-start justify-between gap-8 pb-8 border-b-2"
                  style={{ borderColor: accent }}
                >
                  <div>
                    {profile.logoDataUrl && (
                      <div className="mb-4">
                        <img
                          src={profile.logoDataUrl}
                          alt={`${profile.name || 'Business'} logo`}
                          className="max-h-12 max-w-[180px] object-contain"
                        />
                      </div>
                    )}
                    <h2 className="text-[20px] font-semibold tracking-tight text-slate-950">
                      {profile.name || 'Your Business Name'}
                    </h2>
                    <p className="mt-1.5 text-[12px] text-slate-600 whitespace-pre-line">
                      {profile.address}
                    </p>
                    {(profile.phone || profile.email) && (
                      <p className="text-[12px] text-slate-600">
                        {[profile.phone, profile.email].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {hasReg && (
                      <p className="mt-1 font-mono text-[11px] text-slate-700">
                        {[
                          profile.rcNumber ? `RC ${profile.rcNumber}` : '',
                          profile.tin ? `TIN ${profile.tin}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[13px] font-semibold tracking-[0.18em] uppercase text-slate-950">
                      {docTitle}
                    </p>
                    <p
                      className="mt-1.5 font-mono text-[18px] font-medium tabular-nums"
                      style={{ color: accent }}
                    >
                      {doc.number}
                    </p>
                    <div className="mt-4 space-y-1 text-[12px]">
                      <p className="text-slate-600">
                        Issued{' '}
                        <span className="text-slate-950 font-medium tabular-nums">
                          {formatDisplayDate(doc.issueDate)}
                        </span>
                      </p>
                      <p className="text-slate-600">
                        {secondaryLabel}{' '}
                        <span className="text-slate-950 font-medium tabular-nums">
                          {formatDisplayDate(doc.secondaryDate)}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Recipient */}
                <div className="py-7 flex items-start justify-between gap-6 border-b border-slate-200">
                  <div>
                    <p className="text-[11px] text-slate-500 mb-1.5">{billToLabel}</p>
                    <p className="text-[15px] font-semibold text-slate-950">
                      {doc.customer.name || 'Customer Name'}
                    </p>
                    {doc.customer.company && (
                      <p className="text-[13px] text-slate-800">{doc.customer.company}</p>
                    )}
                    {doc.customer.address && (
                      <p className="text-[12px] text-slate-600 mt-1 whitespace-pre-line">
                        {doc.customer.address}
                      </p>
                    )}
                    {(doc.customer.phone || doc.customer.email) && (
                      <p className="text-[12px] text-slate-600">
                        {[doc.customer.phone, doc.customer.email].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  {(doc.convertedFromQuoteNumber || doc.isSample || profile.isSample) && (
                    <div className="text-right text-[11.5px] text-slate-500 space-y-1">
                      {doc.convertedFromQuoteNumber && (
                        <p>Ref quote: {doc.convertedFromQuoteNumber}</p>
                      )}
                      {profile.isSample ? (
                        <p>Sample business</p>
                      ) : doc.isSample ? (
                        <p>Sample items</p>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Table */}
                <table className="w-full border-collapse mt-6 text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-950 text-[11.5px] text-slate-600">
                      <th className="py-2.5 pr-3 text-left font-medium">Description</th>
                      <th className="py-2.5 px-3 text-right font-medium w-[70px]">Qty</th>
                      <th className="py-2.5 px-3 text-right font-medium w-[135px]">Rate (NGN)</th>
                      <th className="py-2.5 pl-3 text-right font-medium w-[145px]">Total (NGN)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doc.items.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-slate-400">
                          No line items added yet.
                        </td>
                      </tr>
                    ) : (
                      doc.items.map((item, idx) => {
                        const line = calc.lines[idx];
                        return (
                          <tr key={item.id} className="border-b border-slate-200 align-top">
                            <td className="py-3.5 pr-3 text-slate-950 break-words">
                              {item.description || (
                                <span className="text-slate-400 italic">Untitled item</span>
                              )}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                              {line?.valid ? formatNumberCompact(line.quantity) : '—'}
                            </td>
                            <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                              {line?.valid ? formatNGN(line.unitPrice, false) : '—'}
                            </td>
                            <td className="py-3.5 pl-3 text-right font-mono tabular-nums text-slate-950">
                              {line?.valid ? formatNGN(line.lineTotal, false) : '0.00'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>

                {/* Minimal Summary */}
                <div className="mt-8 flex justify-end">
                  <div className="w-[300px] space-y-2 text-[13px]">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Subtotal</span>
                      <span className="font-mono tabular-nums">{formatNGN(calc.subtotal)}</span>
                    </div>
                    {showDiscountRow && (
                      <>
                        <div className="flex justify-between">
                          <span className="text-slate-600">{discountLabel}</span>
                          <span className="font-mono tabular-nums">
                            -{formatNGN(calc.discountAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Taxable amount</span>
                          <span className="font-mono tabular-nums">
                            {formatNGN(calc.taxableAmount)}
                          </span>
                        </div>
                      </>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-600">
                        VAT (7.5%){doc.vatEnabled ? '' : ' — off'}
                      </span>
                      <span className="font-mono tabular-nums">{formatNGN(calc.vatAmount)}</span>
                    </div>
                    <div className="flex justify-between pt-3 mt-1 border-t border-slate-950 text-[15px] font-semibold">
                      <span>Total</span>
                      <span className="font-mono tabular-nums">{formatNGN(calc.grandTotal)}</span>
                    </div>
                  </div>
                </div>

                <p className="mt-6 text-[12px] text-slate-700 border-t border-slate-200 pt-3">
                  <span className="text-slate-500">In words: </span>
                  {calc.amountInWords}
                </p>

                <div className="mt-9 grid grid-cols-12 gap-8 text-[12px] text-slate-700">
                  {hasBank && (
                    <div className="col-span-6 space-y-1">
                      <p className="text-[11px] text-slate-500 mb-1.5">Payment</p>
                      {profile.bankName && <p className="font-medium text-slate-950">{profile.bankName}</p>}
                      {profile.accountName && <p>{profile.accountName}</p>}
                      {profile.accountNumber && (
                        <p className="font-mono font-medium text-slate-950 tabular-nums">
                          {profile.accountNumber}
                        </p>
                      )}
                    </div>
                  )}
                  <div className={hasBank ? 'col-span-6 space-y-3' : 'col-span-12 space-y-3'}>
                    {doc.paymentTerms.trim() && (
                      <div>
                        <p className="text-[11px] text-slate-500 mb-1">Terms</p>
                        <p className="leading-relaxed whitespace-pre-line">{doc.paymentTerms}</p>
                      </div>
                    )}
                    {doc.notes.trim() && (
                      <div>
                        <p className="text-[11px] text-slate-500 mb-1">Notes</p>
                        <p className="leading-relaxed whitespace-pre-line">{doc.notes}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-10 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                <p>{profile.footerNote || 'Thank you.'}</p>
                <p className="font-mono">{doc.number}</p>
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  );
};
