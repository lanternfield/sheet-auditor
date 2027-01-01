// Pure formula-audit logic. No Apps Script services here, so it runs in Node tests.
// A grid is a rectangular array of cells: formula ("" if the cell is not a formula) and display text.

export type FindingKind = "error" | "hardcoded" | "inconsistent" | "empty_ref" | "whole_column" | "volatile";

export interface AuditCell {
  formula: string;
  display: string;
}

export interface AuditSheet {
  name: string;
  cells: AuditCell[][];
}

export interface Finding {
  sheet: string;
  a1: string;
  row: number; // 1-based
  col: number; // 1-based
  kind: FindingKind;
  message: string;
  formula: string;
}

export interface IgnoreRule {
  sheet: string; // "*" = any sheet
  a1: string; // "" = whole sheet
  kind: FindingKind | "*";
}

export const KIND_LABELS: Record<FindingKind, string> = {
  error: "Formula error",
  hardcoded: "Hard-coded number",
  inconsistent: "Inconsistent formula",
  empty_ref: "Reference to empty cell",
  whole_column: "Whole-column reference",
  volatile: "Volatile function",
};

const ERROR_VALUES = ["#REF!", "#N/A", "#DIV/0!", "#VALUE!", "#NAME?", "#NUM!", "#NULL!", "#ERROR!"];
const VOLATILE = ["NOW", "TODAY", "RAND", "RANDBETWEEN", "RANDARRAY", "INDIRECT", "OFFSET"];
const HEAVY = [
  "SUM", "SUMIF", "SUMIFS", "SUMPRODUCT", "COUNT", "COUNTA", "COUNTIF", "COUNTIFS", "COUNTUNIQUE",
  "AVERAGE", "AVERAGEIF", "AVERAGEIFS", "MIN", "MAX", "MEDIAN", "VLOOKUP", "HLOOKUP", "XLOOKUP",
  "LOOKUP", "MATCH", "INDEX", "FILTER", "SORT", "SORTN", "UNIQUE", "QUERY", "ARRAYFORMULA",
  "TEXTJOIN", "CONCAT", "ARRAY_CONSTRAIN", "COUNTBLANK",
];
// Numbers that are part of these functions' meaning, not magic constants worth flagging.
const IGNORED_NUMBER_CONTEXT = ["ROUND", "ROUNDUP", "ROUNDDOWN", "FIXED", "LEFT", "RIGHT", "MID", "INDEX", "TEXT", "DATE", "TIME", "CHOOSE", "VLOOKUP", "HLOOKUP"];

// ---------- addresses ----------

