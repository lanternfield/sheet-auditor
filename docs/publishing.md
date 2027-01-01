# Publishing Sheet Auditor on the Google Workspace Marketplace

Status: the GitHub repository and GitHub Pages site are published. The Google Workspace Marketplace listing is not published yet. 0 € spent.

## Before starting

- Build: npm test && npm run build → appsscript/ (Code.gs, Sidebar.html, appsscript.json).
- Polar product is ready: Sheet Auditor Pro, 15 USD one-time. The checkout link and benefit ID are already set in src/Sidebar.html.

## 1. GitHub repo and free site (GitHub Pages)

The public repository is https://github.com/lanternfield/sheet-auditor. GitHub Pages deploys from the main branch, /docs folder.
To regenerate the site after editing PRIVACY.md or TERMS.md: python3 scripts/make-site.py.

- Homepage: https://lanternfield.github.io/sheet-auditor/
- Privacy: https://lanternfield.github.io/sheet-auditor/privacy.html
- Terms: https://lanternfield.github.io/sheet-auditor/terms.html
- Support: https://github.com/lanternfield/sheet-auditor/issues

Cost: 0 €. github.io is fine for the Marketplace listing. OAuth verification for the sensitive script.container.ui scope has stricter domain requirements; see docs/marketplace-review.md.

## 2. Use the local clasp: npm install, then ./node_modules/.bin/clasp login --user lanternfield (keep later commands using --user lanternfield). Enable the Apps Script API at https://script.google.com/home/usersettings. Put the project's Script ID in .clasp.json (Project Settings), and run ./node_modules/.bin/clasp push --user lanternfield from the project root (rootDir is appsscript). Or paste the three files in the editor.
3. Link the script to a **standard** Google Cloud project: Apps Script → Project Settings → Google Cloud Platform project → Change project.
4. Test in a copy of a demo spreadsheet: Deploy → Test deployments → Editor add-on → install. Check the menu, the sidebar, clicking a finding, and a real Polar test key.

## 3. Google Cloud project and OAuth consent screen

1. In https://console.cloud.google.com open the linked project.
2. APIs & Services → OAuth consent screen (Google Auth Platform → Branding / Audience):
   - App name "Sheet Auditor", user support email, developer contact email (neutral).
   - App logo, homepage, privacy and terms URLs from step 1.
   - Audience: External. Add the scopes `.../auth/spreadsheets.currentonly` and `.../auth/script.container.ui` under Data access. The Google Auth Platform console classifies script.container.ui as sensitive, so OAuth verification is required. See docs/marketplace-review.md. Do **not** add any external-request scope.
   - Publish the app (move from Testing to In production) so any user can authorize it.

## 4. Marketplace SDK

1. APIs & Services → Library → enable **Google Workspace Marketplace SDK** (the SDK, not the "Marketplace API").
2. Marketplace SDK → App Configuration:
   - App visibility: Public. (Cannot be changed after publishing.)
   - Installation settings: individual + admin install.
   - App integration: **Editor add-on** → Google Sheets. Enter the Apps Script deployment ID of a versioned deployment (Apps Script → Deploy → New deployment → Add-on) and its version.
   - OAuth scopes: the same two scopes as the manifest.
   - Developer info: Lanternfield, website, support URL.
3. Marketplace SDK → Store Listing:
   - Name, short and long description from `listing-copy.md`, category, language.
   - Icons (docs/assets/icon-32.png, docs/assets/icon-128.png), application card banner (docs/assets/banner-220x140.png), screenshots (at least one, 1280x800 recommended).
   - Pricing: free of charge with paid features (Pro: 15 USD one-time, sold outside Google via Polar; say so in the description).
   - Links: homepage, privacy policy, terms.
4. Publish → submit for review. Public apps are reviewed by Google (usually a few days).

## Money and account flags

- **Google account:** needed (neutral account). No cost.
- **Billing on Google Cloud:** Google's docs say that when you create a Cloud project "you might need to turn on billing". Enabling billing requires a **card**. No charge is expected because the add-on uses no paid Google API, but **ask the owner before enabling billing or adding a card**. Not confirmed whether the Marketplace SDK refuses to publish without billing.
- **Marketplace listing fee:** none found in Google's docs (the 5 USD fee belongs to the Chrome Web Store).
- **Polar:** payouts need the owner's identity verification and IBAN (already planned for the shared org).
- **Domain:** not needed; GitHub Pages is enough.

## Known limitation to test in real Sheets

The browser-side `fetch` from the sidebar to `api.polar.sh` relies on open CORS (checked with curl) and on the sidebar iframe allowing network requests. It has not been tested inside a real Apps Script sidebar yet.
