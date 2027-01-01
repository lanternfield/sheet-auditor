#!/usr/bin/env python3
# Generates SVG sources for the Lanternfield Sheet Auditor graphics.
from pathlib import Path

root = Path(__file__).resolve().parent.parent
out = root / "docs" / "assets"
out.mkdir(parents=True, exist_ok=True)

# A lantern whose glass is a spreadsheet grid, with a check mark.
MARK = '''
<g>
  <path d="M52 26h24v-5a12 12 0 0 0-24 0z" fill="none"/>
  <circle cx="64" cy="24" r="9" fill="none" stroke="#f6c453" stroke-width="7"/>
  <path d="M40 43h48l-8-12H48z" fill="#f6c453"/>
  <rect x="36" y="45" width="56" height="58" rx="6" fill="#fff4d6"/>
  <path d="M55 47v54M73 47v54M38 64h52M38 83h52" stroke="#d9b56d" stroke-width="3"/>
  <rect x="36" y="45" width="56" height="58" rx="6" fill="none" stroke="#f6c453" stroke-width="6"/>
  <rect x="32" y="104" width="64" height="11" rx="4" fill="#f6c453"/>
  <circle cx="91" cy="91" r="22" fill="#e76f51" stroke="#173b3a" stroke-width="5"/>
  <path d="M81 91l7 7 13-15" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</g>'''

def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'

icon = svg(128, 128, '<rect width="128" height="128" rx="26" fill="#173b3a"/>' + MARK)

def banner(w, h):
    s = w / 440
    return svg(w, h, f'''
<rect width="{w}" height="{h}" fill="#173b3a"/>
<g transform="scale({s})">
  <g stroke="#24504e" stroke-width="2">
    {' '.join(f'<path d="M{x} 0V280"/>' for x in range(0, 441, 28))}
    {' '.join(f'<path d="M0 {y}H440"/>' for y in range(0, 281, 28))}
  </g>
  <g transform="translate(18,66) scale(1.2)">{MARK}</g>
  <text x="176" y="106" font-family="DejaVu Sans, Arial, sans-serif" font-size="17" letter-spacing="3" fill="#f6c453">LANTERNFIELD</text>
  <text x="174" y="151" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="700" fill="#fff8e8">Sheet Auditor</text>
  <text x="176" y="184" font-family="DejaVu Sans, Arial, sans-serif" font-size="17" fill="#d8e8e5">Find formula problems</text>
  <text x="176" y="207" font-family="DejaVu Sans, Arial, sans-serif" font-size="17" fill="#d8e8e5">in your spreadsheet</text>
</g>''')

(out / "icon.svg").write_text(icon)
(out / "banner.svg").write_text(banner(440, 280))
