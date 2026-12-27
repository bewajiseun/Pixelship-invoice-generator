import React, { useRef, useEffect } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  BusinessProfile,
  CalculationResult,
  DiscountType,
  DocumentType,
  InvoiceDocument,
  LineItem,
  TemplateId,
  ValidationIssue,
} from '../types';
import { formatNGN } from '../utils/calculations';
import { createId } from '../utils/storage';
import { getFieldIssue } from '../utils/validation';

interface DocumentEditorProps {
  profile: BusinessProfile;
  doc: InvoiceDocument;
  calc: CalculationResult;
  issues: ValidationIssue[];
  showErrors: boolean;
  errorFocusTick: number;
  onChangeDoc: (updater: (prev: InvoiceDocument) => InvoiceDocument) => void;
  onChangeType: (nextType: DocumentType) => void;
  onConvertToInvoice: () => void;
  onJumpToIssue: (issue: ValidationIssue) => void;
  onOpenProfile: () => void;
}

const TEMPLATES: { id: TemplateId; label: string; desc: string }[] = [
  { id: 'classic', label: 'Classic', desc: 'Logo top left, ruled table' },
  { id: 'modern', label: 'Modern', desc: 'Brand-colour header band' },
  { id: 'minimal', label: 'Minimal', desc: 'Black on white, airy rules' },
];

