#!/usr/bin/env python3
# Builds the static GitHub Pages site in docs/.
import html, re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
docs = root / "docs"
CHECKOUT = "https://buy.polar.sh/polar_cl_1De67VWYFhdJREEWGMOlk3Tl4F2Vxn111ALXV35oNgO"
ISSUES = "https://github.com/lanternfield/sheet-auditor/issues"
TICK = chr(96)

def inline(text):
    s = html.escape(text)
    s = re.sub(TICK + "(.+?)" + TICK, r"<code>\1</code>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"(https://[^\s<]+)", r'<a href="\1">\1</a>', s)
    return s

def markdown(text):
    out, items, kind = [], [], None
    def flush():
        nonlocal items, kind
        if items:
            out.append(f"<{kind}>" + "".join(f"<li>{inline(i)}</li>" for i in items) + f"</{kind}>")
        items, kind = [], None
    for line in text.splitlines():
        ul = re.match(r"- (.*)", line)
        ol = re.match(r"\d+\. (.*)", line)
        if ul or ol:
            k = "ul" if ul else "ol"
            if kind != k:
                flush()
            kind = k
            items.append((ul or ol).group(1))
            continue
        flush()
        if not line.strip():
            continue
        h = re.match(r"(#{1,3}) (.*)", line)
        if h:
            n = len(h.group(1))
            out.append(f"<h{n}>{inline(h.group(2))}</h{n}>")
        else:
            out.append(f"<p>{inline(line)}</p>")
    flush()
    return "\n".join(out)

def page(title, body, description):
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description)}">
<link rel="icon" href="assets/icon-32.png" type="image/png">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header><div class="wrap nav">
<a class="brand" href="index.html"><img src="assets/icon-32.png" width="32" height="32" alt=""> Lanternfield</a>
<nav><a href="index.html">Home</a><a href="index.html#support">Support</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a></nav>
</div></header>
<main class="wrap">
{body}
</main>
<footer class="wrap">Sheet Auditor by Lanternfield. Not affiliated with or endorsed by Google.</footer>
</body>
</html>
"""

home = f"""
<section class="hero">
<img src="assets/icon-128.png" width="96" height="96" alt="">
<div>
<h1>Sheet Auditor</h1>
<p class="lead">Find formula problems in your spreadsheet in one click. Sheet Auditor lists every issue in a sidebar; select a finding to jump to the cell.</p>
<div class="actions"><a class="button" href="{CHECKOUT}">Get Pro: 15 USD, one-time</a><a href="https://github.com/lanternfield/sheet-auditor">View on GitHub</a></div>
</div>
</section>

<h2>What it checks</h2>
<ul>
<li><strong>Formula errors:</strong> #REF!, #N/A, #DIV/0!, #VALUE!, #NAME? and more.</li>
<li><strong>Hard-coded numbers:</strong> values typed inside formulas, such as <code>=A1*1.23</code>.</li>
<li><strong>Inconsistent formulas:</strong> formulas that differ from their neighbours in the same row or column.</li>
<li><strong>Empty references:</strong> formulas that refer to empty cells.</li>
<li><strong>Whole-column references:</strong> <code>A:A</code> references in heavy formulas.</li>
<li><strong>Volatile functions:</strong> NOW, RAND, INDIRECT, OFFSET and others.</li>
</ul>

<h2>Plans</h2>
<div class="plans">
<div><h3>Free</h3><p>Audit the active sheet and see up to 200 findings.</p></div>
<div><h3>Pro: 15 USD</h3><p>One-time payment, no subscription. Audit all sheets, see unlimited findings, export the report to a new sheet, and ignore findings you don't need.</p><p><a href="{CHECKOUT}">Buy Sheet Auditor Pro</a></p></div>
</div>

<h2>How to use it</h2>
<ol>
<li>Open a spreadsheet and choose <strong>Extensions → Sheet Auditor → Open Sheet Auditor</strong>.</li>
<li>Click <strong>Run audit</strong>.</li>
<li>Click a finding to select its cell.</li>
</ol>
<p>Sheet Auditor only accesses the spreadsheet you open it in. Your spreadsheet data stays in your spreadsheet. Read the <a href="privacy.html">privacy policy</a>.</p>

<h2 id="support">Support</h2>
<p>For questions, bug reports or feature requests, open an issue on <a href="{ISSUES}">GitHub Issues</a>. Please describe what you expected and what happened. Issues are public: do not post license keys or private spreadsheet data.</p>
<p>Receipts, invoices and purchases are handled by Polar, which sends a receipt to the email address used at checkout.</p>
"""

(docs / "index.html").write_text(page("Sheet Auditor | Lanternfield", home, "Find formula errors, hard-coded numbers and inconsistent formulas in your spreadsheet."))
(docs / "privacy.html").write_text(page("Privacy Policy | Sheet Auditor", markdown((root / "PRIVACY.md").read_text()), "Privacy policy for Sheet Auditor by Lanternfield."))
(docs / "terms.html").write_text(page("Terms of Use | Sheet Auditor", markdown((root / "TERMS.md").read_text()), "Terms of use for Sheet Auditor by Lanternfield."))
(docs / "style.css").write_text("""* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Arial, sans-serif; color: #1d2b2a; background: #fffdf7; line-height: 1.6; }
.wrap { max-width: 820px; margin: 0 auto; padding: 0 20px; }
header { background: #173b3a; color: #fff; }
.nav { display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; align-items: center; padding-top: 12px; padding-bottom: 12px; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 700; }
header a { color: #fff; text-decoration: none; }
nav { display: flex; flex-wrap: wrap; gap: 16px; }
main { padding-top: 32px; padding-bottom: 32px; }
a { color: #17645e; overflow-wrap: anywhere; }
.hero { display: flex; gap: 24px; align-items: flex-start; }
.hero img { flex: none; }
h1 { margin: 0 0 8px; font-size: 40px; line-height: 1.15; }
h2 { margin-top: 36px; }
.lead { font-size: 19px; }
.actions { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
.button { display: inline-block; background: #173b3a; color: #fff; padding: 10px 16px; border-radius: 8px; text-decoration: none; font-weight: 600; }
.plans { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
.plans div { border: 1px solid #ddd6c3; border-radius: 10px; padding: 4px 18px; background: #fff; }
code { background: #f1ecdd; padding: 1px 5px; border-radius: 4px; }
footer { border-top: 1px solid #e5dfcf; padding-top: 16px; padding-bottom: 28px; color: #52605e; font-size: 14px; }
@media (max-width: 520px) { .hero { flex-direction: column; } h1 { font-size: 32px; } }
""")
(docs / ".nojekyll").write_text("")
print("Site written to docs/")
