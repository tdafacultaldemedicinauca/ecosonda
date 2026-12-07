"""Recorta las figuras de páginas del Hofer y las clasifica (foto / eco / dibujo).

Uso: python3 extraer.py <pdf> --paginas 24-29
Salida: salida/fig/*.jpg, salida/figuras.json, salida/texto_pNN.txt, salida/contacto.jpg
"""
import argparse, json, re, subprocess
from pathlib import Path

import fitz
import numpy as np
from PIL import Image, ImageDraw

AQUI = Path(__file__).parent
SAL = AQUI / "salida"
PIE = re.compile(r"^F[il1]g\.?\s*(\d+)\s*[-–]\s*(\d+)\s*([a-d])?\s*$", re.I)


def ocr(png):
    out = subprocess.run([str(SAL / "ocr"), str(png)], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def caja_desde_pie(gris, pie, pies, W, H):
    """Sube desde el pie de figura hasta el borde superior de la imagen que tiene encima."""
    oscuro = (gris < 175).copy()
    borde = oscuro.mean(axis=0) > 0.5          # sombra del lomo/borde del escaneo
    borde[int(W*0.08):int(W*0.92)] = False
    oscuro[:, borde] = False
    cx, cy = int(pie["x"]), int(pie["y"])
    misma_fila = [p["x"] for p in pies if abs(p["y"] - pie["y"]) < 25 and p["x"] > pie["x"] + 50]
    xa = max(0, cx - int(W*0.012))
    xb = int(min(misma_fila) - W*0.012) if misma_fila else int(min(cx + W*0.31, W*0.94))
    filas = oscuro[:, xa:xb].mean(axis=1)
    y = cy - 4
    while y > 0 and filas[y] < 0.004:
        y -= 1
    abajo = y
    hueco = 0; arriba = y
    while y > 0:
        if filas[y] < 0.004:
            hueco += 1
            if hueco >= 7:
                break
        else:
            hueco = 0; arriba = y
        y -= 1
    if abajo - arriba < H*0.06:
        return None
    cols = oscuro[arriba:abajo, xa:xb].mean(axis=0) > 0.01
    # tramo contiguo más ancho, tolerando huecos de < 14 px
    tramos = []; ini = None; ult = None
    for x, v in enumerate(cols):
        if v:
            if ini is None or x - ult > 14:
                if ini is not None:
                    tramos.append((ini, ult))
                ini = x
            ult = x
    if ini is not None:
        tramos.append((ini, ult))
    if not tramos:
        return None
    x0, x1 = max(tramos, key=lambda t: t[1] - t[0])
    return (xa + x0, arriba, xa + x1 + 1, abajo + 1)


def clasificar(crop):
    a = np.asarray(crop.convert("RGB"), dtype=np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    sat = (np.max(a, axis=2) - np.min(a, axis=2)).mean()
    luz = a.mean()
    blanco = ((r > 225) & (g > 225) & (b > 225)).mean()
    if blanco > 0.35:
        return "dibujo"
    return "eco" if luz < 160 else "foto"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--paginas", required=True)
    args = ap.parse_args()
    p0, p1 = map(int, args.paginas.split("-"))
    (SAL / "fig").mkdir(parents=True, exist_ok=True)
    (SAL / "paginas").mkdir(parents=True, exist_ok=True)
    doc = fitz.open(args.pdf)
    figuras = []
    for pg in range(p0, p1+1):
        png = SAL / "paginas" / f"p{pg}.png"
        if not png.exists():
            doc[pg-1].get_pixmap(dpi=200).save(str(png))
        img = Image.open(png).convert("RGB")
        W, H = img.size
        textos = ocr(png)
        (SAL / f"texto_p{pg}.txt").write_text("\n".join(t["texto"] for t in textos))
        pies = []
        for t in textos:
            m = PIE.match(t["texto"].strip())
            if m:
                pies.append({"fig": f"{m[1]}-{m[2]}", "letra": (m[3] or "").lower(),
                             "x": t["x"]*W, "y": t["y"]*H})
        gris = np.asarray(img.convert("L"))
        for pie in pies:
            caja = caja_desde_pie(gris, pie, pies, W, H)
            if not caja:
                print("  sin imagen encima:", pg, pie["fig"], pie["letra"]); continue
            x0, y0, x1, y1 = caja
            crop = img.crop(caja)
            tipo = clasificar(crop)
            nombre = f"{pie['fig']}{pie['letra']}_{tipo}.jpg"
            crop.save(SAL / "fig" / nombre, quality=88)
            figuras.append({"pagina": pg, "fig": pie["fig"], "letra": pie["letra"],
                            "tipo": tipo, "archivo": nombre, "caja": list(caja)})
    (SAL / "figuras.json").write_text(json.dumps(figuras, ensure_ascii=False, indent=1))
    # hoja de contacto
    th = []
    for f in figuras:
        im = Image.open(SAL / "fig" / f["archivo"]); im.thumbnail((220, 220))
        c = Image.new("RGB", (230, 250), "white"); c.paste(im, (5, 5))
        ImageDraw.Draw(c).text((5, 230), f"{f['fig']} {f['tipo']}", fill="red")
        th.append(c)
    cols = 6; rows = (len(th)+cols-1)//cols
    hoja = Image.new("RGB", (cols*230, rows*250), "white")
    for i, c in enumerate(th):
        hoja.paste(c, ((i % cols)*230, (i//cols)*250))
    hoja.save(SAL / "contacto.jpg", quality=80)
    print(len(figuras), "figuras")


if __name__ == "__main__":
    main()
