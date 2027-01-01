// Bundles src/ into appsscript/ ready for "clasp push".
import { build } from "esbuild";
import { mkdirSync, rmSync, writeFileSync, readFileSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "appsscript");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const result = await build({
  entryPoints: [join(root, "src/code.ts")],
  bundle: true,
  format: "iife",
  globalName: "__sheetAuditor",
  target: "es2019",
  write: false,
});
const bundled = result.outputFiles[0].text;

// Apps Script only exposes top-level function declarations to menus and google.script.run.
const exposed = [
  "onOpen", "onInstall", "showSidebar", "getState", "saveLicenseResult", "revalidateStored",
  "removeLicense", "runAudit", "selectCell", "exportReport", "addIgnoreRule", "clearIgnoreRules",
];
const wrappers = exposed.map((n) => "function " + n + "() { return __sheetAuditor." + n + ".apply(null, arguments); }").join("\n");
writeFileSync(join(out, "Code.gs"), bundled + "\n" + wrappers + "\n");

copyFileSync(join(root, "src/Sidebar.html"), join(out, "Sidebar.html"));
copyFileSync(join(root, "appsscript.json"), join(out, "appsscript.json"));
console.log("Built appsscript/: " + ["Code.gs", "Sidebar.html", "appsscript.json"].join(", "));
