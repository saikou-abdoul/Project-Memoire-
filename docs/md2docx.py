#!/usr/bin/env python3
"""Convertisseur Markdown -> Word pour les rapports du memoire."""
import re, sys, os
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

BLEU = RGBColor(0x1F, 0x4E, 0x79)
GRIS = RGBColor(0x55, 0x5D, 0x66)


def shade(el_parent, hexcolor):
    el = OxmlElement('w:shd')
    el.set(qn('w:val'), 'clear')
    el.set(qn('w:fill'), hexcolor)
    el_parent.append(el)


def add_runs(par, text, base_size=11):
    for tok in re.split(r'(\*\*.+?\*\*|`[^`]+`|\*[^*]+\*)', text):
        if not tok:
            continue
        if tok.startswith('**') and tok.endswith('**'):
            r = par.add_run(tok[2:-2]); r.bold = True
        elif tok.startswith('`') and tok.endswith('`'):
            r = par.add_run(tok[1:-1]); r.font.name = 'Consolas'
            r.font.size = Pt(base_size - 1.5)
            r.font.color.rgb = RGBColor(0xB0, 0x30, 0x60)
        elif tok.startswith('*') and tok.endswith('*') and len(tok) > 2:
            r = par.add_run(tok[1:-1]); r.italic = True
        else:
            r = par.add_run(tok)
        r.font.size = Pt(base_size)


def code_block(doc, lines):
    par = doc.add_paragraph()
    par.paragraph_format.left_indent = Inches(0.25)
    par.paragraph_format.space_before = Pt(6)
    par.paragraph_format.space_after = Pt(10)
    shade(par._p.get_or_add_pPr(), 'F4F7FB')
    r = par.add_run('\n'.join(lines))
    r.font.name = 'Consolas'
    r.font.size = Pt(8.5)
    r.font.color.rgb = RGBColor(0x1A, 0x2A, 0x3A)


def table_block(doc, rows):
    cols = len(rows[0])
    t = doc.add_table(rows=0, cols=cols)
    t.style = 'Light Grid Accent 1'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate(rows):
        cells = t.add_row().cells
        for j, txt in enumerate(row[:cols]):
            cells[j].text = ''
            p = cells[j].paragraphs[0]
            add_runs(p, txt, base_size=9.5)
            if i == 0:
                for r in p.runs:
                    r.bold = True
    doc.add_paragraph()


# Styles portant les légendes. Ils ne servent pas qu'à l'apparence : ce sont
# EUX que Word suit pour dresser la liste des figures et celle des tableaux,
# avec les numéros de page. Sans style dédié, une légende n'est qu'un
# paragraphe comme un autre, et aucune liste ne peut la retrouver.
#
# Les noms sont sans accent à dessein : ils sont recopiés tels quels dans
# l'instruction du champ, et un accent mal encodé y casse la liste en silence.
LEGENDE_FIGURE  = 'Legende figure'
LEGENDE_TABLEAU = 'Legende tableau'


def creer_styles_legende(doc):
    from docx.enum.style import WD_STYLE_TYPE
    for nom in (LEGENDE_FIGURE, LEGENDE_TABLEAU):
        if nom in [s.name for s in doc.styles]:
            continue
        st = doc.styles.add_style(nom, WD_STYLE_TYPE.PARAGRAPH)
        st.base_style = doc.styles['Normal']
        st.font.size = Pt(9.5)
        st.font.color.rgb = GRIS
        st.font.italic = True
        # Écartée de la table des matières principale : une légende n'est pas
        # un titre, et la voir apparaître dans le sommaire serait une erreur.
        st.quick_style = False


def champ(doc, instruction, message, style=None):
    """Insère un champ Word natif : la pagination se calcule à la mise à jour."""
    p = doc.add_paragraph(style=style) if style else doc.add_paragraph()
    r = p.add_run()
    deb = OxmlElement('w:fldChar'); deb.set(qn('w:fldCharType'), 'begin')
    ins = OxmlElement('w:instrText'); ins.set(qn('xml:space'), 'preserve')
    ins.text = instruction
    sep = OxmlElement('w:fldChar'); sep.set(qn('w:fldCharType'), 'separate')
    txt = OxmlElement('w:t')
    txt.text = message
    fin = OxmlElement('w:fldChar'); fin.set(qn('w:fldCharType'), 'end')
    for el in (deb, ins, sep, txt, fin):
        r._r.append(el)


MISE_A_JOUR = ("Sélectionner tout le document (Ctrl+A ou Cmd+A) "
               "puis appuyer sur F9 pour calculer la pagination.")


def champ_toc(doc):
    champ(doc, r'TOC \o "1-3" \h \z \u', 'Table des matieres — ' + MISE_A_JOUR)


def champ_liste(doc, style_suivi, quoi):
    """Liste des figures ou des tableaux, dressée d'après le style des légendes.

    On suit un STYLE plutôt qu'un compteur SEQ : les légendes du mémoire
    portent déjà leur numéro écrit à la main, par chapitre (« Figure 3.1 »).
    Un compteur en ajouterait un second, et « Figure 1 Figure 3.1 » n'aiderait
    personne.
    """
    champ(doc, f'TOC \\h \\z \\t "{style_suivi},1"',
          f'Liste des {quoi} — ' + MISE_A_JOUR)


