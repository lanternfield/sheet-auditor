# Sheet Auditor

Freemium Google Sheets editor add-on by **Lanternfield**. [Website](https://lanternfield.github.io/sheet-auditor/) · [Privacy](https://lanternfield.github.io/sheet-auditor/privacy.html) · [Terms](https://lanternfield.github.io/sheet-auditor/terms.html) · [Support](https://github.com/lanternfield/sheet-auditor/issues) It audits the formulas in a spreadsheet and lists problems in a sidebar. Click a finding to jump to the cell.

## Checks

| Check | What it flags |
| --- | --- |
| Formula error | Cells showing `#REF!`, `#N/A`, `#DIV/0!`, `#VALUE!`, `#NAME?`, `#NUM!`, `#NULL!`, `#ERROR!`, or formulas containing `#REF!` |
| Hard-coded number | Numbers typed inside a formula (e.g. `=A1*1.23`). `0`, `1`, numbers in strings, and arguments of ROUND/INDEX/VLOOKUP-style functions are ignored to reduce noise |
| Inconsistent formula | A formula whose R1C1 form differs from the majority pattern of its row or column |
| Reference to empty cell | A single-cell reference to a blank cell, or a range whose cells are all blank |
| Whole-column reference | `A:A`-style references inside heavy formulas (SUM, VLOOKUP, FILTER, QUERY, ...) |
| Volatile function | `NOW`, `TODAY`, `RAND`, `RANDBETWEEN`, `RANDARRAY`, `INDIRECT`, `OFFSET` |

## Free vs Pro

- **Free:** audits the active sheet and shows up to 200 findings.
- **Pro** (Polar license key, 15 USD one-time payment, no subscription): audits all sheets, shows unlimited findings, exports the report to a new sheet, and has an ignore list.

Payment is required for full access (Pro). [Buy Sheet Auditor Pro](https://buy.polar.sh/polar_cl_1De67VWYFhdJREEWGMOlk3Tl4F2Vxn111ALXV35oNgO): 15 USD, one-time payment.

## Privacy and network use

The add-on only reads the spreadsheet it is opened in. Nothing is sent anywhere, except the license key: when you activate Pro, the sidebar sends the key from your browser to Polar (`api.polar.sh`) to check it. See [PRIVACY.md](PRIVACY.md).

Permissions (`appsscript.json`): `spreadsheets.currentonly` (this spreadsheet only) and `script.container.ui` (menu and sidebar). No external-request permission is used.

## License check: trust-based

The license key is validated by JavaScript in the sidebar (browser `fetch` to Polar), and the result is saved with `google.script.run` in `PropertiesService.getUserProperties()`. The key is re-checked every 7 days; if Polar cannot be reached, Pro keeps working for up to 14 days after the last successful check. Because the check happens on the client, a technical user could bypass it. This is accepted for a low-priced add-on, and it avoids the sensitive external-request scope and OAuth verification.

## Project layout

```
src/audit.ts        pure audit logic (tested in Node)
src/license.ts      license rules: 7-day re-check, 14-day offline grace
src/code.ts         Apps Script server code (menu, sidebar API, report)
src/Sidebar.html    sidebar UI + browser-side Polar check
appsscript.json     manifest with the minimal scopes
.clasp.json         clasp config (placeholder scriptId, rootDir "appsscript")
scripts/build.mjs   builds appsscript/ for "clasp push"
tests/              vitest unit tests + scope guard
```

## Develop

```
npm install        # esbuild, vitest, typescript, clasp
npm test
npm run build      # writes appsscript/Code.gs, Sidebar.html, appsscript.json
```

The Pro checkout link is already set in `src/Sidebar.html`. License checks also send the Pro benefit ID, so keys for other Lanternfield products do not unlock Sheet Auditor.

Publishing steps: [docs/publishing.md](docs/publishing.md).
