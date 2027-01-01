# Manual QA checklist: Sheet Auditor 0.1.0

Use the Google account that owns the add-on.

- Apps Script project: https://script.google.com/d/139nBq8TSSu8v3cqJijksm6H-v98ypECQFOUgtSWsqGpBXM1Vh6GkWoG6/edit
- Version: 1 (0.1.0)
- Test spreadsheet: https://docs.google.com/spreadsheets/d/1E8kAQiA2fFB_0ksCOXklxeXlQ97SX13jXCqEQSphid0/edit ("Sheet Auditor QA Test", private)
- Fixture: qa/sheet-auditor-test.xlsx (regenerate with python3 scripts/make-qa-fixture.py). If the test spreadsheet is unavailable, upload this file to Google Drive and open it as a Google Sheets file.

## Test deployment

- [ ] Open the Apps Script project and choose **Deploy → Test deployments**.
- [ ] Next to **Select type**, click the settings gear and choose **Editor add-on**.
- [ ] Click **Create new test** (or **Add test**). Choose version **1** or **Latest Code**.
- [ ] For the initial authorization state, choose **Installed and enabled** (or the uninstalled/unauthorized state to also test the authorization prompt).
- [ ] Under **Test document**, select **Sheet Auditor QA Test**, insert it, and click **Save test**.
- [ ] Under **Saved Tests**, select the test and click **Execute**. The spreadsheet opens in a new tab.

## Authorization and sidebar

- [ ] In the test spreadsheet, select the **Audit Test** tab.
- [ ] Open **Extensions → Sheet Auditor → Open Sheet Auditor**.
- [ ] If asked to authorize, choose the test account and confirm that only these permissions are requested: the current spreadsheet and displaying the user interface.
- [ ] The sidebar opens and shows **Free**. **Audit all sheets**, **Export report** and the ignore list are disabled.

## Run the audit

- [ ] Click **Run audit**. Expected findings on **Audit Test**:

| Cell | Finding |
| --- | --- |
| E2 | Formula error: #DIV/0! |
| E3 | Formula error: #N/A |
| E4 | Formula error: #REF! |
| E5 | Formula error: #NAME? |
| E6 | Formula error: #VALUE! |
| E7 | Hard-coded number: 1.23 |
| E8 | Reference to empty cell: H20 |
| E9 | Whole-column reference: B:B |
| E10 | Volatile function: NOW |
| E11 | Volatile function: RAND |
| E12 | Volatile function: INDIRECT |
| E13 | Volatile function: OFFSET |
| C18 | Inconsistent formula in row 18 |

- [ ] Expected total: 13 findings, all on **Audit Test**. No findings for **Second Sheet**. With calculated results, all 13 cells appear once: E2 through E13 are 12 cells, plus C18.
- [ ] Uncheck a filter (for example **Volatile function**) and confirm those findings disappear; check it again.
- [ ] Click the finding for **C18**. The active cell becomes **Audit Test!C18**.
- [ ] Click another finding, for example **E8**. The selection moves to **E8**.

## License check

- [ ] Open Chrome DevTools (F12 or Ctrl+Shift+I) on the test spreadsheet. In **Network**, enable **Preserve log** and filter by polar. Clear the **Console**.
- [ ] In the sidebar, paste a fake key such as FAKE-KEY-123 into **Pro license** and click **Activate**.
- [ ] In **Network**, there is a POST request to https://api.polar.sh/v1/customer-portal/license-keys/validate. Its payload contains the key, organization_id 2459ab30-d40a-47c3-8b8d-bf02513094be and benefit_id 404f705e-f686-41e3-ab2f-f7c79ce0eaef.
- [ ] The request gets an HTTP response from Polar (normally 404). It is not blocked by a Content Security Policy or CORS error. Check the **Console** for messages beginning with "Refused to connect" or mentioning Content Security Policy.
- [ ] The sidebar shows **This key is not valid.** and remains **Free**. If it shows **Could not reach Polar. Try again later.**, the browser request failed; record the console and network errors.
- [ ] Close and reopen the sidebar. It is still **Free**.

## Optional Pro test

- [ ] Only with a valid Sheet Auditor Pro key: activate it and confirm **Pro**.
- [ ] Check **Audit all sheets** and run the audit: **Second Sheet!B1** also appears (14 findings).
- [ ] Add the ignore rule * | volatile and rerun: volatile findings disappear. Then click **Clear**.
- [ ] Click **Export report**: a new sheet **Sheet Auditor Report** is created and the original data is unchanged. Delete this report sheet afterwards if you want to repeat the test.
- [ ] Click **Remove key** to return to **Free**.

## Screenshots

- [ ] While the sidebar shows results, take at least one screenshot (recommended 1280x800) for the Marketplace listing. See listing-copy.md for the shot list.

## QA result, 1 January 2027

Passed in Google Sheets: all 13 expected findings appeared, click-to-select worked, and an invalid Polar key was rejected without a CSP error. The previous expected total of 14 was an addition error; no finding was missing. Screenshots: docs/assets/screenshot-1.png and docs/assets/screenshot-2.png.
