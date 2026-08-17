#!/usr/bin/env python3
"""Markdown -> HTML paginé (CSS d'impression A4) pour export PDF par Chrome."""
import re, sys, html, os, unicodedata

CSS = """
@page { size: A4; margin: 25mm 25mm 20mm 30mm;
        @bottom-center { content: counter(page);
                         font-family: Calibri, Helvetica, Arial, sans-serif;
                         font-size: 9pt; color: #666; } }
@page :first { @bottom-center { content: ""; } }
* { box-sizing: border-box; }
body { font-family: Calibri, Helvetica, Arial, sans-serif; font-size: 11pt;
       line-height: 1.45; color: #1a1a1a; margin: 0; }
h1 { font-size: 19pt; color: #1F4E79; margin: 0 0 14pt; font-weight: 600;
     break-after: avoid; }
h2 { font-size: 14.5pt; color: #1F4E79; margin: 20pt 0 7pt; font-weight: 600;
     break-after: avoid; }
h3 { font-size: 12.5pt; color: #1F4E79; margin: 15pt 0 5pt; font-weight: 600;
     break-after: avoid; }
h4 { font-size: 11.5pt; color: #1F4E79; margin: 12pt 0 4pt; font-weight: 600;
     break-after: avoid; }
p { margin: 0 0 8pt; text-align: justify; }
strong { font-weight: 600; }
code { font-family: Menlo, Consolas, monospace; font-size: 9.5pt; color: #B03060; }
pre { font-family: Menlo, Consolas, monospace; font-size: 8.5pt; background: #F4F7FB;
      padding: 8pt 10pt; margin: 6pt 0 12pt; line-height: 1.35; color: #1A2A3A;
      white-space: pre-wrap; word-wrap: break-word; break-inside: avoid; }
pre code { font-size: inherit; color: inherit; }
table { border-collapse: collapse; width: 100%; margin: 6pt 0 14pt;
        font-size: 9.5pt; }
tr { break-inside: avoid; }
thead { display: table-header-group; }
th, td { border: 0.5pt solid #9BB4CC; padding: 4pt 6pt; text-align: left;
         vertical-align: top; }
th { background: #DCE6F1; font-weight: 600; }
blockquote { margin: 8pt 0 12pt; padding: 7pt 12pt; background: #EEF4FB;
             color: #555D66; font-style: italic; break-inside: avoid; }
blockquote strong { color: #1a1a1a; font-style: normal; }
ul, ol { margin: 0 0 9pt; padding-left: 20pt; }
li { margin-bottom: 3pt; text-align: justify; }
hr { border: none; border-top: 0.5pt solid #C9D6E2; margin: 12pt 0; }
figure { margin: 12pt 0 14pt; text-align: center; break-inside: avoid; }
figure img { max-width: 100%; height: auto; }
figcaption { font-size: 9.5pt; font-style: italic; color: #555D66; margin-top: 5pt; }
.saut { break-after: page; }
.garde { text-align: center; }
.garde p, .garde h1, .garde h2 { text-align: center; }
.garde h1 { font-size: 22pt; margin-top: 40pt; }
.garde table { width: 75%; margin: 10pt auto 14pt; }
nav.toc a { text-decoration: none; color: #1a1a1a; }
nav.toc .n1 { font-weight: 600; margin: 8pt 0 3pt; }
nav.toc .n2 { margin-left: 14pt; }
nav.toc .n3 { margin-left: 30pt; color: #444; font-size: 10.5pt; }
"""


PAGINER = False


def ancre(txt):
    t = unicodedata.normalize('NFKD', txt).encode('ascii', 'ignore').decode()
    t = re.sub(r'[^a-zA-Z0-9]+', '-', t).strip('-').lower()
    return t or 'section'


def enligne(t):
    t = html.escape(t)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<!\*)\*([^*]+)\*(?!\*)', r'<em>\1</em>', t)
    return t


