"""Pone ?v=<versión> en todos los css/js (HTML e imports) para que el navegador no use copias viejas.
Uso: python3 herramientas/version.py   (antes de cada commit que cambie la web)"""
import re, time
from pathlib import Path
RAIZ = Path(__file__).resolve().parent.parent
v = time.strftime("%Y%m%d%H%M")
for p in list(RAIZ.glob("*.html")) + list((RAIZ / "js").glob("*.js")):
    s = p.read_text()
    n = re.sub(r'((?:src|href)="(?:css|js)/[\w.-]+\.(?:css|js))(?:\?v=\w+)?"', rf'\1?v={v}"', s)
    n = re.sub(r'(from\s+"\./[\w.-]+\.js)(?:\?v=\w+)?"', rf'\1?v={v}"', n)
    n = re.sub(r'(import\s*\{[^}]*\}\s*from\s*"\./js/[\w.-]+\.js)(?:\?v=\w+)?"', rf'\1?v={v}"', n)
    n = re.sub(r'(href="(?:ecografo|sonda)\.html)(?:\?v=\w+)?"', rf'\1?v={v}"', n)   # páginas enlazadas
    if n != s: p.write_text(n); print("versión", v, "→", p.name)
