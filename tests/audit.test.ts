import { describe, it, expect } from "vitest";
import {
  auditSheet, auditSheets, tokenize, toR1C1, limitFindings, applyIgnore, parseIgnoreRule, FREE_FINDING_LIMIT,
  type Finding,
} from "../src/audit";
import { sheet } from "./helpers";

const kinds = (fs: Finding[], a1?: string) => fs.filter((f) => !a1 || f.a1 === a1).map((f) => f.kind);

describe("tokenizer", () => {
  it("separates refs, numbers, names and strings", () => {
    const t = tokenize('=SUM(A1:A10)+LOG10(B2)+\'My Sheet\'!C3+D:D+$E$5+"x9"').map((x) => x.type + ":" + x.text);
    expect(t).toEqual([
      "name:SUM", "op:(", "ref:A1:A10", "op:)", "op:+", "name:LOG10", "op:(", "ref:B2", "op:)", "op:+",
      "ref:'My Sheet'!C3", "op:+", "ref:D:D", "op:+", "ref:$E$5", "op:+", 'string:"x9"',
    ]);
  });

  it("handles semicolons (locale separators) and booleans", () => {
    const t = tokenize("=IF(A1>2;B1;3)").map((x) => x.type + ":" + x.text);
    expect(t).toContain("number:2");
    expect(t).toContain("number:3");
    expect(t).toContain("name:TRUE".replace("TRUE", "IF"));
  });
});

describe("R1C1", () => {
  it("normalises relative and absolute refs", () => {
    expect(toR1C1("=A1+$B1+C$2+$D$3", 2, 2)).toBe("R[-1]C[-1] + R[-1]C2 + R2C[1] + R3C4");
  });
  it("copied formulas share the same R1C1", () => {
    expect(toR1C1("=A2*B2", 2, 3)).toBe(toR1C1("=A3*B3", 3, 3));
    expect(toR1C1("=A2*B2", 2, 3)).not.toBe(toR1C1("=A3*B2", 3, 3));
  });
});

describe("formula errors", () => {
  it("flags displayed errors and #REF! inside formulas", () => {
    const s = sheet("S", [
      [{ f: "=A9/0", d: "#DIV/0!" }, { f: "=VLOOKUP(1,B:B,1,0)", d: "#N/A" }, { f: "=NOSUCH(1)", d: "#NAME?" }],
      [{ f: "=1+\"a\"", d: "#VALUE!" }, { f: "=B3+1", d: "#REF!" }, { f: "=SUM(A1)", d: "3" }],
    ]);
    const fs = auditSheet(s).filter((f) => f.kind === "error");
    expect(fs.map((f) => f.a1).sort()).toEqual(["A1", "A2", "B1", "B2", "C1"]);
  });
});

describe("hard-coded numbers", () => {
  it("flags magic numbers but not refs, strings, LOG10 or rounding digits", () => {
    const s = sheet("S", [["=A2*1.23", '=CONCAT("v2",B2)', "=LOG10(A2)", "=ROUND(A2,2)", "=A2+1", "=A2*0.5"]]);
    const fs = auditSheet(s).filter((f) => f.kind === "hardcoded").map((f) => f.a1);
    expect(fs).toEqual(["A1", "F1"]);
  });
});

describe("inconsistent formulas", () => {
  it("flags a formula that breaks the column pattern", () => {
    const s = sheet("S", [
      ["1", "2", "=A1*B1"],
      ["1", "2", "=A2*B2"],
      ["1", "2", "=A3*B2"],
      ["1", "2", "=A4*B4"],
      ["1", "2", "=A5*B5"],
    ]);
    const fs = auditSheet(s).filter((f) => f.kind === "inconsistent");
    expect(fs.map((f) => f.a1)).toEqual(["C3"]);
  });

  it("flags a formula that breaks the row pattern", () => {
    const s = sheet("S", [
      ["1", "1", "1", "1", "1"],
      ["=A1*2.5", "=B1*2.5", "=C1+C1", "=D1*2.5", "=E1*2.5"],
    ]);
    const fs = auditSheet(s).filter((f) => f.kind === "inconsistent");
    expect(fs.map((f) => f.a1)).toEqual(["C2"]);
  });

  it("does not flag consistent copied formulas or columns without a clear pattern", () => {
    const ok = sheet("S", [["=A2"], ["=A3"], ["=A4"], ["=A5"]]);
    expect(kinds(auditSheet(ok))).not.toContain("inconsistent");
    const mixed = sheet("S", [["=B1"], ["=C2+1"], ["=D3"], ["=SUM(E1:E4)"]]);
    expect(kinds(auditSheet(mixed))).not.toContain("inconsistent");
  });
});