def convertir(md_path, html_path, titre="Mémoire"):
    base = os.path.dirname(os.path.abspath(md_path))
    lignes = open(md_path, encoding='utf-8').read().split('\n')
    out, titres = [], []
    i, n = 0, len(lignes)
    premier_h1 = True

    while i < n:
        ln = lignes[i]
        s = ln.strip()

        if s == '<!--PAGEBREAK-->':
            out.append('<div class="saut"></div>'); i += 1; continue
        if s == '<!--TOC-->':
            out.append('@@TOC@@'); i += 1; continue

        if s.startswith('```'):
            buf, i = [], i + 1
            while i < n and not lignes[i].startswith('```'):
                buf.append(lignes[i]); i += 1
            out.append('<pre><code>' + html.escape('\n'.join(buf)) + '</code></pre>')
            i += 1; continue

        if s.startswith('|') and i + 1 < n and re.match(r'^\|[\s:|-]+\|$', lignes[i + 1].strip()):
            rows = [[c.strip() for c in s.strip('|').split('|')]]
            i += 2
            while i < n and lignes[i].strip().startswith('|'):
                rows.append([c.strip() for c in lignes[i].strip().strip('|').split('|')]); i += 1
            t = ['<table><thead><tr>']
            t += [f'<th>{enligne(c)}</th>' for c in rows[0]]
            t.append('</tr></thead><tbody>')
            for r in rows[1:]:
                t.append('<tr>' + ''.join(f'<td>{enligne(c)}</td>' for c in r) + '</tr>')
            t.append('</tbody></table>')
            out.append(''.join(t)); continue

        if not s:
            i += 1; continue

        m = re.match(r'^!\[(.*?)\]\((.+?)\)$', s)
        if m:
            leg, src = m.group(1), os.path.join(base, m.group(2))
            cap = f'<figcaption>{enligne(leg)}</figcaption>' if leg else ''
            out.append(f'<figure><img src="file://{src}" alt="{html.escape(leg)}">{cap}</figure>')
            i += 1; continue

        if s in ('---', '***', '___'):
            out.append('<hr>'); i += 1; continue

        m = re.match(r'^(#{1,4})\s+(.*)$', s)
        if m:
            lv, tx = len(m.group(1)), m.group(2)
            a = ancre(tx)
            if lv <= 3:
                titres.append((lv, re.sub(r'\*\*(.+?)\*\*', r'\1', tx), a))
            cls = ' class="garde"' if (lv == 1 and premier_h1) else ''
            if lv == 1:
                premier_h1 = False
            out.append(f'<h{lv} id="{a}"{cls}>{enligne(tx)}</h{lv}>')
            i += 1; continue

        if s.startswith('>'):
            buf = []
            while i < n and lignes[i].strip().startswith('>'):
                buf.append(lignes[i].strip().lstrip('>').strip()); i += 1
            out.append('<blockquote>' + enligne(' '.join(x for x in buf if x)) + '</blockquote>')
            continue

        if re.match(r'^([-*]|\d+\.)\s+', s):
            ordonnee = bool(re.match(r'^\d+\.\s', s))
            items = []
            while i < n and re.match(r'^([-*]|\d+\.)\s+', lignes[i].strip()):
                txt = re.sub(r'^([-*]|\d+\.)\s+', '', lignes[i].strip()); i += 1
                while i < n and lignes[i].startswith(('  ', '\t')) and lignes[i].strip() \
                        and not re.match(r'^([-*]|\d+\.)\s', lignes[i].strip()):
                    txt += ' ' + lignes[i].strip(); i += 1
                items.append(txt)
            bal = 'ol' if ordonnee else 'ul'
            out.append(f'<{bal}>' + ''.join(f'<li>{enligne(x)}</li>' for x in items) + f'</{bal}>')
            continue

        buf = [s]; i += 1
        while i < n and lignes[i].strip() and not re.match(
                r'^(#{1,4}\s|```|\||>|[-*]\s|\d+\.\s|---$|<!--)', lignes[i].strip()):
            buf.append(lignes[i].strip()); i += 1
        out.append(f'<p>{enligne(" ".join(buf))}</p>')

    corps = '\n'.join(out)
    # tout ce qui précède le premier saut de page constitue la page de garde
    if '<div class="saut"></div>' in corps:
        tete, reste = corps.split('<div class="saut"></div>', 1)
        corps = f'<div class="garde">{tete}</div><div class="saut"></div>{reste}'
    toc = ['<nav class="toc">']
    for lv, tx, a in titres:
        if a == ancre(titres[0][1]):
            continue
        toc.append(f'<div class="n{lv}"><a href="#{a}">{html.escape(tx)}</a></div>')
    toc.append('</nav>')
    corps = corps.replace('@@TOC@@', '\n'.join(toc))

    pagedjs = ('<script src="https://unpkg.com/pagedjs/dist/paged.polyfill.js">'
               '</script>') if PAGINER else ''
    doc = (f'<!doctype html><html lang="fr"><head><meta charset="utf-8">'
           f'<title>{html.escape(titre)}</title><style>{CSS}</style>{pagedjs}'
           f'</head><body>{corps}</body></html>')
    open(html_path, 'w', encoding='utf-8').write(doc)
    print(f'HTML -> {os.path.basename(html_path)} ({len(titres)} titres indexés)')


if __name__ == '__main__':
    convertir(sys.argv[1], sys.argv[2],
              sys.argv[3] if len(sys.argv) > 3 else "Mémoire")
