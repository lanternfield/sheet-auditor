import type { AuditSheet } from "../src/audit";

// Builds a fake grid. "=..." is a formula; { f, d } sets formula and displayed value; other strings are plain values.
export function sheet(name: string, rows: (string | { f: string; d: string })[][]): AuditSheet {
  return {
    name,
    cells: rows.map((r) => r.map((c) => {
      if (typeof c !== "string") return { formula: c.f, display: c.d };
      return c.startsWith("=") ? { formula: c, display: "" } : { formula: "", display: c };
    })),
  };
}
