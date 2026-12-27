# PixelShip — Invoice & Quote Generator

A privacy-first Invoice and Quote Generator built for Nigerian small businesses. Create polished **A4** invoices and quotes with live preview, full-precision **NGN** calculations, optional **7.5% VAT**, automatic **amount in words**, vector PDF downloads, WhatsApp-ready plain-text export, one-tap quote-to-invoice conversion, and local browser history—with zero external APIs or servers.

## Features

- **Business Profile (Saved Locally):** Upload a PNG, JPG, or SVG logo; configure business name, address, phone, email, optional RC number and TIN, Nigerian bank transfer details, brand accent colour (presets, colour picker, or hex code), and footer tagline. Includes a live header preview and explicit **Save changes** / **Save & view invoice** actions.
- **Three A4 Templates:**
  - **Classic** — Logo top left, structured metadata, ruled ledger table.
  - **Modern** — Brand-colour header band with automatic text contrast.
  - **Minimal** — Clean black-on-white typography with a brand-accent divider rule.
- **Document Creation:**
  - Toggle between **Invoice** (`Due date`, `INV-0001`) and **Quote** (`Valid until`, `QT-0001`).
  - Customer name, company, address, phone, and email.
  - Line items with description, quantity, unit price (`NGN`), add, remove, and move-up/move-down reordering.
  - Optional discount as **percentage (`%`)** or **fixed `NGN` amount**.
  - **VAT at 7.5%** toggle (off by default).
  - Payment terms and notes.
- **Full-Precision Calculations & Amount in Words:** Calculates at full precision before half-up rounding to 2 decimal places (`NGN`) for display and converts the grand total into Nigerian English words (e.g., *"Ninety-nine thousand, five hundred and seventy-one naira, eighty-eight kobo only"*).
- **Outputs & Workflow:**
  - Live side-by-side **A4 (`210mm × 297mm`)** preview on desktop, stacked on mobile.
  - Direct client-side vector **PDF download** via `jsPDF`.
  - **Copy text** formatted for WhatsApp or email.
  - One-tap **Convert quote to invoice**, carrying over all details under the next `INV-XXXX` number.
  - Searchable, filterable **Document History** (Open, Duplicate, Convert, Delete).
- **Accessible Validation:** Screen-reader-announced error summary (`role="alert"`) with clickable links to each invalid field. Rejects missing required fields, negative quantities/prices, discounts outside `0–100%` or above subtotal, and due/valid-until dates earlier than the issue date.
- **Installable Desktop App (PWA):** Includes a Web App Manifest, custom icons, service worker offline caching, and an in-app **Install app** button so it can be added to a Windows, macOS, or mobile home screen and used offline.

## Privacy & Data Handling

All business profile data, logos, numbering counters, and saved document history are stored exclusively in the user's browser (`localStorage`). **Bank details and customer records stay on the device and are never transmitted anywhere.**

> **Note:** This generator does not replace professional accounting or tax advice. Confirm VAT and statutory invoicing requirements with a qualified adviser.

## Getting Started

```bash
# Install dependencies
npm install --legacy-peer-deps

# Start the local development server
npm run dev

# Type-check
npm run lint

# Build for production
npm run build

# Preview the production build locally
npm run preview
```

## Installing as a Standalone Desktop App (`.exe` / `.dmg`)

PixelShip includes an isolated **Electron** desktop wrapper under `desktop/` and a GitHub Actions workflow (`.github/workflows/build-desktop.yml`) that builds standalone installers with no browser dependency.

### Build via GitHub Actions (Recommended)

1. Push/sync this project to your GitHub repository.
2. Open the **Actions** tab on GitHub and select **Build PixelShip Desktop App**.
3. Click **Run workflow** (or push a version tag like `v1.0.0`).
4. When the run finishes, download **PixelShip-Windows** (`.exe` installer with desktop shortcut + portable `.exe`) or **PixelShip-macOS** (`.dmg`).

### What Updates Automatically?

- **Data you edit inside the app** (logo, business profile, brand colour, saved invoices/quotes, numbering counters) is saved permanently in your computer's local app data folder (`%APPDATA%\PixelShip` on Windows, `~/Library/Application Support/PixelShip` on macOS) and stays intact across restarts and app updates.
- **Code or template changes** require syncing to GitHub, running the workflow again, and installing the new `.exe` or `.dmg`.

### Build Locally

```bash
# Build the relative-path bundle for Electron
ELECTRON_BUILD=true npm run build

# Copy the bundle into desktop/app
rm -rf desktop/app && mkdir -p desktop/app && cp -r dist/* desktop/app/

# Install Electron packager and build
cd desktop
npm install
npm run dist:win   # or npm run dist:mac
```

## Installing on Android (`.apk`)

PixelShip includes an isolated **Capacitor** wrapper under `mobile/` and a GitHub Actions workflow (`.github/workflows/build-android.yml`) that builds an installable Android APK—no Play Store account needed.

1. Sync this project to your GitHub repository.
2. Open the **Actions** tab on GitHub and select **Build PixelShip Android APK**.
3. Click **Run workflow**.
4. When it completes, download **`PixelShip-Android`**, unzip **`PixelShip-1.0.0.apk`**, transfer or open it on your Android phone, and tap to install.

PDF exports inside the Android APK automatically open the native Save/Share sheet so you can save to Files or send directly on WhatsApp or email.

## Installing as a Browser Desktop App (PWA)

1. Open the deployed app URL directly in **Chrome** or **Edge**.
2. Click **Install app** in the toolbar (or the install icon in the browser address bar).
3. Approve creating a desktop shortcut. PixelShip will open in its own standalone window and continue working offline.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** + **Tailwind CSS v4**
- **jsPDF** (client-side vector A4 PDF generation)
- **vite-plugin-pwa** (offline caching and desktop/mobile installability)
- **lucide-react** (icons)

## License

Apache-2.0