export const DocumentEditor: React.FC<DocumentEditorProps> = ({
  profile,
  doc,
  calc,
  issues,
  showErrors,
  errorFocusTick,
  onChangeDoc,
  onChangeType,
  onConvertToInvoice,
  onJumpToIssue,
  onOpenProfile,
}) => {
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showErrors && issues.length > 0 && errorFocusTick > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [errorFocusTick, showErrors, issues.length]);

  const secondaryLabel = doc.type === 'invoice' ? 'Due date' : 'Valid until';
  const displayedIssues = showErrors ? issues : [];

  const updateField = <K extends keyof InvoiceDocument>(
    key: K,
    value: InvoiceDocument[K],
  ) => {
    onChangeDoc((prev) => ({
      ...prev,
      [key]: value,
      isSample: false,
      updatedAt: new Date().toISOString(),
    }));
  };

  const updateCustomer = (
    key: keyof InvoiceDocument['customer'],
    value: string,
  ) => {
    onChangeDoc((prev) => ({
      ...prev,
      customer: { ...prev.customer, [key]: value },
      isSample: false,
      updatedAt: new Date().toISOString(),
    }));
  };

  const updateLineItem = (
    id: string,
    patch: Partial<Pick<LineItem, 'description' | 'quantity' | 'unitPrice'>>,
  ) => {
    onChangeDoc((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
      isSample: false,
      updatedAt: new Date().toISOString(),
    }));
  };

  const addLineItem = () => {
    const newItem: LineItem = {
      id: createId('item'),
      description: '',
      quantity: '1',
      unitPrice: '',
    };
    onChangeDoc((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
      isSample: false,
      updatedAt: new Date().toISOString(),
    }));
    window.setTimeout(() => {
      const el = document.getElementById(`item-desc-${newItem.id}`);
      el?.focus();
    }, 30);
  };

  const removeLineItem = (id: string) => {
    onChangeDoc((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
      isSample: false,
      updatedAt: new Date().toISOString(),
    }));
  };

  const moveLineItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    onChangeDoc((prev) => {
      if (target < 0 || target >= prev.items.length) return prev;
      const next = [...prev.items];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return {
        ...prev,
        items: next,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const renderIssueText = (fieldId: string) => {
    const issue = getFieldIssue(displayedIssues, fieldId);
    if (!issue) return null;
    return (
      <p
        id={`${fieldId}-error`}
        className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-red-700"
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
        <span>{issue.message}</span>
      </p>
    );
  };

  const secondaryDateIssue = getFieldIssue(displayedIssues, 'doc-secondary-date');
  const customerNameIssue = getFieldIssue(displayedIssues, 'customer-name');
  const discountIssue = getFieldIssue(displayedIssues, 'doc-discount-value');
  const emptyItemsIssue = getFieldIssue(displayedIssues, 'add-line-item-btn');

  return (
    <div className="space-y-7">
      {/* Accessible Error Summary */}
      {displayedIssues.length > 0 && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          aria-live="assertive"
          aria-labelledby="error-summary-heading"
          className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2
                id="error-summary-heading"
                className="text-sm font-semibold text-red-900"
              >
                Please fix {displayedIssues.length}{' '}
                {displayedIssues.length === 1 ? 'issue' : 'issues'} before continuing
              </h2>
              <ul className="mt-2 space-y-1.5 text-sm">
                {displayedIssues.map((issue) => (
                  <li key={issue.id}>
                    <button
                      type="button"
                      onClick={() => onJumpToIssue(issue)}
                      className="text-left underline decoration-red-400 underline-offset-2 hover:text-red-950 font-medium min-h-[32px] py-0.5 cursor-pointer"
                    >
                      {issue.label}: {issue.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Missing Business Name shortcut */}
      {!profile.name.trim() && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950 flex flex-wrap items-center justify-between gap-3">
          <span>Your business name is empty. Add it in Business Profile so it appears on your document.</span>
          <button
            type="button"
            onClick={onOpenProfile}
            className="text-sm font-semibold text-amber-950 underline underline-offset-2 hover:text-amber-800 whitespace-nowrap min-h-[36px] cursor-pointer"
          >
            Open Business Profile
          </button>
        </div>
      )}

      {/* Document Type & Template */}
      <section aria-labelledby="section-doc-setup" className="pb-6 border-b border-slate-200 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="section-doc-setup" className="text-base font-semibold text-slate-900">
            Document Details
          </h2>
          {doc.type === 'quote' && (
            <button
              type="button"
              onClick={onConvertToInvoice}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg border border-emerald-700 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
              Convert quote to invoice
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Document type segmented toggle */}
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">
              Document type
            </span>
            <div
              role="group"
              aria-label="Document type"
              className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 border border-slate-200"
            >
              <button
                type="button"
                aria-pressed={doc.type === 'invoice'}
                onClick={() => onChangeType('invoice')}
                className={`min-h-[40px] rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  doc.type === 'invoice'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Invoice
              </button>
              <button
                type="button"
                aria-pressed={doc.type === 'quote'}
                onClick={() => onChangeType('quote')}
                className={`min-h-[40px] rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  doc.type === 'quote'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Quote
              </button>
            </div>
          </div>

          {/* Document number */}
          <div>
            <label htmlFor="doc-number" className="block text-sm font-medium text-slate-700 mb-1.5">
              {doc.type === 'invoice' ? 'Invoice number' : 'Quote number'}
            </label>
            <input
              id="doc-number"
              type="text"
              value={doc.number}
              onChange={(e) => updateField('number', e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 tabular-nums"
              placeholder={doc.type === 'invoice' ? 'INV-0001' : 'QT-0001'}
            />
          </div>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="doc-issue-date" className="block text-sm font-medium text-slate-700 mb-1.5">
              Issue date
            </label>
            <input
              id="doc-issue-date"
              type="date"
              value={doc.issueDate}
              onChange={(e) => updateField('issueDate', e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 tabular-nums"
            />
          </div>
          <div>
            <label
              htmlFor="doc-secondary-date"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              {secondaryLabel}
            </label>
            <input
              id="doc-secondary-date"
              type="date"
              value={doc.secondaryDate}
              onChange={(e) => updateField('secondaryDate', e.target.value)}
              aria-invalid={secondaryDateIssue ? 'true' : undefined}
              aria-describedby={secondaryDateIssue ? 'doc-secondary-date-error' : undefined}
              className={`w-full min-h-[44px] px-3 rounded-lg border bg-white text-sm text-slate-900 tabular-nums ${
                secondaryDateIssue ? 'border-red-500' : 'border-slate-300'
              }`}
            />
            {renderIssueText('doc-secondary-date')}
          </div>
        </div>

        {/* Template selection */}
        <div>
          <span className="block text-sm font-medium text-slate-700 mb-2">
            Layout template
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="group" aria-label="Layout template">
            {TEMPLATES.map((tpl) => {
              const active = doc.template === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateField('template', tpl.id)}
                  className={`text-left px-3.5 py-2.5 min-h-[56px] rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-700 bg-emerald-50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="block text-sm font-semibold">{tpl.label}</span>
                  <span className="block text-xs text-slate-500 mt-0.5">{tpl.desc}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Customer Details */}
      <section aria-labelledby="section-customer" className="pb-6 border-b border-slate-200 space-y-4">
        <h2 id="section-customer" className="text-base font-semibold text-slate-900">
          Customer Details
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="customer-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Customer name <span className="text-red-700">*</span>
            </label>
            <input
              id="customer-name"
              type="text"
              required
              value={doc.customer.name}
              onChange={(e) => updateCustomer('name', e.target.value)}
              aria-invalid={customerNameIssue ? 'true' : undefined}
              aria-describedby={customerNameIssue ? 'customer-name-error' : undefined}
              placeholder="e.g. Adaobi Okonkwo"
              className={`w-full min-h-[44px] px-3 rounded-lg border bg-white text-sm text-slate-900 ${
                customerNameIssue ? 'border-red-500' : 'border-slate-300'
              }`}
            />
            {renderIssueText('customer-name')}
          </div>
          <div>
            <label htmlFor="customer-company" className="block text-sm font-medium text-slate-700 mb-1.5">
              Company (optional)
            </label>
            <input
              id="customer-company"
              type="text"
              value={doc.customer.company}
              onChange={(e) => updateCustomer('company', e.target.value)}
              placeholder="e.g. Kolawole Events Co."
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            />
          </div>
        </div>

        <div>
          <label htmlFor="customer-address" className="block text-sm font-medium text-slate-700 mb-1.5">
            Address (optional)
          </label>
          <textarea
            id="customer-address"
            rows={2}
            value={doc.customer.address}
            onChange={(e) => updateCustomer('address', e.target.value)}
            placeholder="Street, city, state"
            className="w-full py-2.5 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="customer-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
              Phone (optional)
            </label>
            <input
              id="customer-phone"
              type="tel"
              value={doc.customer.phone}
              onChange={(e) => updateCustomer('phone', e.target.value)}
              placeholder="+234 800 000 0000"
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="customer-email" className="block text-sm font-medium text-slate-700 mb-1.5">
              Email (optional)
            </label>
            <input
              id="customer-email"
              type="email"
              value={doc.customer.email}
              onChange={(e) => updateCustomer('email', e.target.value)}
              placeholder="customer@example.ng"
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            />
          </div>
        </div>
      </section>

      {/* Line Items */}
      <section aria-labelledby="section-items" className="pb-6 border-b border-slate-200 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="section-items" className="text-base font-semibold text-slate-900">
            Line Items
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {doc.items.length} {doc.items.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {doc.items.length === 0 ? (
          <div className="py-6 px-4 text-center rounded-lg border border-dashed border-slate-300 bg-slate-50">
            <p className="text-sm text-slate-600">No items added yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {doc.items.map((item, index) => {
              const lineCalc = calc.lines[index];
              const descId = `item-desc-${item.id}`;
              const qtyId = `item-qty-${item.id}`;
              const priceId = `item-price-${item.id}`;
              const descIssue = getFieldIssue(displayedIssues, descId);
              const qtyIssue = getFieldIssue(displayedIssues, qtyId);
              const priceIssue = getFieldIssue(displayedIssues, priceId);

              return (
                <div
                  key={item.id}
                  className="p-4 rounded-lg border border-slate-200 bg-white space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      Item {index + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveLineItem(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move item ${index + 1} up`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLineItem(index, 1)}
                        disabled={index === doc.items.length - 1}
                        aria-label={`Move item ${index + 1} down`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeLineItem(item.id)}
                        aria-label={`Remove item ${index + 1}`}
                        className="w-10 h-10 inline-flex items-center justify-center rounded-md border border-slate-200 text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor={descId} className="block text-sm font-medium text-slate-700 mb-1">
                      Description
                    </label>
                    <input
                      id={descId}
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        updateLineItem(item.id, { description: e.target.value })
                      }
                      aria-invalid={descIssue ? 'true' : undefined}
                      aria-describedby={descIssue ? `${descId}-error` : undefined}
                      placeholder="e.g. Branded T-shirts"
                      className={`w-full min-h-[44px] px-3 rounded-lg border bg-white text-sm text-slate-900 ${
                        descIssue ? 'border-red-500' : 'border-slate-300'
                      }`}
                    />
                    {renderIssueText(descId)}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-start">
                    <div className="col-span-1 sm:col-span-3">
                      <label htmlFor={qtyId} className="block text-sm font-medium text-slate-700 mb-1">
                        Quantity
                      </label>
                      <input
                        id={qtyId}
                        type="text"
                        inputMode="decimal"
                        value={item.quantity}
                        onChange={(e) =>
                          updateLineItem(item.id, { quantity: e.target.value })
                        }
                        aria-invalid={qtyIssue ? 'true' : undefined}
                        aria-describedby={qtyIssue ? `${qtyId}-error` : undefined}
                        placeholder="1"
                        className={`w-full min-h-[44px] px-3 rounded-lg border bg-white font-mono text-sm text-slate-900 tabular-nums ${
                          qtyIssue ? 'border-red-500' : 'border-slate-300'
                        }`}
                      />
                      {renderIssueText(qtyId)}
                    </div>

                    <div className="col-span-1 sm:col-span-5">
                      <label htmlFor={priceId} className="block text-sm font-medium text-slate-700 mb-1">
                        Unit price (NGN)
                      </label>
                      <input
                        id={priceId}
                        type="text"
                        inputMode="decimal"
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateLineItem(item.id, { unitPrice: e.target.value })
                        }
                        aria-invalid={priceIssue ? 'true' : undefined}
                        aria-describedby={priceIssue ? `${priceId}-error` : undefined}
                        placeholder="4500"
                        className={`w-full min-h-[44px] px-3 rounded-lg border bg-white font-mono text-sm text-slate-900 tabular-nums ${
                          priceIssue ? 'border-red-500' : 'border-slate-300'
                        }`}
                      />
                      {renderIssueText(priceId)}
                    </div>

                    <div className="col-span-2 sm:col-span-4 sm:text-right pt-1 sm:pt-7">
                      <span className="text-xs text-slate-500 sm:hidden mr-2">Line total:</span>
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {lineCalc?.valid ? formatNGN(lineCalc.lineTotal) : 'NGN 0.00'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div>
          <button
            id="add-line-item-btn"
            type="button"
            onClick={addLineItem}
            aria-invalid={emptyItemsIssue ? 'true' : undefined}
            aria-describedby={emptyItemsIssue ? 'add-line-item-btn-error' : undefined}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add line item
          </button>
          {renderIssueText('add-line-item-btn')}
        </div>
      </section>

      {/* Discount, VAT & Running Totals */}
      <section aria-labelledby="section-totals" className="pb-6 border-b border-slate-200 space-y-5">
        <h2 id="section-totals" className="text-base font-semibold text-slate-900">
          Discount, VAT &amp; Totals
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">
              Discount (optional)
            </span>
            <div className="flex gap-2">
              <div
                role="group"
                aria-label="Discount type"
                className="flex p-1 rounded-lg bg-slate-100 border border-slate-200 shrink-0"
              >
                {(['percent', 'fixed'] as DiscountType[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={doc.discountType === mode}
                    onClick={() => updateField('discountType', mode)}
                    className={`min-h-[36px] px-3 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      doc.discountType === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'percent' ? '%' : 'NGN'}
                  </button>
                ))}
              </div>
              <div className="flex-1 min-w-0">
                <label htmlFor="doc-discount-value" className="sr-only">
                  {doc.discountType === 'percent' ? 'Discount percentage' : 'Discount amount in NGN'}
                </label>
                <input
                  id="doc-discount-value"
                  type="text"
                  inputMode="decimal"
                  value={doc.discountValue}
                  onChange={(e) => updateField('discountValue', e.target.value)}
                  aria-invalid={discountIssue ? 'true' : undefined}
                  aria-describedby={discountIssue ? 'doc-discount-value-error' : undefined}
                  placeholder={doc.discountType === 'percent' ? '0 to 100' : '0.00'}
                  className={`w-full min-h-[44px] px-3 rounded-lg border bg-white font-mono text-sm text-slate-900 tabular-nums ${
                    discountIssue ? 'border-red-500' : 'border-slate-300'
                  }`}
                />
              </div>
            </div>
            {renderIssueText('doc-discount-value')}
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">
              Value Added Tax (VAT)
            </span>
            <label
              htmlFor="doc-vat-toggle"
              className="flex items-center justify-between gap-3 px-3.5 min-h-[44px] rounded-lg border border-slate-300 bg-white cursor-pointer select-none"
            >
              <span className="text-sm text-slate-800">
                Apply VAT at 7.5%{' '}
                <span className="text-slate-500 text-xs">
                  ({doc.vatEnabled ? 'On' : 'Off'})
                </span>
              </span>
              <input
                id="doc-vat-toggle"
                type="checkbox"
                checked={doc.vatEnabled}
                onChange={(e) => updateField('vatEnabled', e.target.checked)}
                className="w-5 h-5 accent-emerald-700 cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Summary breakdown */}
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Subtotal</span>
            <span className="font-mono tabular-nums text-slate-900">
              {formatNGN(calc.subtotal)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Discount</span>
            <span className="font-mono tabular-nums text-slate-900">
              {calc.discountAmount > 0 ? `-${formatNGN(calc.discountAmount)}` : 'NGN 0.00'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">Taxable amount</span>
            <span className="font-mono tabular-nums text-slate-900">
              {formatNGN(calc.taxableAmount)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-600">
              VAT (7.5%){doc.vatEnabled ? '' : ' — off'}
            </span>
            <span className="font-mono tabular-nums text-slate-900">
              {formatNGN(calc.vatAmount)}
            </span>
          </div>
          <div className="flex justify-between gap-4 pt-2.5 mt-1 border-t border-slate-300 text-base font-bold text-slate-900">
            <span>Grand total</span>
            <span className="font-mono tabular-nums text-emerald-800">
              {formatNGN(calc.grandTotal)}
            </span>
          </div>
          <p className="pt-2 text-xs text-slate-600 leading-relaxed">
            <span className="font-medium text-slate-700">In words: </span>
            {calc.amountInWords}
          </p>
        </div>
      </section>

      {/* Payment Terms & Notes */}
      <section aria-labelledby="section-notes" className="space-y-4">
        <h2 id="section-notes" className="text-base font-semibold text-slate-900">
          Terms &amp; Notes
        </h2>

        <div>
          <label htmlFor="doc-payment-terms" className="block text-sm font-medium text-slate-700 mb-1.5">
            Payment terms
          </label>
          <textarea
            id="doc-payment-terms"
            rows={2}
            value={doc.paymentTerms}
            onChange={(e) => updateField('paymentTerms', e.target.value)}
            placeholder="e.g. Payment due within 14 days via bank transfer."
            className="w-full py-2.5 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
          />
        </div>

        <div>
          <label htmlFor="doc-notes" className="block text-sm font-medium text-slate-700 mb-1.5">
            Notes (optional)
          </label>
          <textarea
            id="doc-notes"
            rows={2}
            value={doc.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="Delivery details, thank-you note, or project reference"
            className="w-full py-2.5 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
          />
        </div>
      </section>
    </div>
  );
};