export function colToLetters(col: number): string {
  let s = "";
  let n = col;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function lettersToCol(letters: string): number {
  let n = 0;
  for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

export function toA1(row: number, col: number): string {
  return colToLetters(col) + row;
}

// ---------- tokenizer ----------

type TokenType = "string" | "ref" | "number" | "name" | "op";

interface Token {
  type: TokenType;
  text: string;
  sheet?: string | null; // for refs: sheet name, null = same sheet
  start: number;
}

interface RefPart {
  colAbs: boolean;
  col: number | null; // null = whole row
  rowAbs: boolean;
  row: number | null; // null = whole column
}

export interface ParsedRef {
  sheet: string | null;
  a: RefPart;
  b: RefPart | null; // range end
  tokenIndex: number;
}

const REF_PART = "(\\$?)([A-Za-z]{1,3})?(\\$?)([0-9]+)?";
const REF_RE = new RegExp("^" + REF_PART + "(?::" + REF_PART + ")?");

function parsePart(colAbs: string, col: string | undefined, rowAbs: string, row: string | undefined): RefPart | null {
  if (!col && !row) return null;
  return { colAbs: colAbs === "$", col: col ? lettersToCol(col) : null, rowAbs: rowAbs === "$", row: row ? Number(row) : null };
}

function validRef(a: RefPart, b: RefPart | null): boolean {
  const cell = (p: RefPart) => p.col !== null && p.row !== null;
  const wholeCol = (p: RefPart) => p.col !== null && p.row === null;
  const wholeRow = (p: RefPart) => p.col === null && p.row !== null;
  if (!b) return cell(a);
  if (cell(a) && cell(b)) return true;
  if (wholeCol(a) && wholeCol(b)) return true;
  if (wholeRow(a) && wholeRow(b)) return true;
  return false;
}

export function tokenize(formula: string): Token[] {
  const src = formula.startsWith("=") ? formula.slice(1) : formula;
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') {
      let j = i + 1;
      while (j < src.length) {
        if (src[j] === '"') { if (src[j + 1] === '"') { j += 2; continue; } break; }
        j++;
      }
      tokens.push({ type: "string", text: src.slice(i, j + 1), start: i });
      i = j + 1;
      continue;
    }
    // Quoted sheet name: 'My Sheet'!
    let sheet: string | null = null;
    let afterSheet = i;
    if (ch === "'") {
      const end = src.indexOf("'", i + 1);
      if (end > 0 && src[end + 1] === "!") { sheet = src.slice(i + 1, end); afterSheet = end + 2; }
    } else if (/[A-Za-z_]/.test(ch)) {
      const m = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i));
      if (m && src[i + m[0].length] === "!") { sheet = m[0]; afterSheet = i + m[0].length + 1; }
    }
    const rest = src.slice(afterSheet);
    const prev = tokens[tokens.length - 1];
    const prevIsName = prev && (prev.type === "name" || prev.type === "ref" || prev.type === "number");
    const rm = REF_RE.exec(rest);
    if (rm && (sheet !== null || !prevIsName || prev.text === "")) {
      const a = parsePart(rm[1], rm[2], rm[3], rm[4]);
      const hasColon = rm[0].includes(":");
      const b = hasColon ? parsePart(rm[5] ?? "", rm[6], rm[7] ?? "", rm[8]) : null;
      const nextCh = rest[rm[0].length] ?? "";
      const followedByCall = nextCh === "(";
      const continuesWord = /[A-Za-z0-9_.]/.test(nextCh);
      if (a && validRef(a, b) && !followedByCall && !continuesWord && !(hasColon && !b)) {
        tokens.push({ type: "ref", text: src.slice(i, afterSheet + rm[0].length), sheet, start: i });
        i = afterSheet + rm[0].length;
        continue;
      }
    }
    if (sheet !== null) {
      // Sheet prefix that is not followed by a ref (e.g. named range on another sheet): keep as name.
      tokens.push({ type: "name", text: src.slice(i, afterSheet), start: i });
      i = afterSheet;
      continue;
    }
    const num = /^(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?%?/.exec(src.slice(i));
    if (num && /[0-9.]/.test(ch)) {
      tokens.push({ type: "number", text: num[0], start: i });
      i += num[0].length;
      continue;
    }
    const name = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i));
    if (name) {
      tokens.push({ type: "name", text: name[0], start: i });
      i += name[0].length;
      continue;
    }
    tokens.push({ type: "op", text: ch, start: i });
    i++;
  }
  return tokens;
}

function refFromToken(token: Token, index: number): ParsedRef {
  let text = token.text;
  if (token.sheet !== undefined && token.sheet !== null) {
    const bang = text.lastIndexOf("!");
    text = text.slice(bang + 1);
  }
  const rm = REF_RE.exec(text)!;
  const a = parsePart(rm[1], rm[2], rm[3], rm[4])!;
  const b = rm[0].includes(":") ? parsePart(rm[5] ?? "", rm[6], rm[7] ?? "", rm[8]) : null;
  return { sheet: token.sheet ?? null, a, b, tokenIndex: index };
}

export function refsIn(tokens: Token[]): ParsedRef[] {
  const out: ParsedRef[] = [];
  tokens.forEach((t, i) => { if (t.type === "ref") out.push(refFromToken(t, i)); });
  return out;
}

function functionsIn(tokens: Token[]): string[] {
  const out: string[] = [];
  tokens.forEach((t, i) => {
    if (t.type === "name" && tokens[i + 1]?.text === "(") out.push(t.text.toUpperCase());
  });
  return out;
}

// ---------- R1C1 ----------

function partToR1C1(p: RefPart, row: number, col: number): string {
  let s = "";
  if (p.row !== null) {
    if (p.rowAbs) s += "R" + p.row;
    else s += p.row - row === 0 ? "R" : "R[" + (p.row - row) + "]";
  }
  if (p.col !== null) {
    if (p.colAbs) s += "C" + p.col;
    else s += p.col - col === 0 ? "C" : "C[" + (p.col - col) + "]";
  }
  return s;
}

// Normalised R1C1 form of a formula placed at (row, col). Two copied formulas share it.
export function toR1C1(formula: string, row: number, col: number): string {
  const tokens = tokenize(formula);
  return tokens
    .map((t, i) => {
      if (t.type === "ref") {
        const r = refFromToken(t, i);
        const prefix = r.sheet !== null ? "'" + r.sheet.toUpperCase() + "'!" : "";
        return prefix + partToR1C1(r.a, row, col) + (r.b ? ":" + partToR1C1(r.b, row, col) : "");
      }
      if (t.type === "string") return t.text;
      return t.text.toUpperCase();
    })
    .join(" ");
}

