import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Copy,
  Download,
  FilePlus2,
  Save,
} from 'lucide-react';
import { BusinessProfileView } from './components/BusinessProfileView';
import { DocumentEditor } from './components/DocumentEditor';
import { DocumentPreview } from './components/DocumentPreview';
import { HistoryView } from './components/HistoryView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import type {
  BusinessProfile,
  DocumentType,
  InvoiceDocument,
  NumberCounters,
  ValidationIssue,
} from './types';
import { calculateDocumentTotals } from './utils/calculations';
import { exportDocumentPdf } from './utils/pdfExport';
import {
  addDaysISO,
  bumpCounterIfMatching,
  createBlankDocument,
  createEmptyProfile,
  createId,
  createSampleInvoice,
  createSampleProfile,
  formatDocumentNumber,
  getTodayISO,
  loadInitialState,
  parseSequenceFromNumber,
  saveStateToStorage,
} from './utils/storage';
import { copyTextSafely, formatDocumentAsPlainText } from './utils/textExport';
import { validateDocument } from './utils/validation';

type ActiveView = 'editor' | 'profile' | 'history';

interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

export default function App() {
  const initialRef = useRef<ReturnType<typeof loadInitialState> | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialState();
  }
  const initial = initialRef.current;

  const [view, setView] = useState<ActiveView>('editor');
  const [profile, setProfile] = useState<BusinessProfile>(initial.profile);
  const [counters, setCounters] = useState<NumberCounters>(initial.counters);
  const [history, setHistory] = useState<InvoiceDocument[]>(initial.history);
  const [activeDoc, setActiveDoc] = useState<InvoiceDocument>(() => {
    const first = initial.history[0];
    return first ? structuredClone(first) : createSampleInvoice();
  });

  const [showErrors, setShowErrors] = useState(false);
  const [errorFocusTick, setErrorFocusTick] = useState(0);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const previewSectionRef = useRef<HTMLDivElement>(null);
  const editorSectionRef = useRef<HTMLDivElement>(null);

  const showToast = (message: string, tone: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const result = saveStateToStorage({
      version: 1,
      profile,
      counters,
      history,
    });
    if (!result.ok && result.error) {
      showToast(result.error, 'error');
    }
  }, [profile, counters, history]);

  const calc = useMemo(() => calculateDocumentTotals(activeDoc), [activeDoc]);
  const issues = useMemo(
    () => validateDocument(profile, activeDoc),
    [profile, activeDoc],
  );

  const triggerValidationFailure = () => {
    setShowErrors(true);
    setErrorFocusTick((t) => t + 1);
    if (view !== 'editor') setView('editor');
  };

  const upsertHistoryDoc = (docToSave: InvoiceDocument) => {
    const now = new Date().toISOString();
    const stamped: InvoiceDocument = {
      ...docToSave,
      updatedAt: now,
      createdAt: docToSave.createdAt || now,
    };
    setHistory((prev) => {
      const idx = prev.findIndex((d) => d.id === stamped.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = stamped;
        return next;
      }
      return [stamped, ...prev];
    });
    setCounters((prev) => bumpCounterIfMatching(prev, stamped.type, stamped.number));
    return stamped;
  };

  const handleSaveDocument = () => {
    if (issues.length > 0) {
      triggerValidationFailure();
      showToast(
        `Please fix ${issues.length} ${issues.length === 1 ? 'issue' : 'issues'} before saving.`,
        'error',
      );
      return;
    }
    const saved = upsertHistoryDoc(activeDoc);
    setActiveDoc(saved);
    setShowErrors(false);
    showToast(`${saved.number} saved to local history.`);
  };

  const handleDownloadPdf = async () => {
    if (issues.length > 0) {
      triggerValidationFailure();
      showToast(
        `Please fix ${issues.length} ${issues.length === 1 ? 'issue' : 'issues'} before downloading PDF.`,
        'error',
      );
      return;
    }
    setExportingPdf(true);
    try {
      const filename = await exportDocumentPdf(profile, activeDoc, calc);
      upsertHistoryDoc(activeDoc);
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Could not generate the PDF. Please check your logo image and try again.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleCopyPlainText = async () => {
    if (issues.length > 0) {
      triggerValidationFailure();
      showToast(
        `Please fix ${issues.length} ${issues.length === 1 ? 'issue' : 'issues'} before copying text.`,
        'error',
      );
      return;
    }
    const text = formatDocumentAsPlainText(profile, activeDoc, calc);
    const ok = await copyTextSafely(text);
    if (ok) {
      showToast('Copied plain text for WhatsApp or email.');
    } else {
      showToast('Clipboard access was blocked by this browser.', 'error');
    }
  };

  const handleChangeDocType = (nextType: DocumentType) => {
    setActiveDoc((prev) => {
      if (prev.type === nextType) return prev;
      // Only auto-switch number if it follows standard prefix formatting
      const matchesOldSeq = parseSequenceFromNumber(prev.number, prev.type) !== null;
      const nextSeq =
        nextType === 'invoice' ? counters.nextInvoiceSeq : counters.nextQuoteSeq;
      const nextNumber = matchesOldSeq
        ? formatDocumentNumber(nextType, nextSeq)
        : prev.number;

      const today = getTodayISO();
      const issueDate = prev.issueDate || today;
      const secondaryDate =
        prev.secondaryDate && prev.secondaryDate >= issueDate
          ? prev.secondaryDate
          : addDaysISO(issueDate, nextType === 'invoice' ? 14 : 30);

      return {
        ...prev,
        type: nextType,
        number: nextNumber,
        secondaryDate,
        isSample: false,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleNewDocument = (type: DocumentType = 'invoice') => {
    const fresh = createBlankDocument(type, counters, activeDoc.template);
    setActiveDoc(fresh);
    setShowErrors(false);
    setView('editor');
    showToast(`Started new ${type} ${fresh.number}.`);
  };

  const convertQuoteObjectToInvoice = (sourceQuote: InvoiceDocument) => {
    const invNumber = formatDocumentNumber('invoice', counters.nextInvoiceSeq);
    const issueDate = getTodayISO();
    const dueDate =
      sourceQuote.secondaryDate && sourceQuote.secondaryDate >= issueDate
        ? sourceQuote.secondaryDate
        : addDaysISO(issueDate, 14);
    const now = new Date().toISOString();

    const converted: InvoiceDocument = {
      ...structuredClone(sourceQuote),
      id: createId('doc'),
      type: 'invoice',
      number: invNumber,
      issueDate,
      secondaryDate: dueDate,
      convertedFromQuoteNumber: sourceQuote.number,
      createdAt: now,
      updatedAt: now,
      isSample: false,
    };

    setCounters((prev) => bumpCounterIfMatching(prev, 'invoice', invNumber));
    setHistory((prev) => [converted, ...prev]);
    setActiveDoc(converted);
    setShowErrors(false);
    setView('editor');
    showToast(`Converted ${sourceQuote.number} to invoice ${invNumber}.`);
  };

  const handleDuplicate = (source: InvoiceDocument) => {
    const seq =
      source.type === 'invoice' ? counters.nextInvoiceSeq : counters.nextQuoteSeq;
    const nextNumber = formatDocumentNumber(source.type, seq);
    const now = new Date().toISOString();
    const dup: InvoiceDocument = {
      ...structuredClone(source),
      id: createId('doc'),
      number: nextNumber,
      issueDate: getTodayISO(),
      secondaryDate: addDaysISO(getTodayISO(), source.type === 'invoice' ? 14 : 30),
      createdAt: now,
      updatedAt: now,
      isSample: false,
    };
    setCounters((prev) => bumpCounterIfMatching(prev, dup.type, dup.number));
    setHistory((prev) => [dup, ...prev]);
    setActiveDoc(dup);
    setShowErrors(false);
    setView('editor');
    showToast(`Duplicated as ${dup.number}.`);
  };

  const handleOpenHistoryDoc = (doc: InvoiceDocument) => {
    setActiveDoc(structuredClone(doc));
    setShowErrors(false);
    setView('editor');
  };

  const handleDeleteHistoryDoc = (id: string) => {
    setHistory((prev) => prev.filter((d) => d.id !== id));
    showToast('Document removed from local history.');
  };

  const handleJumpToIssue = (issue: ValidationIssue) => {
    if (issue.fieldId === 'business-name') {
      setView('profile');
      window.setTimeout(() => {
        const el = document.getElementById('business-name');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus();
      }, 60);
      return;
    }
    if (view !== 'editor') setView('editor');
    window.setTimeout(() => {
      const el = document.getElementById(issue.fieldId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
    }, 60);
  };

  const scrollToRef = (ref: React.RefObject<HTMLDivElement | null>) => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setView('editor');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          PixelShip
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6 text-sm font-medium">
          {(
            [
              { id: 'editor', label: 'Editor' },
              { id: 'profile', label: 'Business Profile' },
              { id: 'history', label: `History (${history.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
              className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id
                  ? 'border-emerald-700 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{exportingPdf ? 'Exporting…' : 'Download PDF'}</span>
          </button>
        </div>
      </header>

      {/* Mobile navigation strip (below header, non-sticky) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print md:hidden bg-white border-b border-slate-200 px-3 py-2 grid grid-cols-3 gap-1"
      >
        {(
          [
            { id: 'editor', label: 'Editor' },
            { id: 'profile', label: 'Profile' },
            { id: 'history', label: `History (${history.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            aria-current={view === item.id ? 'page' : undefined}
            className={`min-h-[40px] rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
              view === item.id
                ? 'bg-emerald-50 text-emerald-800'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Screen-reader & visual toast */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full max-w-md flex justify-center"
      >
        {toast && (
          <div
            className={`pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium shadow-md border ${
              toast.tone === 'error'
                ? 'bg-red-900 text-white border-red-800'
                : 'bg-slate-900 text-white border-slate-800'
            }`}
          >
            {toast.tone === 'success' && <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />}
            <span>{toast.message}</span>
          </div>
        )}
      </div>

      <OfflineIndicator />

      {/* Main Content */}
      <main id="top" className="flex-1">
        {view === 'editor' && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
            {/* Workspace Toolbar */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-slate-200">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  {activeDoc.type === 'invoice' ? 'Invoice' : 'Quote'}{' '}
                  <span className="font-mono tabular-nums">{activeDoc.number}</span>
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  {activeDoc.isSample || profile.isSample
                    ? 'Sample data loaded · Stored in this browser only · A4 PDF'
                    : 'Stored in this browser only · A4 PDF'}
                  {activeDoc.convertedFromQuoteNumber
                    ? ` · From ${activeDoc.convertedFromQuoteNumber}`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleNewDocument(activeDoc.type)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                  New
                </button>
                <button
                  type="button"
                  onClick={handleSaveDocument}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={handleCopyPlainText}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  Copy text
                </button>
                <PWAInstallButton />
                {activeDoc.type === 'quote' && (
                  <button
                    type="button"
                    onClick={() => convertQuoteObjectToInvoice(activeDoc)}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-lg border border-emerald-700 bg-emerald-50 hover:bg-emerald-100 text-sm font-medium text-emerald-800 whitespace-nowrap cursor-pointer"
                  >
                    <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
                    Convert to invoice
                  </button>
                )}
              </div>
            </div>

            {/* Mobile quick-jump pills removed; plain buttons for Edit / Preview */}
            <div className="no-print lg:hidden mb-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => scrollToRef(editorSectionRef)}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 cursor-pointer"
              >
                Edit details
              </button>
              <button
                type="button"
                onClick={() => scrollToRef(previewSectionRef)}
                className="min-h-[42px] rounded-lg border border-emerald-700 bg-emerald-50 text-sm font-medium text-emerald-800 cursor-pointer"
              >
                Jump to preview
              </button>
            </div>

            {/* Split Editor + Live A4 Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div
                ref={editorSectionRef}
                className="no-print lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-6"
              >
                <DocumentEditor
                  profile={profile}
                  doc={activeDoc}
                  calc={calc}
                  issues={issues}
                  showErrors={showErrors}
                  errorFocusTick={errorFocusTick}
                  onChangeDoc={setActiveDoc}
                  onChangeType={handleChangeDocType}
                  onConvertToInvoice={() => convertQuoteObjectToInvoice(activeDoc)}
                  onJumpToIssue={handleJumpToIssue}
                  onOpenProfile={() => setView('profile')}
                />
              </div>

              <div
                ref={previewSectionRef}
                className="lg:col-span-7 lg:sticky lg:top-6 space-y-3"
              >
                <div className="no-print flex items-center justify-between gap-2 px-1">
                  <span className="text-sm font-semibold text-slate-800">
                    Live A4 Preview
                  </span>
                  <span className="text-xs text-slate-500 capitalize">
                    {activeDoc.template} layout · 210 × 297 mm
                  </span>
                </div>
                <DocumentPreview profile={profile} doc={activeDoc} calc={calc} />
              </div>
            </div>
          </div>
        )}

        {view === 'profile' && (
          <BusinessProfileView
            profile={profile}
            onChangeProfile={setProfile}
            onSaveProfile={(nextProfile) => {
              setProfile(nextProfile);
              const result = saveStateToStorage({
                version: 1,
                profile: nextProfile,
                counters,
                history,
              });
              if (result.ok) {
                showToast('Business profile saved and applied to your documents.');
              } else if (result.error) {
                showToast(result.error, 'error');
              }
              return result;
            }}
            onClearToBlank={() => {
              setProfile(createEmptyProfile());
              showToast('Cleared sample business profile.');
            }}
            onLoadSample={() => {
              const sample = createSampleProfile();
              setProfile(sample);
              saveStateToStorage({
                version: 1,
                profile: sample,
                counters,
                history,
              });
              showToast('Loaded sample business profile.');
            }}
            onBackToEditor={() => setView('editor')}
          />
        )}

        {view === 'history' && (
          <HistoryView
            history={history}
            activeDocId={activeDoc.id}
            onOpen={handleOpenHistoryDoc}
            onDuplicate={handleDuplicate}
            onConvert={convertQuoteObjectToInvoice}
            onDelete={handleDeleteHistoryDoc}
            onCreateNew={() => handleNewDocument('invoice')}
          />
        )}
      </main>

      {/* Honest Disclaimer Footer */}
      <footer className="no-print mt-12 border-t border-slate-200 bg-white px-4 sm:px-6 py-5">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            This generator does not replace professional accounting or tax advice. Confirm VAT and statutory requirements with a qualified adviser.
          </p>
          <p className="shrink-0">
            Bank details stay on this device and are never sent anywhere.
          </p>
        </div>
      </footer>
    </div>
  );
}
