import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ALLOWED = [
  "https://www.googleapis.com/auth/spreadsheets.currentonly",
  "https://www.googleapis.com/auth/script.container.ui",
  "https://www.googleapis.com/auth/script.locale",
];

function filesIn(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesIn(join(dir, e.name)) : [join(dir, e.name)]);
}

describe("permissions guard", () => {
  it("appsscript.json only asks for allowed scopes", () => {
    for (const p of [join(root, "appsscript.json"), join(root, "appsscript/appsscript.json")]) {
      if (!existsSync(p)) continue;
      const manifest = JSON.parse(readFileSync(p, "utf8"));
      const scopes: string[] = manifest.oauthScopes ?? [];
      expect(scopes.length).toBeGreaterThan(0);
      for (const s of scopes) expect(ALLOWED, p + " has " + s).toContain(s);
      expect(scopes).toContain("https://www.googleapis.com/auth/spreadsheets.currentonly");
    }
  });

  it("no source or built file uses UrlFetchApp or external requests", () => {
    const files = [...filesIn(join(root, "src")), ...filesIn(join(root, "appsscript")), join(root, "appsscript.json")];
    expect(files.length).toBeGreaterThan(3);
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toMatch(/UrlFetchApp/);
      expect(text, f).not.toMatch(/script\.external_request/);
    }
  });

  it("the sidebar validates the license with Polar directly", () => {
    const html = readFileSync(join(root, "src/Sidebar.html"), "utf8");
    expect(html).toContain("https://api.polar.sh/v1/customer-portal/license-keys/validate");
    expect(html).toContain("2459ab30-d40a-47c3-8b8d-bf02513094be");
  });
});