def convert(md_path, docx_path):
    doc = Document()
    st = doc.styles['Normal']
    st.font.name = 'Calibri'
    st.font.size = Pt(11)
    creer_styles_legende(doc)

    lines = open(md_path, encoding='utf-8').read().split('\n')
    i, n = 0, len(lines)
    while i < n:
        line = lines[i]

        if line.startswith('```'):
            buf, i = [], i + 1
            while i < n and not lines[i].startswith('```'):
                buf.append(lines[i]); i += 1
            code_block(doc, buf); i += 1
            continue

        if line.startswith('|') and i + 1 < n and re.match(r'^\|[\s:|-]+\|$', lines[i + 1]):
            rows = [[c.strip() for c in line.strip('|').split('|')]]
            i += 2
            while i < n and lines[i].startswith('|'):
                rows.append([c.strip() for c in lines[i].strip('|').split('|')]); i += 1
            table_block(doc, rows)
            continue

        stripped = line.strip()
        if not stripped:
            i += 1; continue

        if stripped == '<!--PAGEBREAK-->':
            doc.add_page_break(); i += 1; continue

        if stripped == '<!--TOC-->':
            champ_toc(doc); i += 1; continue

        if stripped == '<!--TOC-FIGURES-->':
            champ_liste(doc, LEGENDE_FIGURE, 'figures'); i += 1; continue

        if stripped == '<!--TOC-TABLEAUX-->':
            champ_liste(doc, LEGENDE_TABLEAU, 'tableaux'); i += 1; continue

        # La légende d'un tableau : une ligne qui ne contient qu'elle. Elle doit
        # être reconnue AVANT le traitement des paragraphes ordinaires, sans quoi
        # elle deviendrait du gras sans style, et la liste ne la trouverait pas.
        m_cap = re.match(r'^\*\*(Tableau\s+[^*]+)\*\*$', stripped)
        if m_cap:
            p = doc.add_paragraph(style=LEGENDE_TABLEAU)
            p.paragraph_format.space_before = Pt(10)
            p.paragraph_format.space_after = Pt(4)
            r = p.add_run(m_cap.group(1).strip())
            r.bold = True; r.italic = False
            r.font.color.rgb = BLEU
            i += 1; continue

        m_img = re.match(r'^!\[(.*?)\]\((.+?)\)$', stripped)
        if m_img:
            legende, chemin = m_img.group(1), m_img.group(2)
            chemin = os.path.join(os.path.dirname(os.path.abspath(md_path)), chemin)
            p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(12)
            p.add_run().add_picture(chemin, width=Inches(6.1))
            if legende:
                c = doc.add_paragraph(style=LEGENDE_FIGURE)
                c.alignment = WD_ALIGN_PARAGRAPH.CENTER
                c.paragraph_format.space_after = Pt(14)
                c.add_run(legende)
            i += 1; continue

        if stripped in ('---', '***', '___'):
            p = doc.add_paragraph()
            pPr = p._p.get_or_add_pPr()
            bd = OxmlElement('w:pBdr'); bt = OxmlElement('w:bottom')
            bt.set(qn('w:val'), 'single'); bt.set(qn('w:sz'), '6')
            bt.set(qn('w:color'), 'C9D6E2')
            bd.append(bt); pPr.append(bd)
            i += 1; continue

        m = re.match(r'^(#{1,4})\s+(.*)$', stripped)
        if m:
            niveau, texte = len(m.group(1)), m.group(2)
            if niveau == 1 and not doc.paragraphs:
                p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = p.add_run(texte); r.bold = True
                r.font.size = Pt(20); r.font.color.rgb = BLEU
            else:
                h = doc.add_heading(level=min(niveau, 4))
                r = h.add_run(re.sub(r'\*\*(.+?)\*\*', r'\1', texte))
                r.font.color.rgb = BLEU
                r.font.size = Pt({1: 16, 2: 14, 3: 12.5, 4: 11.5}[min(niveau, 4)])
            i += 1; continue

        if stripped.startswith('>'):
            buf = []
            while i < n and lines[i].strip().startswith('>'):
                buf.append(lines[i].strip().lstrip('>').strip()); i += 1
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Inches(0.35)
            shade(p._p.get_or_add_pPr(), 'EEF4FB')
            add_runs(p, ' '.join(x for x in buf if x))
            for r in p.runs:
                r.italic = True
                if not r.bold:
                    r.font.color.rgb = GRIS
            continue

        m = re.match(r'^[-*]\s+(.*)$', stripped) or re.match(r'^\d+\.\s+(.*)$', stripped)
        if m:
            style = 'List Bullet' if re.match(r'^[-*]\s', stripped) else 'List Number'
            buf = [m.group(1)]; i += 1
            while i < n and lines[i].startswith(('  ', '\t')) and lines[i].strip() \
                    and not re.match(r'^[-*]\s|^\d+\.\s', lines[i].strip()):
                buf.append(lines[i].strip()); i += 1
            p = doc.add_paragraph(style=style)
            add_runs(p, ' '.join(buf)); continue

        buf = [stripped]; i += 1
        while i < n and lines[i].strip() and not re.match(
                r'^(#{1,4}\s|```|\||>|[-*]\s|\d+\.\s|---$)', lines[i].strip()):
            buf.append(lines[i].strip()); i += 1
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(8)
        add_runs(p, ' '.join(buf))

    doc.save(docx_path)
    print('OK ->', docx_path)


if __name__ == '__main__':
    convert(sys.argv[1], sys.argv[2])
