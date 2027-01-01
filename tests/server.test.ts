import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Runs the built Code.gs against fake Apps Script services.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
execSync("node scripts/build.mjs", { cwd: root });
const src = readFileSync(join(root, "appsscript/Code.gs"), "utf8");

type Row = string[];
function makeSheet(name: string, rows: Row[]) {
  const s: any = { name, rows, activated: null as string | null, written: null as unknown };
  s.getName = () => s.name;
  s.getDataRange = () => ({
    getFormulas: () => rows.map((r) => r.map((c) => (c.startsWith("=") ? c : ""))),
    getDisplayValues: () => rows.map((r) => r.map((c) => (c.startsWith("=") ? "" : c))),
  });
  s.getRange = (a1: string) => ({
    activate: () => { s.activated = a1; },
    setValues: (v: unknown) => { s.written = v; },
    setFontWeight: () => {},
  });
  s.setFrozenRows = () => {};
  return s;
}

function loadApi(sheets: any[]) {
  const props: Record<string, string> = {};
  let active = sheets[0];
  const ss = {
    getSheets: () => sheets,
    getActiveSheet: () => active,
    getSheetByName: (n: string) => sheets.find((s) => s.name === n),
    setActiveSheet: (s: any) => { active = s; },
    insertSheet: (n: string) => { const s = makeSheet(n, []); sheets.push(s); return s; },
  };
  const g = globalThis as any;
  g.PropertiesService = { getUserProperties: () => ({
    getProperty: (k: string) => props[k] ?? null,
    setProperty: (k: string, v: string) => { props[k] = v; },
    deleteProperty: (k: string) => { delete props[k]; },
  }) };
  g.SpreadsheetApp = { getActive: () => ss };
  const api = new Function(src + "; return { runAudit, saveLicenseResult, exportReport, selectCell, addIgnoreRule, getState };")();
  return { api, props, active: () => active };
}

describe("built Code.gs with fake services", () => {
  let s1: any, s2: any;
  beforeEach(() => {
    s1 = makeSheet("S", [["1", "2"], ["=A1*3", "=NOW()"]]);
    s2 = makeSheet("T", [["=RAND()"]]);
  });

  it("free plan audits only the active sheet even if all sheets are requested", () => {
    const { api } = loadApi([s1, s2]);
    const r = api.runAudit({ allSheets: true });
    expect(r.pro).toBe(false);
    expect(r.scope).toBe("S");
    expect(r.findings.map((f: any) => f.sheet + "!" + f.a1)).toEqual(["S!A2", "S!B2"]);
    expect(() => api.exportReport()).toThrow(/Pro/);
    expect(() => api.addIgnoreRule("* | volatile")).toThrow(/Pro/);
  });

  it("valid license unlocks all sheets, ignore list and export", () => {
    const { api } = loadApi([s1, s2]);
    expect(api.saveLicenseResult("KEY", "valid").pro).toBe(true);
    expect(api.runAudit({ allSheets: true }).findings).toHaveLength(3);
    api.addIgnoreRule("* | volatile");
    expect(api.runAudit({ allSheets: true }).findings.map((f: any) => f.a1)).toEqual(["A2"]);
    const rep = api.exportReport();
    expect(rep).toEqual({ name: "Sheet Auditor Report", count: 1 });
  });

  it("invalid result removes the stored license; unreachable keeps it", () => {
    const { api } = loadApi([s1, s2]);
    api.saveLicenseResult("KEY", "valid");
    expect(api.saveLicenseResult("KEY", "unreachable").pro).toBe(true);
    expect(api.saveLicenseResult("KEY", "invalid").pro).toBe(false);
  });

  it("selectCell activates the right sheet and cell", () => {
    const { api, active } = loadApi([s1, s2]);
    api.selectCell("T", "A1");
    expect(active().name).toBe("T");
    expect(s2.activated).toBe("A1");
  });

  it("exposes top-level functions for menus and google.script.run", () => {
    for (const n of ["onOpen", "onInstall", "showSidebar", "getState", "runAudit", "selectCell"]) {
      expect(src).toMatch(new RegExp("^function " + n + "\\(", "m"));
    }
  });
});
