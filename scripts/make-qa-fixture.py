#!/usr/bin/env python3
# Creates a small XLSX with every Sheet Auditor issue type (stdlib only).
import json, zipfile
from pathlib import Path
from xml.sax.saxutils import escape

root = Path(__file__).resolve().parent.parent
sheets = {
    "Audit Test": [
        ["A value", "B value", "C value", "Finding test", "Formula"],
        [10, 3, 4, "Division by zero (#DIV/0!)", "=A2/0"],
        [20, 4, 5, "Missing lookup (#N/A)", '=NA()'],
        [30, 5, 6, "Deleted reference (#REF!)", "=#REF!+A4"],
        [40, 6, 7, "Unknown function (#NAME?)", "=NOSUCHFUNC(A5)"],
        [50, 7, 8, "Wrong value (#VALUE!)", '=VALUE("abc")'],
        [60, 8, 9, "Hard-coded number", "=A2*1.23"],
        [70, 9, 10, "Empty reference", "=H20+A3"],
        [80, 10, 11, "Whole-column reference", "=SUM(B:B)"],
        [90, 11, 12, "Volatile: NOW", "=NOW()"],
        [100, 12, 13, "Volatile: RAND", "=RAND()"],
        [110, 13, 14, "Volatile: INDIRECT", '=INDIRECT("A4")'],
        [120, 14, 15, "Volatile: OFFSET", "=OFFSET(A4,1,0)"],
        [],
        ["Row consistency"],
        ["=A2+A3", "=B2+B3", "=C2-C3", "=D2", ""],
    ],
    "Second Sheet": [
        ["Second sheet (Pro all-sheets audit)", "=RAND()"],
    ],
}

# Use a clean row-consistency example in row 16, based on rows 2 and 3.
sheets["Audit Test"][15] = ["=A2+A3", "=B2+B3", "=C2-C3", "=D2+D3", "=E2"]
# Build row 16 from a dedicated numeric pair so the pattern is obvious.
sheets["Audit Test"][15] = [2, 2, 2, 2, 2]
sheets["Audit Test"][16:] = [
    [4, 4, 4, 4, 4],
    ["=A16+A17", "=B16+B17", "=C16-C17", "=D16+D17", "=E16+E17"],
]

def col(n):
    s = ""
    while n:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s

def xml(rows):
    out = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
           '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="5" width="24" customWidth="1"/></cols><sheetData>']
    for ri, row in enumerate(rows, 1):
        out.append(f'<row r="{ri}">')
        for ci, v in enumerate(row, 1):
            ref = f"{col(ci)}{ri}"
            if v == "":
                continue
            if isinstance(v, (int, float)):
                out.append(f'<c r="{ref}"><v>{v}</v></c>')
            elif v.startswith("="):
                out.append(f'<c r="{ref}"><f>{escape(v[1:])}</f></c>')
            else:
                out.append(f'<c r="{ref}" t="inlineStr"><is><t>{escape(v)}</t></is></c>')
        out.append("</row>")
    out.append("</sheetData></worksheet>")
    return "".join(out)

qa = root / "qa"
qa.mkdir(exist_ok=True)
names = list(sheets)
with zipfile.ZipFile(qa / "sheet-auditor-test.xlsx", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        "".join(f'<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' for i in range(1, len(names)+1)) + "</Types>")
    z.writestr("_rels/.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    z.writestr("xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        "".join(f'<sheet name="{escape(n)}" sheetId="{i}" r:id="rId{i}"/>' for i, n in enumerate(names, 1)) + '</sheets><calcPr calcMode="auto" fullCalcOnLoad="1"/></workbook>')
    z.writestr("xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        "".join(f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{i}.xml"/>' for i in range(1, len(names)+1)) + "</Relationships>")
    for i, n in enumerate(names, 1):
        z.writestr(f"xl/worksheets/sheet{i}.xml", xml(sheets[n]))
print(qa / "sheet-auditor-test.xlsx")
