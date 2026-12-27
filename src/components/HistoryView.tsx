import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Copy,
  FilePlus2,
  FolderOpen,
  Search,
  Trash2,
} from 'lucide-react';
import type { InvoiceDocument } from '../types';
import { calculateDocumentTotals, formatNGN } from '../utils/calculations';
import { formatDisplayDate } from '../utils/storage';

interface HistoryViewProps {
  history: InvoiceDocument[];
  activeDocId: string;
  onOpen: (doc: InvoiceDocument) => void;
  onDuplicate: (doc: InvoiceDocument) => void;
  onConvert: (doc: InvoiceDocument) => void;
  onDelete: (id: string) => void;
  onCreateNew: () => void;
}

type FilterMode = 'all' | 'invoice' | 'quote';

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  activeDocId,
  onOpen,
  onDuplicate,
  onConvert,
  onDelete,
  onCreateNew,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...history]
      .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt))
      .filter((doc) => (filter === 'all' ? true : doc.type === filter))
      .filter((doc) => {
        if (!q) return true;
        return (
          doc.number.toLowerCase().includes(q) ||
          doc.customer.name.toLowerCase().includes(q) ||
          doc.customer.company.toLowerCase().includes(q)
        );
      });
  }, [history, filter, query]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Document History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Saved in this browser only. Reopen, edit, duplicate, or convert any quote to an invoice.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium whitespace-nowrap cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" aria-hidden="true" />
          New Invoice
        </button>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter saved documents"
          className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200 self-start"
        >
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'invoice', label: 'Invoices' },
              { id: 'quote', label: 'Quotes' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] px-3.5 rounded-md text-sm font-medium whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="history-search" className="sr-only">
            Search saved documents
          </label>
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="history-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search number or customer..."
            className="w-full min-h-[42px] pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
          />
        </div>
      </div>

      {/* List / Table */}
      <div className="mt-6">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white py-12 px-6 text-center">
            <p className="text-base font-medium text-slate-800">
              {history.length === 0 ? 'No saved documents yet' : 'No matching documents found'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {history.length === 0
                ? 'Save your first invoice or quote from the editor to build your local history.'
                : 'Try clearing the search term or switching the filter above.'}
            </p>
            {history.length === 0 && (
              <button
                type="button"
                onClick={onCreateNew}
                className="mt-4 inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                Create First Invoice
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Number</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Issue Date</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((doc) => {
                    const calc = calculateDocumentTotals(doc);
                    const isActive = doc.id === activeDocId;
                    const confirming = confirmDeleteId === doc.id;
                    return (
                      <tr
                        key={doc.id}
                        className={`border-b border-slate-100 last:border-b-0 ${
                          isActive ? 'bg-emerald-50/40' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {doc.number}
                          {doc.isSample && (
                            <span className="ml-2 font-sans text-xs font-normal text-amber-700">
                              Sample
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 capitalize whitespace-nowrap">
                          {doc.type}
                          {doc.convertedFromQuoteNumber && (
                            <span className="block text-xs text-slate-500">
                              from {doc.convertedFromQuoteNumber}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-medium text-slate-900">
                            {doc.customer.name || 'Unnamed customer'}
                          </span>
                          {doc.customer.company && (
                            <span className="block text-xs text-slate-500">
                              {doc.customer.company}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDisplayDate(doc.issueDate)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatNGN(calc.grandTotal)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpen(doc)}
                              className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap cursor-pointer"
                            >
                              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicate(doc)}
                              aria-label={`Duplicate ${doc.number}`}
                              className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              Duplicate
                            </button>
                            {doc.type === 'quote' && (
                              <button
                                type="button"
                                onClick={() => onConvert(doc)}
                                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-md border border-emerald-700 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium whitespace-nowrap cursor-pointer"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                                To Invoice
                              </button>
                            )}
                            {confirming ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDelete(doc.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2.5 min-h-[36px] rounded-md bg-red-700 text-white text-xs font-medium cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 min-h-[36px] rounded-md border border-slate-200 text-slate-600 text-xs font-medium cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(doc.id)}
                                aria-label={`Delete ${doc.number}`}
                                className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-slate-200 text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked rows */}
            <div className="md:hidden divide-y divide-slate-200">
              {filtered.map((doc) => {
                const calc = calculateDocumentTotals(doc);
                const confirming = confirmDeleteId === doc.id;
                return (
                  <div key={doc.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {doc.number}
                          <span className="ml-2 font-sans text-xs font-normal text-slate-500 capitalize">
                            · {doc.type}
                          </span>
                          {doc.isSample && (
                            <span className="ml-2 font-sans text-xs font-normal text-amber-700">
                              · Sample
                            </span>
                          )}
                        </p>
                        <p className="text-sm font-medium text-slate-800 mt-0.5 truncate">
                          {doc.customer.name || 'Unnamed customer'}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatDisplayDate(doc.issueDate)}
                        </p>
                      </div>
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                        {formatNGN(calc.grandTotal)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpen(doc)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-800 cursor-pointer"
                      >
                        <FolderOpen className="w-4 h-4" aria-hidden="true" />
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate(doc)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 cursor-pointer"
                      >
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        Duplicate
                      </button>
                      {doc.type === 'quote' && (
                        <button
                          type="button"
                          onClick={() => onConvert(doc)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-emerald-700 bg-emerald-50 text-sm font-medium text-emerald-800 cursor-pointer"
                        >
                          <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
                          To Invoice
                        </button>
                      )}
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(doc.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-3 min-h-[40px] rounded-lg bg-red-700 text-white text-sm font-medium cursor-pointer"
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 min-h-[40px] rounded-lg border border-slate-300 text-slate-700 text-sm font-medium cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(doc.id)}
                          className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border border-slate-200 text-red-700 text-sm font-medium cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
