"""Mide los pictogramas de sonda de las ecos del Hofer (torso + ombligo «×» + «Y» inguinal + barra de la sonda).

Uso: python3 pictogramas.py <fig> <iz|de> [umbral]
Imprime los trazos blancos (componentes conexas) con caja, centro y eje principal, y guarda
salida/picto_<fig>.png ampliado con los números de componente para identificarlos.
"""
import io, json, sys, zipfile
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

AQUI = Path(__file__).parent


def eco(fig):
    z = zipfile.ZipFile(AQUI.parent / "paquetes" / "hofer.zip")
    return Image.open(io.BytesIO(z.read(f"img/{fig}_eco.jpg"))).convert("L")


def esquina(im, lado):
    w, h = im.size
    return (0, 0, int(w * .34), int(h * .45)) if lado == "iz" else (int(w * .66), 0, w, int(h * .45))


def componentes(m):
    h, w = m.shape
    vis = np.zeros_like(m, bool)
    comps = []
    for y in range(h):
        for x in range(w):
            if m[y, x] and not vis[y, x]:
                q = deque([(y, x)]); vis[y, x] = True; pts = []
                while q:
                    cy, cx = q.popleft(); pts.append((cx, cy))
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not vis[ny, nx]:
                                vis[ny, nx] = True; q.append((ny, nx))
                if len(pts) >= 12:
                    comps.append(np.array(pts, float))
    return comps


def eje(p):
    c = p.mean(axis=0)
    u, s, vt = np.linalg.svd(p - c, full_matrices=False)
    d = vt[0]
    t = (p - c) @ d
    return c, c + d * t.min(), c + d * t.max(), s[1] / max(s[0], 1e-6)


def main():
    fig, lado = sys.argv[1], sys.argv[2]
    umbral = int(sys.argv[3]) if len(sys.argv) > 3 else 200
    im = eco(fig)
    box = esquina(im, lado)
    a = np.asarray(im.crop(box)).astype(int)
    m = a > umbral
    comps = componentes(m)
    vis = Image.fromarray(np.uint8(a)).convert("RGB").resize((a.shape[1] * 3, a.shape[0] * 3), Image.NEAREST)
    dr = ImageDraw.Draw(vis)
    res = []
    for i, p in enumerate(sorted(comps, key=len, reverse=True)[:14]):
        c, e1, e2, plano = eje(p)
        x0, y0 = p.min(axis=0); x1, y1 = p.max(axis=0)
        res.append({"n": i, "px": len(p), "caja": [int(x0), int(y0), int(x1), int(y1)],
                    "centro": [round(c[0], 1), round(c[1], 1)],
                    "extremos": [[round(e1[0], 1), round(e1[1], 1)], [round(e2[0], 1), round(e2[1], 1)]],
                    "alargado": round(1 - plano, 2)})
        dr.rectangle([x0 * 3, y0 * 3, x1 * 3 + 2, y1 * 3 + 2], outline=(255, 60, 60))
        dr.text((x0 * 3 + 2, y0 * 3 + 2), str(i), fill=(255, 255, 0))
    vis.save(AQUI / "salida" / f"picto_{fig}.png")
    print(json.dumps({"fig": fig, "caja_esquina": box, "trazos": res}, ensure_ascii=False))


if __name__ == "__main__":
    main()