describe("references to empty cells", () => {
  it("flags single refs to empty cells and fully empty ranges", () => {
    const s = sheet("S", [
      ["5", "=A1+B1", "=SUM(C3:C5)", "=SUM(A1:A3)"],
      ["6", "=Z40", "", ""],
      ["", "", "", ""],
    ]);
    const fs = auditSheet(s).filter((f) => f.kind === "empty_ref").map((f) => f.a1);
    expect(fs).toEqual(["C1", "B2"]);
  });

  it("resolves references to other loaded sheets", () => {
    const a = sheet("Data", [["", "1"]]);
    const b = sheet("Calc", [["=Data!A1", "=Data!B1", "='Data'!A1"]]);
    const fs = auditSheets([a, b]).filter((f) => f.kind === "empty_ref").map((f) => f.sheet + "!" + f.a1);
    expect(fs).toEqual(["Calc!A1", "Calc!C1"]);
  });
});

describe("whole-column references", () => {
  it("flags whole columns only in heavy formulas", () => {
    const s = sheet("S", [["=SUM(A:A)", "=VLOOKUP(B2,C:D,2,FALSE)", "=A:A", "=SUM(A1:A9)"]]);
    const fs = auditSheet(s).filter((f) => f.kind === "whole_column").map((f) => f.a1);
    expect(fs).toEqual(["A1", "B1"]);
  });
});

describe("volatile functions", () => {
  it("flags NOW, RAND, INDIRECT, OFFSET and friends", () => {
    const s = sheet("S", [["=NOW()", "=RAND()*A2", '=INDIRECT("A1")', "=OFFSET(A1,1,1)", "=TODAY()", "=SUM(A1:A2)", '=CONCAT("NOW()",A1)']]);
    const fs = auditSheet(s).filter((f) => f.kind === "volatile").map((f) => f.a1);
    expect(fs).toEqual(["A1", "B1", "C1", "D1", "E1"]);
  });
});

describe("ignore list and limits", () => {
  it("parses rules and filters findings", () => {
    expect(parseIgnoreRule("Sheet1!B4")).toEqual({ sheet: "Sheet1", a1: "B4", kind: "*" });
    expect(parseIgnoreRule("'My Sheet'!c2 | volatile")).toEqual({ sheet: "My Sheet", a1: "C2", kind: "volatile" });
    expect(parseIgnoreRule("* | volatile")).toEqual({ sheet: "*", a1: "", kind: "volatile" });
    expect(parseIgnoreRule("B4:C9")).toBeNull();
    expect(parseIgnoreRule("A1 | nope")).toBeNull();
    const fs = auditSheet(sheet("S", [["=NOW()", "=RAND()"]]));
    expect(applyIgnore(fs, [parseIgnoreRule("S!A1")!]).map((f) => f.a1)).toEqual(["B1"]);
    expect(applyIgnore(fs, [parseIgnoreRule("* | volatile")!])).toEqual([]);
  });

  it("caps free results at 200 and leaves Pro unlimited", () => {
    const many: Finding[] = Array.from({ length: 250 }, (_, i) => ({
      sheet: "S", a1: "A" + (i + 1), row: i + 1, col: 1, kind: "volatile", message: "", formula: "=NOW()",
    }));
    const free = limitFindings(many, false);
    expect(free.findings).toHaveLength(FREE_FINDING_LIMIT);
    expect(free.total).toBe(250);
    expect(free.truncated).toBe(true);
    expect(limitFindings(many, true).findings).toHaveLength(250);
  });
});
