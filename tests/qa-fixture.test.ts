import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { auditSheets, type AuditSheet } from "../src/audit";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function zipEntry(zip: Buffer, wanted: string): string {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(end + 10);
  let p = zip.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    const method = zip.readUInt16LE(p + 10);
    const size = zip.readUInt32LE(p + 20);
    const nameLen = zip.readUInt16LE(p + 28);
    const extraLen = zip.readUInt16LE(p + 30);
    const commentLen = zip.readUInt16LE(p + 32);
    const local = zip.readUInt32LE(p + 42);
    const name = zip.toString("utf8", p + 46, p + 46 + nameLen);
    if (name === wanted) {
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + size);
      return (method === 8 ? inflateRawSync(data) : data).toString("utf8");
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  throw new Error("Missing entry " + wanted);
}

function unescape(s: string): string {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

// Results observed in Google Sheets for the QA spreadsheet.
const calculated: Record<string, string> = {
  E2: "#DIV/0!", E3: "#N/A", E4: "#REF!", E5: "#NAME?", E6: "#VALUE!",
  E7: "12.3", E8: "20", E9: "114", E10: "1/1/2027 9:38:28", E11: "0.2464647465",
  E12: "30", E13: "40", A18: "6", B18: "6", C18: "-2", D18: "6", E18: "6",
};

function loadFixture(): AuditSheet[] {
  const zip = readFileSync(join(root, "qa/sheet-auditor-test.xlsx"));
  return ["Audit Test", "Second Sheet"].map((name, si) => {
    const xml = zipEntry(zip, "xl/worksheets/sheet" + (si + 1) + ".xml");
    const cells: AuditSheet["cells"] = [];
    for (const row of xml.matchAll(/<row r="(\d+)">(.*?)<\/row>/g)) {
      const ri = Number(row[1]) - 1;
      for (const c of row[2].matchAll(/<c r="([A-Z]+)(\d+)"[^>]*>(.*?)<\/c>/g)) {
        const ci = c[1].charCodeAt(0) - 65;
        const f = c[3].match(/<f>(.*?)<\/f>/);
        const value = c[3].match(/<(?:t|v)>(.*?)<\/(?:t|v)>/);
        while (cells.length <= ri) cells.push([]);
        while (cells[ri].length <= ci) cells[ri].push({ formula: "", display: "" });
        cells[ri][ci] = {
          formula: f ? "=" + unescape(f[1]) : "",
          display: f ? (si === 0 ? calculated[c[1] + c[2]] ?? "0.5" : "0.5") : unescape(value?.[1] ?? ""),
        };
      }
    }
    for (let i = 0; i < cells.length; i++) cells[i] ??= [];
    return { name, cells };
  });
}

describe("QA spreadsheet fixture", () => {
  it("finds every issue type: 13 findings on the first sheet", () => {
    const sheets = loadFixture();
    const findings = auditSheets([sheets[0]]);
    const actual = findings.map((f) => f.a1 + " " + f.kind).sort();
    expect(actual).toEqual([
      "E2 error", "E3 error", "E4 error", "E5 error", "E6 error",
      "E7 hardcoded", "E8 empty_ref", "E9 whole_column",
      "E10 volatile", "E11 volatile", "E12 volatile", "E13 volatile",
      "C18 inconsistent",
    ].sort());
    const checklist = readFileSync(join(root, "docs/qa-checklist.md"), "utf8");
    const rows = [...checklist.matchAll(/^\| ([A-Z]+\d+) \|/gm)].map((m) => m[1]).sort();
    expect(rows).toEqual(findings.map((f) => f.a1).sort());
    expect(checklist).toContain("Expected total: 13 findings");
  });

  it("finds one additional finding on the second sheet", () => {
    const findings = auditSheets(loadFixture());
    expect(findings).toHaveLength(14);
    expect(findings.filter((f) => f.sheet === "Second Sheet").map((f) => f.a1 + " " + f.kind)).toEqual(["B1 volatile"]);
  });
});
