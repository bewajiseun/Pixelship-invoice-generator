import type { BusinessProfile, InvoiceDocument, ValidationIssue } from '../types';
import { formatNGN, parseNumericInput } from './calculations';

export function validateDocument(
  profile: BusinessProfile,
  doc: InvoiceDocument,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // 1. Business name required
  if (!profile.name.trim()) {
    issues.push({
      id: 'err-business-name',
      fieldId: 'business-name',
      label: 'Business name',
      message: 'Enter your business name in Business Profile.',
      section: 'business',
    });
  }

  // 2. Date validation
  const secondaryLabel = doc.type === 'invoice' ? 'Due date' : 'Valid until date';
  if (doc.issueDate && doc.secondaryDate && doc.secondaryDate < doc.issueDate) {
    issues.push({
      id: 'err-secondary-date',
      fieldId: 'doc-secondary-date',
      label: secondaryLabel,
      message: `${secondaryLabel} cannot be earlier than the issue date (${doc.issueDate}).`,
      section: 'document',
    });
  }

  // 3. Customer name required
  if (!doc.customer.name.trim()) {
    issues.push({
      id: 'err-customer-name',
      fieldId: 'customer-name',
      label: 'Customer name',
      message: 'Enter the customer name.',
      section: 'customer',
    });
  }

  // 4. Line items validation
  if (doc.items.length === 0) {
    issues.push({
      id: 'err-items-empty',
      fieldId: 'add-line-item-btn',
      label: 'Line items',
      message: 'Add at least one line item.',
      section: 'items',
    });
  }

  let runningSubtotal = 0;
  doc.items.forEach((item, idx) => {
    const rowNum = idx + 1;
    if (!item.description.trim()) {
      issues.push({
        id: `err-item-desc-${item.id}`,
        fieldId: `item-desc-${item.id}`,
        label: `Item ${rowNum} description`,
        message: `Enter a description for item ${rowNum}.`,
        section: 'items',
      });
    }

    const qty = parseNumericInput(item.quantity);
    if (item.quantity.trim() === '' || Number.isNaN(qty)) {
      issues.push({
        id: `err-item-qty-${item.id}`,
        fieldId: `item-qty-${item.id}`,
        label: `Item ${rowNum} quantity`,
        message: `Enter a valid quantity for item ${rowNum}.`,
        section: 'items',
      });
    } else if (qty < 0) {
      issues.push({
        id: `err-item-qty-${item.id}`,
        fieldId: `item-qty-${item.id}`,
        label: `Item ${rowNum} quantity`,
        message: `Quantity for item ${rowNum} cannot be negative.`,
        section: 'items',
      });
    }

    const price = parseNumericInput(item.unitPrice);
    if (item.unitPrice.trim() === '' || Number.isNaN(price)) {
      issues.push({
        id: `err-item-price-${item.id}`,
        fieldId: `item-price-${item.id}`,
        label: `Item ${rowNum} unit price`,
        message: `Enter a valid unit price for item ${rowNum}.`,
        section: 'items',
      });
    } else if (price < 0) {
      issues.push({
        id: `err-item-price-${item.id}`,
        fieldId: `item-price-${item.id}`,
        label: `Item ${rowNum} unit price`,
        message: `Unit price for item ${rowNum} cannot be negative.`,
        section: 'items',
      });
    }

    if (Number.isFinite(qty) && qty >= 0 && Number.isFinite(price) && price >= 0) {
      runningSubtotal += qty * price;
    }
  });

  // 5. Discount validation
  if (doc.discountValue.trim() !== '') {
    const disc = parseNumericInput(doc.discountValue);
    if (Number.isNaN(disc)) {
      issues.push({
        id: 'err-discount',
        fieldId: 'doc-discount-value',
        label: 'Discount',
        message: 'Enter a valid numeric discount value.',
        section: 'totals',
      });
    } else if (doc.discountType === 'percent') {
      if (disc < 0 || disc > 100) {
        issues.push({
          id: 'err-discount',
          fieldId: 'doc-discount-value',
          label: 'Discount (%)',
          message: 'Discount percentage must be between 0% and 100%.',
          section: 'totals',
        });
      }
    } else {
      if (disc < 0) {
        issues.push({
          id: 'err-discount',
          fieldId: 'doc-discount-value',
          label: 'Discount (NGN)',
          message: 'Discount amount cannot be negative.',
          section: 'totals',
        });
      } else if (disc > runningSubtotal) {
        issues.push({
          id: 'err-discount',
          fieldId: 'doc-discount-value',
          label: 'Discount (NGN)',
          message: `Fixed discount (${formatNGN(disc)}) cannot exceed the subtotal (${formatNGN(runningSubtotal)}).`,
          section: 'totals',
        });
      }
    }
  }

  return issues;
}

export function getFieldIssue(
  issues: ValidationIssue[],
  fieldId: string,
): ValidationIssue | undefined {
  return issues.find((issue) => issue.fieldId === fieldId);
}
