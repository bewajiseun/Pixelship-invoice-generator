import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BusinessProfile } from '../types';
import { getReadableTextColor, normalizeHexColor } from '../utils/calculations';
import { processLogoUpload } from '../utils/image';

interface SaveResult {
  ok: boolean;
  error?: string;
}

interface BusinessProfileViewProps {
  profile: BusinessProfile;
  onChangeProfile: (updater: (prev: BusinessProfile) => BusinessProfile) => void;
  onSaveProfile: (nextProfile: BusinessProfile) => SaveResult;
  onClearToBlank: () => void;
  onLoadSample: () => void;
  onBackToEditor: () => void;
}

const ACCENT_PRESETS = [
  { name: 'Deep Emerald', value: '#047857' },
  { name: 'Slate Navy', value: '#0F172A' },
  { name: 'Ocean Teal', value: '#0F766E' },
  { name: 'Cobalt Blue', value: '#1D4ED8' },
  { name: 'Burgundy', value: '#9F1239' },
  { name: 'Charcoal', value: '#334155' },
];

export const BusinessProfileView: React.FC<BusinessProfileViewProps> = ({
  profile,
  onChangeProfile,
  onSaveProfile,
  onClearToBlank,
  onLoadSample,
  onBackToEditor,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoSuccess, setLogoSuccess] = useState<string | null>(null);
  const [hexInput, setHexInput] = useState(profile.accentColor);
  const [hexError, setHexError] = useState<string | null>(null);
  const [hasPendingEdit, setHasPendingEdit] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setHexInput(profile.accentColor);
  }, [profile.accentColor]);

  const effectiveAccent = normalizeHexColor(profile.accentColor) ?? '#047857';
  const effectiveAccentText = getReadableTextColor(effectiveAccent);

  const markEdited = () => {
    setHasPendingEdit(true);
    setSaveFeedback(null);
  };

  const update = <K extends keyof BusinessProfile>(
    key: K,
    value: BusinessProfile[K],
  ) => {
    onChangeProfile((prev) => ({
      ...prev,
      [key]: value,
      isSample: false,
    }));
    markEdited();
  };

  const handleHexTextChange = (raw: string) => {
    setHexInput(raw);
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      setHexError(null);
      update('accentColor', normalized);
    } else if (raw.trim() === '') {
      setHexError('Enter a hex colour such as #047857.');
    } else {
      setHexError('Use a valid 3- or 6-digit hex colour (e.g. #047857).');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoError(null);
    setLogoSuccess(null);
    try {
      const processed = await processLogoUpload(file);
      onChangeProfile((prev) => ({
        ...prev,
        logoDataUrl: processed.dataUrl,
        logoName: processed.name,
        isSample: false,
      }));
      setLogoSuccess(`Uploaded ${processed.name}. Click Save changes to confirm.`);
      markEdited();
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Unable to upload logo.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = (goToEditorAfter = false) => {
    if (!profile.name.trim()) {
      setSaveFeedback({
        type: 'error',
        message: 'Enter your business name before saving.',
      });
      nameInputRef.current?.focus();
      nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const normalizedAccent = normalizeHexColor(hexInput) ?? normalizeHexColor(profile.accentColor);
    if (!normalizedAccent) {
      setHexError('Use a valid 3- or 6-digit hex colour (e.g. #047857).');
      setSaveFeedback({
        type: 'error',
        message: 'Fix the brand accent colour before saving.',
      });
      return;
    }

    const finalProfile: BusinessProfile = {
      ...profile,
      accentColor: normalizedAccent,
      isSample: false,
    };

    const result = onSaveProfile(finalProfile);
    if (!result.ok) {
      setSaveFeedback({
        type: 'error',
        message: result.error || 'Could not save your business profile in this browser.',
      });
      return;
    }

    setHexError(null);
    setHexInput(normalizedAccent);
    setLogoSuccess(null);
    setHasPendingEdit(false);
    setSaveFeedback({
      type: 'success',
      message: 'Business profile saved. Your logo, colour, and details now apply to every invoice and quote.',
    });

    if (goToEditorAfter) {
      onBackToEditor();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSave(false);
  };

  const hasReg = Boolean(profile.rcNumber.trim() || profile.tin.trim());

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="max-w-4xl mx-auto px-4 sm:px-6 py-8"
    >
      {/* Top Heading + Save Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Business Profile
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Changes update your invoice preview automatically and are saved in this browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            Save changes
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <Eye className="w-4 h-4" aria-hidden="true" />
            Save &amp; view invoice
          </button>
        </div>
      </div>

      {/* Save Feedback / Unsaved Notice */}
      {saveFeedback && (
        <div
          role={saveFeedback.type === 'error' ? 'alert' : 'status'}
          aria-live={saveFeedback.type === 'error' ? 'assertive' : 'polite'}
          className={`mt-5 rounded-lg border p-3.5 text-sm flex flex-wrap items-center justify-between gap-3 ${
            saveFeedback.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-900'
              : 'border-emerald-300 bg-emerald-50 text-emerald-950'
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {saveFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            {saveFeedback.message}
          </span>
          {saveFeedback.type === 'success' && (
            <button
              type="button"
              onClick={onBackToEditor}
              className="font-semibold underline underline-offset-2 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
            >
              Open invoice preview
            </button>
          )}
        </div>
      )}

      {!saveFeedback && hasPendingEdit && (
        <div className="mt-5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
          <span>You have edited your profile. Click Save changes to confirm and lock it in this browser.</span>
          <button
            type="submit"
            className="text-emerald-800 font-semibold hover:underline cursor-pointer"
          >
            Save now
          </button>
        </div>
      )}

      {/* Live Header Preview */}
      <section aria-labelledby="live-brand-preview-heading" className="mt-6">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 id="live-brand-preview-heading" className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Live Invoice Header Preview
          </h2>
          <span className="text-xs text-slate-500">Updates immediately</span>
        </div>
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
          <div
            className="px-5 py-5 flex flex-wrap items-center justify-between gap-4"
            style={{ backgroundColor: effectiveAccent, color: effectiveAccentText }}
          >
            <div className="flex items-center gap-4 min-w-0">
              {profile.logoDataUrl && (
                <div className="bg-white rounded-md p-1.5 shrink-0 flex items-center justify-center">
                  <img
                    src={profile.logoDataUrl}
                    alt={`${profile.name || 'Business'} logo preview`}
                    className="max-h-12 max-w-[110px] object-contain"
                  />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-lg font-bold tracking-tight truncate">
                  {profile.name || 'Your Business Name'}
                </p>
                {(profile.address || profile.phone || profile.email) && (
                  <p className="text-xs opacity-90 mt-0.5 truncate">
                    {[profile.address, profile.phone, profile.email].filter(Boolean).join(' · ')}
                  </p>
                )}
                {hasReg && (
                  <p className="text-[11px] font-mono opacity-85 mt-0.5">
                    {[
                      profile.rcNumber ? `RC: ${profile.rcNumber}` : '',
                      profile.tin ? `TIN: ${profile.tin}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-base font-bold tracking-wide">INVOICE</p>
              <p className="text-xs font-mono opacity-90">INV-0001</p>
            </div>
          </div>
          {(profile.bankName || profile.accountName || profile.accountNumber || profile.footerNote) && (
            <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span className="truncate">
                {[profile.bankName, profile.accountName, profile.accountNumber]
                  .filter(Boolean)
                  .join(' · ') || 'No bank details yet'}
              </span>
              {profile.footerNote && <span className="truncate text-slate-500">{profile.footerNote}</span>}
            </div>
          )}
        </div>
      </section>

      {/* Privacy notice */}
      <div className="mt-6 flex items-start gap-2.5 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg p-4">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <p className="font-medium text-slate-900">Stored on this device only</p>
          <p className="text-slate-600 mt-0.5">
            Your logo, business details, RC/TIN, and bank account details stay inside your browser and are never sent to any external server or API.
          </p>
        </div>
      </div>

      {profile.isSample && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
          <span>Currently showing sample business details. Replace them with your own or start blank.</span>
          <button
            type="button"
            onClick={() => {
              onClearToBlank();
              setLogoSuccess(null);
              setLogoError(null);
              setSaveFeedback(null);
              setHasPendingEdit(true);
            }}
            className="font-semibold underline underline-offset-2 hover:text-amber-800 whitespace-nowrap min-h-[36px] cursor-pointer"
          >
            Clear sample fields
          </button>
        </div>
      )}

      <div className="mt-8 space-y-8">
        {/* Logo upload */}
        <section aria-labelledby="profile-logo-heading" className="pb-6 border-b border-slate-200">
          <h2 id="profile-logo-heading" className="text-base font-semibold text-slate-900 mb-3">
            Business Logo
          </h2>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-36 h-20 rounded-lg border border-slate-300 bg-white flex items-center justify-center overflow-hidden p-2 shrink-0">
              {profile.logoDataUrl ? (
                <img
                  src={profile.logoDataUrl}
                  alt={`${profile.name || 'Business'} logo`}
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">No logo yet</span>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={fileInputRef}
                  id="logo-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,.png,.jpg,.jpeg,.svg"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <label
                  htmlFor="logo-file-input"
                  className="inline-flex items-center gap-2 px-4 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 cursor-pointer"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  {profile.logoDataUrl ? 'Replace logo' : 'Upload logo'}
                </label>
                {profile.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeProfile((prev) => ({
                        ...prev,
                        logoDataUrl: null,
                        logoName: null,
                        isSample: false,
                      }));
                      setLogoSuccess('Logo removed. Click Save changes to confirm.');
                      markEdited();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[44px] rounded-lg border border-slate-200 text-red-700 hover:bg-red-50 text-sm font-medium cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">
                PNG, JPG, or SVG. Large images are automatically resized for fast local storage.
              </p>
              {logoSuccess && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {logoSuccess}
                </p>
              )}
              {logoError && (
                <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {logoError}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Identity */}
        <section aria-labelledby="profile-identity-heading" className="pb-6 border-b border-slate-200 space-y-4">
          <h2 id="profile-identity-heading" className="text-base font-semibold text-slate-900">
            Business Identity &amp; Contact
          </h2>

          <div>
            <label htmlFor="business-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Business name <span className="text-red-700">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="business-name"
              type="text"
              required
              value={profile.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="e.g. Pixelship Printworks Ltd"
              className={`w-full min-h-[44px] px-3 rounded-lg border bg-white text-sm text-slate-900 ${
                !profile.name.trim() ? 'border-amber-400' : 'border-slate-300'
              }`}
            />
          </div>

          <div>
            <label htmlFor="business-address" className="block text-sm font-medium text-slate-700 mb-1.5">
              Business address
            </label>
            <textarea
              id="business-address"
              rows={2}
              value={profile.address}
              onChange={(e) => update('address', e.target.value)}
              placeholder="Street address, city, state, Nigeria"
              className="w-full py-2.5 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="business-phone" className="block text-sm font-medium text-slate-700 mb-1.5">
                Phone number
              </label>
              <input
                id="business-phone"
                type="tel"
                value={profile.phone}
                onChange={(e) => update('phone', e.target.value)}
                placeholder="+234 803 000 0000"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="business-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                Email address
              </label>
              <input
                id="business-email"
                type="email"
                value={profile.email}
                onChange={(e) => update('email', e.target.value)}
                placeholder="billing@yourbusiness.ng"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="business-rc" className="block text-sm font-medium text-slate-700 mb-1.5">
                RC number (optional)
              </label>
              <input
                id="business-rc"
                type="text"
                value={profile.rcNumber}
                onChange={(e) => update('rcNumber', e.target.value)}
                placeholder="e.g. RC 1842905"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="business-tin" className="block text-sm font-medium text-slate-700 mb-1.5">
                TIN (optional)
              </label>
              <input
                id="business-tin"
                type="text"
                value={profile.tin}
                onChange={(e) => update('tin', e.target.value)}
                placeholder="e.g. 23491820-0001"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900"
              />
            </div>
          </div>
        </section>

        {/* Bank payment details */}
        <section aria-labelledby="profile-bank-heading" className="pb-6 border-b border-slate-200 space-y-4">
          <h2 id="profile-bank-heading" className="text-base font-semibold text-slate-900">
            Bank Account for Payment
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bank-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                Bank name
              </label>
              <input
                id="bank-name"
                type="text"
                value={profile.bankName}
                onChange={(e) => update('bankName', e.target.value)}
                placeholder="e.g. Guaranty Trust Bank (GTBank)"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="bank-account-number" className="block text-sm font-medium text-slate-700 mb-1.5">
                Account number
              </label>
              <input
                id="bank-account-number"
                type="text"
                inputMode="numeric"
                value={profile.accountNumber}
                onChange={(e) => update('accountNumber', e.target.value)}
                placeholder="10-digit NUBAN"
                className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm text-slate-900 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bank-account-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              Account name
            </label>
            <input
              id="bank-account-name"
              type="text"
              value={profile.accountName}
              onChange={(e) => update('accountName', e.target.value)}
              placeholder="Account holder name"
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            />
          </div>
        </section>

        {/* Branding & footer */}
        <section aria-labelledby="profile-brand-heading" className="pb-6 border-b border-slate-200 space-y-4">
          <h2 id="profile-brand-heading" className="text-base font-semibold text-slate-900">
            Brand Accent &amp; Footer
          </h2>

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-2">
              Brand accent colour
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => {
                const selected = effectiveAccent.toLowerCase() === preset.value.toLowerCase();
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-label={`${preset.name} (${preset.value})`}
                    aria-pressed={selected}
                    onClick={() => {
                      setHexError(null);
                      setHexInput(preset.value);
                      update('accentColor', preset.value);
                    }}
                    className={`w-10 h-10 rounded-lg border-2 flex items-center justify-center transition-transform cursor-pointer ${
                      selected ? 'border-slate-900 scale-105' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: preset.value }}
                  >
                    {selected && <Check className="w-4 h-4 text-white" aria-hidden="true" />}
                  </button>
                );
              })}
              <div className="flex items-center gap-2 ml-1">
                <label htmlFor="accent-color-picker" className="sr-only">
                  Custom brand accent colour picker
                </label>
                <input
                  id="accent-color-picker"
                  type="color"
                  value={effectiveAccent}
                  onChange={(e) => {
                    const next = e.target.value.toUpperCase();
                    setHexError(null);
                    setHexInput(next);
                    update('accentColor', next);
                  }}
                  className="w-10 h-10 rounded-lg border border-slate-300 bg-white cursor-pointer"
                />
                <label htmlFor="accent-color-hex" className="sr-only">
                  Brand accent colour hex code
                </label>
                <input
                  id="accent-color-hex"
                  type="text"
                  value={hexInput}
                  onChange={(e) => handleHexTextChange(e.target.value)}
                  placeholder="#047857"
                  className={`w-28 min-h-[40px] px-2.5 rounded-lg border bg-white font-mono text-xs uppercase text-slate-900 ${
                    hexError ? 'border-red-500' : 'border-slate-300'
                  }`}
                />
              </div>
            </div>
            {hexError && (
              <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {hexError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="business-footer" className="block text-sm font-medium text-slate-700 mb-1.5">
              Footer note or tagline
            </label>
            <input
              id="business-footer"
              type="text"
              value={profile.footerNote}
              onChange={(e) => update('footerNote', e.target.value)}
              placeholder="e.g. Thank you for choosing Pixelship Printworks Ltd."
              className="w-full min-h-[44px] px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            />
          </div>
        </section>

        {/* Bottom Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onLoadSample();
              setLogoSuccess(null);
              setLogoError(null);
              setHexError(null);
              setHasPendingEdit(false);
              setSaveFeedback({
                type: 'success',
                message: 'Sample business profile loaded and applied.',
              });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Load sample profile
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              Save changes
            </button>
            <button
              type="button"
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              Save &amp; view invoice
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};
