#!/usr/bin/env python3
"""Produit la version PDF du mémoire : markdown -> HTML paginé -> PDF (Chrome)."""
import os, re, subprocess, sys

ICI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.expanduser("~/Desktop/guichet-unique/docs")
MD = os.path.join(DOCS, "Memoire-complet.md")
HTML = os.path.join(DOCS, "Memoire-complet.html")
PDF = os.path.join(DOCS, "Memoire-complet.pdf")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if not os.path.exists(MD):
    sys.exit("Memoire-complet.md absent : lancer d'abord construire-memoire.py")
if not os.path.exists(CHROME):
    sys.exit("Google Chrome introuvable — requis pour la conversion PDF")

sys.path.insert(0, ICI)
from md2html import convertir

convertir(MD, HTML, "Guichet unique administratif et identité numérique souveraine")

subprocess.run([CHROME, "--headless", "--disable-gpu", "--no-pdf-header-footer",
                "--allow-file-access-from-files",
                f"--print-to-pdf={PDF}", f"file://{HTML}"],
               capture_output=True)

if not os.path.exists(PDF):
    sys.exit("la conversion a échoué")

d = open(PDF, "rb").read()
pages = len(re.findall(rb"/Type\s*/Page[^s]", d))
print(f"\nPDF : {pages} pages · {len(d)/1024/1024:.2f} Mo")
print(f"-> {PDF}")