// ---------- checks ----------

function isEmpty(cell: AuditCell | undefined): boolean {
  return !cell || (cell.formula === "" && cell.display === "");
}

function isWholeColumn(r: ParsedRef): boolean {
  return r.b !== null && r.a.col !== null && r.a.row === null;
}

function enclosingFunction(tokens: Token[], index: number): string | null {
  let depth = 0;
  for (let i = index - 1; i >= 0; i--) {
    const t = tokens[i].text;
    if (t === ")") depth++;
    else if (t === "(") {
      if (depth === 0) {
        const prev = tokens[i - 1];
        return prev && prev.type === "name" ? prev.text.toUpperCase() : null;
      }
      depth--;
    }
  }
  return null;
}

interface Ctx {
  sheets: Map<string, AuditSheet>;
}

function checkCell(ctx: Ctx, sheet: AuditSheet, row: number, col: number): Finding[] {
  const cell = sheet.cells[row - 1][col - 1];
  const out: Finding[] = [];
  const add = (kind: FindingKind, message: string) =>
    out.push({ sheet: sheet.name, a1: toA1(row, col), row, col, kind, message, formula: cell.formula });

  const display = (cell.display ?? "").trim().toUpperCase();
  if (ERROR_VALUES.includes(display)) add("error", "Cell shows " + display);
  else if (cell.formula && /#REF!/i.test(cell.formula)) add("error", "Formula contains #REF!");

  if (!cell.formula || !cell.formula.startsWith("=")) return out;
  const tokens = tokenize(cell.formula);
  const funcs = functionsIn(tokens);
  const refs = refsIn(tokens);

  // Hard-coded numbers
  const hardcoded: string[] = [];
  tokens.forEach((t, i) => {
    if (t.type !== "number") return;
    const before = tokens[i - 1]?.text;
    if (before === "{") return; // array constants are deliberate
    const fn = enclosingFunction(tokens, i);
    if (fn && IGNORED_NUMBER_CONTEXT.includes(fn)) return;
    if (t.text === "0" || t.text === "1") {
      // 0 and 1 are common and usually harmless (e.g. <>0, +1 counters); skip to reduce noise.
      return;
    }
    hardcoded.push(t.text);
  });
  if (hardcoded.length) add("hardcoded", "Hard-coded number(s): " + hardcoded.join(", "));

  // References to empty cells (single-cell refs, or ranges that are entirely empty)
  const emptyRefs: string[] = [];
  for (const r of refs) {
    const target = r.sheet === null ? sheet : ctx.sheets.get(r.sheet.toUpperCase());
    if (!target) continue; // other sheet not loaded, or external ref
    if (!r.b) {
      if (r.a.row === null || r.a.col === null) continue;
      if (r.a.row === row && r.a.col === col && r.sheet === null) continue;
      if (isEmpty(target.cells[r.a.row - 1]?.[r.a.col - 1])) emptyRefs.push(tokens[r.tokenIndex].text);
    } else if (r.a.row !== null && r.a.col !== null && r.b.row !== null && r.b.col !== null) {
      const r1 = Math.min(r.a.row, r.b.row), r2 = Math.max(r.a.row, r.b.row);
      const c1 = Math.min(r.a.col, r.b.col), c2 = Math.max(r.a.col, r.b.col);
      if ((r2 - r1 + 1) * (c2 - c1 + 1) > 10000) continue;
      let allEmpty = true;
      let anyInside = false;
      for (let rr = r1; rr <= r2 && allEmpty; rr++) {
        for (let cc = c1; cc <= c2; cc++) {
          anyInside = true;
          if (!isEmpty(target.cells[rr - 1]?.[cc - 1])) { allEmpty = false; break; }
        }
      }
      if (anyInside && allEmpty) emptyRefs.push(tokens[r.tokenIndex].text);
    }
  }
  if (emptyRefs.length) add("empty_ref", "Refers to empty cell(s): " + [...new Set(emptyRefs)].join(", "));

  // Whole-column references in heavy formulas
  const wholeCols = refs.filter(isWholeColumn);
  if (wholeCols.length && funcs.some((f) => HEAVY.includes(f))) {
    add("whole_column", "Whole-column reference(s) " + [...new Set(wholeCols.map((r) => tokens[r.tokenIndex].text))].join(", ") + " in a heavy formula");
  }

  // Volatile functions
  const volatile = [...new Set(funcs.filter((f) => VOLATILE.includes(f)))];
  if (volatile.length) add("volatile", "Volatile function(s): " + volatile.join(", "));

  return out;
}

function formulaAt(sheet: AuditSheet, row: number, col: number): string | null {
  const cell = sheet.cells[row - 1]?.[col - 1];
  if (!cell || !cell.formula || !cell.formula.startsWith("=")) return null;
  return cell.formula;
}

function checkConsistency(sheet: AuditSheet): Finding[] {
  const out: Finding[] = [];
  const rows = sheet.cells.length;
  const cols = rows ? Math.max(...sheet.cells.map((r) => r.length)) : 0;
  const flagged = new Set<string>();

  const scan = (lines: number, length: number, at: (line: number, pos: number) => [number, number]) => {
    for (let line = 1; line <= lines; line++) {
      const items: { pos: number; row: number; col: number; key: string; formula: string }[] = [];
      for (let pos = 1; pos <= length; pos++) {
        const [row, col] = at(line, pos);
        const f = formulaAt(sheet, row, col);
        if (f) items.push({ pos, row, col, key: toR1C1(f, row, col), formula: f });
      }
      if (items.length < 3) continue;
      const counts = new Map<string, number>();
      for (const it of items) counts.set(it.key, (counts.get(it.key) ?? 0) + 1);
      let dominant = "";
      let best = 0;
      for (const [k, n] of counts) if (n > best) { best = n; dominant = k; }
      if (best <= items.length / 2) continue; // no clear pattern in this line
      for (const it of items) {
        if (it.key === dominant) continue;
        const id = it.row + ":" + it.col;
        if (flagged.has(id)) continue;
        // Only flag if a neighbouring formula cell in the same line follows the dominant pattern.
        const near = items.filter((o) => o !== it && Math.abs(o.pos - it.pos) <= 2);
        if (!near.some((o) => o.key === dominant)) continue;
        flagged.add(id);
        out.push({
          sheet: sheet.name, a1: toA1(it.row, it.col), row: it.row, col: it.col, kind: "inconsistent",
          message: "Formula differs from its neighbours in the same " + (lines === cols ? "column" : "row"),
          formula: it.formula,
        });
      }
    }
  };

  scan(cols, rows, (c, r) => [r, c]); // columns
  scan(rows, cols, (r, c) => [r, c]); // rows
  return out;
}

export function auditSheet(sheet: AuditSheet, allSheets: AuditSheet[] = [sheet]): Finding[] {
  const ctx: Ctx = { sheets: new Map(allSheets.map((s) => [s.name.toUpperCase(), s])) };
  const out: Finding[] = [];
  sheet.cells.forEach((r, ri) => {
    r.forEach((_, ci) => out.push(...checkCell(ctx, sheet, ri + 1, ci + 1)));
  });
  out.push(...checkConsistency(sheet));
  return out.sort((a, b) => a.row - b.row || a.col - b.col);
}

export function auditSheets(sheets: AuditSheet[]): Finding[] {
  return sheets.flatMap((s) => auditSheet(s, sheets));
}

// ---------- ignore list ----------

export function parseIgnoreRule(text: string): IgnoreRule | null {
  const t = text.trim();
  if (!t) return null;
  const [target, kindRaw] = t.split("|").map((s) => s.trim());
  const kind = (kindRaw || "*") as FindingKind | "*";
  if (kind !== "*" && !(kind in KIND_LABELS)) return null;
  if (target === "*") return { sheet: "*", a1: "", kind };
  const bang = target.lastIndexOf("!");
  const sheet = bang >= 0 ? target.slice(0, bang).replace(/^'|'$/g, "") : "*";
  const a1 = (bang >= 0 ? target.slice(bang + 1) : target).toUpperCase().replace(/\$/g, "");
  if (a1 && !/^[A-Z]+[0-9]+$/.test(a1)) return null;
  return { sheet, a1, kind };
}

export function applyIgnore(findings: Finding[], rules: IgnoreRule[]): Finding[] {
  if (!rules.length) return findings;
  return findings.filter((f) => !rules.some((r) =>
    (r.sheet === "*" || r.sheet.toUpperCase() === f.sheet.toUpperCase()) &&
    (r.a1 === "" || r.a1 === f.a1) &&
    (r.kind === "*" || r.kind === f.kind)));
}

// ---------- plan limits ----------

export const FREE_FINDING_LIMIT = 200;

export function limitFindings(findings: Finding[], pro: boolean): { findings: Finding[]; total: number; truncated: boolean } {
  if (pro || findings.length <= FREE_FINDING_LIMIT) return { findings, total: findings.length, truncated: false };
  return { findings: findings.slice(0, FREE_FINDING_LIMIT), total: findings.length, truncated: true };
}
