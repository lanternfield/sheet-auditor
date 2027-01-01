// Apps Script server side for Sheet Auditor (Lanternfield).
// Only uses SpreadsheetApp, HtmlService and PropertiesService: no external HTTP calls.
import {
  auditSheet, auditSheets, applyIgnore, limitFindings, parseIgnoreRule, KIND_LABELS,
  type AuditSheet, type Finding, type IgnoreRule,
} from "./audit";
import { evaluateLicense, applyRevalidation, normalizeKey, type StoredLicense } from "./license";

declare const SpreadsheetApp: any;
declare const HtmlService: any;
declare const PropertiesService: any;

const LICENSE_KEY = "sheetAuditor.license";
const IGNORE_KEY = "sheetAuditor.ignore";

function userProps() {
  return PropertiesService.getUserProperties();
}

function readJson<T>(key: string): T | null {
  const raw = userProps().getProperty(key);
  if (!raw) return null;
  try { return JSON.parse(raw) as T; } catch { return null; }
}

function isPro(): boolean {
  return evaluateLicense(readJson<StoredLicense>(LICENSE_KEY)).pro;
}

function readIgnore(): IgnoreRule[] {
  return readJson<IgnoreRule[]>(IGNORE_KEY) ?? [];
}

function toAuditSheet(sheet: any): AuditSheet {
  const range = sheet.getDataRange();
  const formulas: string[][] = range.getFormulas();
  const display: string[][] = range.getDisplayValues();
  const cells = formulas.map((row, r) =>
    row.map((formula, c) => ({ formula, display: String(display[r]?.[c] ?? "") })));
  return { name: sheet.getName(), cells };
}

// ---------- menu ----------

export function onOpen(): void {
  SpreadsheetApp.getUi().createAddonMenu().addItem("Open Sheet Auditor", "showSidebar").addToUi();
}

export function onInstall(): void {
  onOpen();
}

export function showSidebar(): void {
  const html = HtmlService.createHtmlOutputFromFile("Sidebar").setTitle("Sheet Auditor");
  SpreadsheetApp.getUi().showSidebar(html);
}

// ---------- sidebar API ----------

export function getState() {
  const record = readJson<StoredLicense>(LICENSE_KEY);
  const state = evaluateLicense(record);
  return {
    pro: state.pro,
    hasKey: !!record,
    needsRevalidation: !!record && state.needsRevalidation,
    key: record?.key ?? "",
    ignore: readIgnore().map(formatRule),
    activeSheet: SpreadsheetApp.getActive().getActiveSheet().getName(),
  };
}

// Called by the sidebar after it validated the key with Polar in the browser.
// Trust-based: the server cannot check Polar itself without an external-request scope.
export function saveLicenseResult(key: string, result: "valid" | "invalid" | "unreachable") {
  const clean = normalizeKey(key);
  if (result === "valid" && clean) {
    userProps().setProperty(LICENSE_KEY, JSON.stringify({ key: clean, validatedAt: Date.now() }));
  } else if (result === "invalid") {
    const record = readJson<StoredLicense>(LICENSE_KEY);
    if (!record || record.key === clean) userProps().deleteProperty(LICENSE_KEY);
  }
  return getState();
}

export function revalidateStored(result: "valid" | "invalid" | "unreachable") {
  const record = readJson<StoredLicense>(LICENSE_KEY);
  if (record) {
    const next = applyRevalidation(record, result);
    if (next) userProps().setProperty(LICENSE_KEY, JSON.stringify(next));
    else userProps().deleteProperty(LICENSE_KEY);
  }
  return getState();
}

export function removeLicense() {
  userProps().deleteProperty(LICENSE_KEY);
  return getState();
}

export function runAudit(options: { allSheets?: boolean }) {
  const pro = isPro();
  const ss = SpreadsheetApp.getActive();
  const allSheets = !!(options && options.allSheets && pro);
  const sheets: AuditSheet[] = ss.getSheets().map(toAuditSheet);
  const activeName = ss.getActiveSheet().getName();
  const active = sheets.find((s) => s.name === activeName) ?? sheets[0];
  let findings: Finding[] = allSheets ? auditSheets(sheets) : auditSheet(active, sheets);
  if (pro) findings = applyIgnore(findings, readIgnore());
  const limited = limitFindings(findings, pro);
  return { ...limited, pro, allSheets, scope: allSheets ? "all sheets" : active.name };
}

export function selectCell(sheetName: string, a1: string) {
  const ss = SpreadsheetApp.getActive();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error("Sheet not found: " + sheetName);
  ss.setActiveSheet(sheet);
  sheet.getRange(a1).activate();
  return true;
}

export function exportReport() {
  if (!isPro()) throw new Error("Exporting the report is a Pro feature.");
  const ss = SpreadsheetApp.getActive();
  const all = ss.getSheets().map(toAuditSheet);
  const findings = applyIgnore(auditSheets(all), readIgnore());
  const base = "Sheet Auditor Report";
  let name = base;
  for (let n = 2; ss.getSheetByName(name); n++) name = base + " " + n;
  const report = ss.insertSheet(name);
  const rows = [
    ["Sheet", "Cell", "Issue", "Details", "Formula"],
    ...findings.map((f) => [f.sheet, f.a1, KIND_LABELS[f.kind], f.message, f.formula ? "'" + f.formula : ""]),
  ];
  report.getRange(1, 1, rows.length, 5).setValues(rows);
  report.getRange(1, 1, 1, 5).setFontWeight("bold");
  report.setFrozenRows(1);
  return { name, count: findings.length };
}

function formatRule(r: IgnoreRule): string {
  const target = r.sheet === "*" && r.a1 === "" ? "*" : (r.sheet === "*" ? r.a1 : "'" + r.sheet + "'!" + r.a1);
  return r.kind === "*" ? target : target + " | " + r.kind;
}

export function addIgnoreRule(text: string) {
  if (!isPro()) throw new Error("The ignore list is a Pro feature.");
  const rule = parseIgnoreRule(String(text ?? ""));
  if (!rule) throw new Error("Use a cell like Sheet1!B4, a sheet like 'Sheet1'!, or * | volatile.");
  const rules = readIgnore();
  rules.push(rule);
  userProps().setProperty(IGNORE_KEY, JSON.stringify(rules.slice(-200)));
  return getState();
}

export function clearIgnoreRules() {
  userProps().deleteProperty(IGNORE_KEY);
  return getState();
}
