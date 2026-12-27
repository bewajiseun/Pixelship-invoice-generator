export type DocumentType = 'invoice' | 'quote';

export type TemplateId = 'classic' | 'modern' | 'minimal';

export type DiscountType = 'percent' | 'fixed';

export interface BusinessProfile {
  logoDataUrl: string | null;
  logoName: string | null;
  name: string;
  address: string;
  phone: string;
  email: string;
  rcNumber: string;
  tin: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  accentColor: string;
  footerNote: string;
  isSample: boolean;
}

export interface CustomerInfo {
  name: string;
  company: string;
  address: string;
  phone: string;
  email: string;
}

export interface LineItem {
  id: string;
  description: string;
  /** Stored as string in the form state so users can type cleanly without losing decimal points or triggering premature coercion. */
  quantity: string;
  unitPrice: string;
}

export interface InvoiceDocument {
  id: string;
  type: DocumentType;
  number: string;
  template: TemplateId;
  issueDate: string; // YYYY-MM-DD
  secondaryDate: string; // Due date (invoice) or Valid until (quote)
  customer: CustomerInfo;
  items: LineItem[];
  discountType: DiscountType;
  discountValue: string;
  vatEnabled: boolean;
  paymentTerms: string;
  notes: string;
  convertedFromQuoteNumber?: string;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface NumberCounters {
  nextInvoiceSeq: number;
  nextQuoteSeq: number;
}

export interface CalculationLine {
  id: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  valid: boolean;
}

export interface CalculationResult {
  lines: CalculationLine[];
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  vatAmount: number;
  grandTotal: number;
  /** Half-up rounded to 2 decimal places for display & words consistency */
  displaySubtotal: number;
  displayDiscountAmount: number;
  displayTaxableAmount: number;
  displayVatAmount: number;
  displayGrandTotal: number;
  amountInWords: string;
}

export interface ValidationIssue {
  id: string;
  fieldId: string;
  label: string;
  message: string;
  section: 'business' | 'document' | 'customer' | 'items' | 'totals';
}

export interface StoredAppState {
  version: 1;
  profile: BusinessProfile;
  counters: NumberCounters;
  history: InvoiceDocument[];
}
