import type {
  BusinessProfile,
  DocumentType,
  InvoiceDocument,
  NumberCounters,
  StoredAppState,
} from '../types';

const STORAGE_KEY = 'pixelship_local_state_v1';
const LEGACY_STORAGE_KEY = 'nairabill_local_state_v1';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return getTodayISO();
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDocumentNumber(type: DocumentType, seq: number): string {
  const prefix = type === 'invoice' ? 'INV' : 'QT';
  return `${prefix}-${String(Math.max(1, seq)).padStart(4, '0')}`;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return date.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function createSampleProfile(): BusinessProfile {
  return {
    logoDataUrl: null,
    logoName: null,
    name: 'Pixelship Printworks Ltd',
    address: '08 Custom Road, Ikotun, Lagos, Nigeria',
    phone: '+234 8069460959',
    email: 'payments@pixelshipprintworks.ng',
    rcNumber: 'RC 1842905',
    tin: '23491820-0001',
    bankName: 'Guaranty Trust Bank (GTBank)',
    accountName: 'Pixelship Printworks Ltd',
    accountNumber: '0123456789',
    accentColor: '#047857',
    footerNote: 'Thank you for doing business with Pixelship Printworks Ltd.',
    isSample: false,
  };
}

export function createEmptyProfile(): BusinessProfile {
  return {
    logoDataUrl: null,
    logoName: null,
    name: '',
    address: '',
    phone: '',
    email: '',
    rcNumber: '',
    tin: '',
    bankName: '',
    accountName: '',
    accountNumber: '',
    accentColor: '#047857',
    footerNote: '',
    isSample: false,
  };
}

export function createSampleInvoice(): InvoiceDocument {
  const issueDate = getTodayISO();
  const now = new Date().toISOString();
  return {
    id: 'doc_sample_inv_0001',
    type: 'invoice',
    number: 'INV-0001',
    template: 'classic',
    issueDate,
    secondaryDate: addDaysISO(issueDate, 14),
    customer: {
      name: 'Adaobi Okonkwo (Sample)',
      company: 'Kolawole Events Co.',
      address: '28 Admiralty Way, Lekki Phase 1, Lagos',
      phone: '+234 809 000 5511',
      email: 'adaobi@kolawoleevents.ng',
    },
    items: [
      {
        id: 'item_sample_1',
        description: 'Branded T-shirts',
        quantity: '20',
        unitPrice: '4500',
      },
      {
        id: 'item_sample_2',
        description: 'Delivery',
        quantity: '1',
        unitPrice: '7500',
      },
    ],
    discountType: 'percent',
    discountValue: '5',
    vatEnabled: false,
    paymentTerms: 'Payment due within 14 days via bank transfer. Quote the invoice number as your payment reference.',
    notes: 'Sample invoice pre-loaded so you can preview totals, switch templates, and export right away.',
    createdAt: now,
    updatedAt: now,
    isSample: true,
  };
}

export function createSampleQuote(): InvoiceDocument {
  const issueDate = getTodayISO();
  const now = new Date().toISOString();
  return {
    id: 'doc_sample_qt_0001',
    type: 'quote',
    number: 'QT-0001',
    template: 'modern',
    issueDate,
    secondaryDate: addDaysISO(issueDate, 30),
    customer: {
      name: 'Ibrahim Bello (Sample)',
      company: 'Savannah Tech Hub',
      address: '7 Aminu Kano Crescent, Wuse II, Abuja',
      phone: '+234 802 000 8822',
      email: 'procurement@savannahtech.ng',
    },
    items: [
      {
        id: 'item_qt_1',
        description: 'Conference Tote Bags (Screen-printed)',
        quantity: '50',
        unitPrice: '2800',
      },
      {
        id: 'item_qt_2',
        description: 'Roll-up Banner Stands (2m × 0.85m)',
        quantity: '2',
        unitPrice: '32500',
      },
      {
        id: 'item_qt_3',
        description: 'Interstate Courier to Abuja',
        quantity: '1',
        unitPrice: '15000',
      },
    ],
    discountType: 'fixed',
    discountValue: '10000',
    vatEnabled: true,
    paymentTerms: '60% mobilisation deposit required to commence printing; balance before dispatch.',
    notes: 'Sample quote — open and click "Convert to Invoice" to try one-tap conversion.',
    createdAt: now,
    updatedAt: now,
    isSample: true,
  };
}

export function createBlankDocument(
  type: DocumentType,
  counters: NumberCounters,
  template: InvoiceDocument['template'] = 'classic',
): InvoiceDocument {
  const issueDate = getTodayISO();
  const now = new Date().toISOString();
  const seq = type === 'invoice' ? counters.nextInvoiceSeq : counters.nextQuoteSeq;
  return {
    id: createId('doc'),
    type,
    number: formatDocumentNumber(type, seq),
    template,
    issueDate,
    secondaryDate: addDaysISO(issueDate, type === 'invoice' ? 14 : 30),
    customer: {
      name: '',
      company: '',
      address: '',
      phone: '',
      email: '',
    },
    items: [
      {
        id: createId('item'),
        description: '',
        quantity: '1',
        unitPrice: '',
      },
    ],
    discountType: 'percent',
    discountValue: '',
    vatEnabled: false,
    paymentTerms:
      type === 'invoice'
        ? 'Payment due within 14 days via bank transfer.'
        : 'Prices valid until the date stated above.',
    notes: '',
    createdAt: now,
    updatedAt: now,
    isSample: false,
  };
}

export function loadInitialState(): StoredAppState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredAppState>;
      if (parsed && parsed.profile && parsed.counters && Array.isArray(parsed.history)) {
        const mergedProfile: BusinessProfile = {
          ...createEmptyProfile(),
          ...parsed.profile,
        };
        const isLegacySampleName =
          mergedProfile.name === 'Zuri Printworks Ltd (Sample)' ||
          mergedProfile.name === 'Zuri Printworks Ltd';
        if (isLegacySampleName || mergedProfile.isSample) {
          mergedProfile.name = 'Pixelship Printworks Ltd';
          mergedProfile.address = '08 Custom Road, Ikotun, Lagos, Nigeria';
          mergedProfile.phone = '+234 8069460959';
          mergedProfile.email = 'payments@pixelshipprintworks.ng';
          if (mergedProfile.accountName === 'Zuri Printworks Ltd') {
            mergedProfile.accountName = 'Pixelship Printworks Ltd';
          }
          if (
            mergedProfile.footerNote ===
            'Sample business profile — replace with your own details in Business Profile.'
          ) {
            mergedProfile.footerNote =
              'Thank you for doing business with Pixelship Printworks Ltd.';
          }
          mergedProfile.isSample = false;
        }
        return {
          version: 1,
          profile: mergedProfile,
          counters: {
            nextInvoiceSeq: Math.max(1, Number(parsed.counters.nextInvoiceSeq) || 1),
            nextQuoteSeq: Math.max(1, Number(parsed.counters.nextQuoteSeq) || 1),
          },
          history: parsed.history,
        };
      }
    }
  } catch {
    // Fall through to default sample state if storage is unavailable or corrupt
  }

  return {
    version: 1,
    profile: createSampleProfile(),
    counters: {
      nextInvoiceSeq: 2,
      nextQuoteSeq: 2,
    },
    history: [createSampleInvoice(), createSampleQuote()],
  };
}

export function saveStateToStorage(state: StoredAppState): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Could not save to this browser because local storage is full or unavailable. Try removing or replacing a large logo.',
    };
  }
}

export function parseSequenceFromNumber(num: string, type: DocumentType): number | null {
  const prefix = type === 'invoice' ? 'INV-' : 'QT-';
  if (!num.startsWith(prefix)) return null;
  const parsed = Number.parseInt(num.slice(prefix.length), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function bumpCounterIfMatching(
  counters: NumberCounters,
  type: DocumentType,
  docNumber: string,
): NumberCounters {
  const seq = parseSequenceFromNumber(docNumber, type);
  if (seq === null) return counters;
  if (type === 'invoice' && seq >= counters.nextInvoiceSeq) {
    return { ...counters, nextInvoiceSeq: seq + 1 };
  }
  if (type === 'quote' && seq >= counters.nextQuoteSeq) {
    return { ...counters, nextQuoteSeq: seq + 1 };
  }
  return counters;
}
