"""Construye el paquete de contenido (zip) a partir de las lecciones y los recortes.

Uso: python3 empaquetar.py <pdf> lecciones/dia1.json [más lecciones...]
Salida: ../paquetes/hofer.zip  (luego: node cifrar.mjs para obtener ../contenido/hofer.ecs)
"""
import io, json, re, subprocess, sys, zipfile
from pathlib import Path

import fitz
from PIL import Image

AQUI = Path(__file__).parent
SAL = AQUI / "salida"
DPI_ORIG, DPI = 200, 300


def leyenda():
    """Tabla de la p. 126 → {numero: texto}."""
    png = SAL / "paginas" / "p126.png"
    datos = json.loads(subprocess.run([str(SAL / "ocr"), str(png)], capture_output=True, text=True, check=True).stdout)
    datos.sort(key=lambda t: (round(t["x"] * 3), t["y"]))
    ley, ult = {}, None
    for t in datos:
        m = re.match(r"^(\d{1,3})\.\s*(.+)$", t["texto"].strip())
        if m:
            ult = int(m[1]); ley[ult] = m[2].strip()
        elif ult and t["y"] > 0.06:
            ley[ult] += " " + t["texto"].strip()
    ley[51] = ley.get(51, "").replace("Artetactos", "Artefactos")
    return {str(k): v for k, v in sorted(ley.items())}


def codigos_dibujo(png):
    datos = json.loads(subprocess.run([str(SAL / "ocr"), str(png)], capture_output=True, text=True, check=True).stdout)
    nums = set()
    for t in datos:
        for tok in re.findall(r"\b(\d{1,3})[ab]?\b", t["texto"]):
            n = int(tok)
            if 1 <= n <= 169:
                nums.add(n)
    return sorted(nums)


def main():
    pdf = fitz.open(sys.argv[1])
    figs = {f["archivo"]: f for f in json.loads((SAL / "figuras.json").read_text())}
    paginas = {}
    ley = leyenda()
    lecciones = []
    buf = io.BytesIO()
    z = zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED)
    tmp = SAL / "tmp_dibujo.png"
    for ruta in sys.argv[2:]:
        lec = json.loads(Path(ruta).read_text())
        for paso in lec["pasos"]:
            nuevas = {}
            recortes = {}
            for rol, archivo in paso["imgs"].items():
                f = figs[archivo]
                pg = f["pagina"]
                if pg not in paginas:
                    pix = pdf[pg - 1].get_pixmap(dpi=DPI)
                    paginas[pg] = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                k = DPI / DPI_ORIG
                caja = tuple(int(v * k) for v in f["caja"])
                im = paginas[pg].crop(caja)
                recortes[rol] = im
                nombre = f"img/{paso['fig']}_{rol}.jpg"
                b = io.BytesIO(); im.save(b, "JPEG", quality=85); z.writestr(nombre, b.getvalue())
                nuevas[rol] = nombre
                if rol == "dibujo":
                    im.save(tmp)
                    leidos = codigos_dibujo(tmp)
                    if leidos:
                        paso["codigos"] = sorted(set(leidos) | set(paso.get("codigos", [])))
            if paso.get("picto_caja") and "eco" in recortes:
                pic = recortes["eco"].crop(tuple(paso.pop("picto_caja")))
                pic = pic.resize((pic.width * 3, pic.height * 3), Image.LANCZOS)
                nombre = f"img/{paso['fig']}_picto.jpg"
                b = io.BytesIO(); pic.save(b, "JPEG", quality=88); z.writestr(nombre, b.getvalue())
                nuevas["picto"] = nombre
            paso["imgs"] = nuevas
        lecciones.append(lec)
    contenido = {"titulo": "Hofer · Curso Básico de Ecografía", "version": 1,
                 "lecciones": lecciones, "leyenda": ley}
    z.writestr("lecciones.json", json.dumps(contenido, ensure_ascii=False, indent=1))
    z.close()
    destino = AQUI.parent / "paquetes" / "hofer.zip"
    destino.parent.mkdir(exist_ok=True)
    destino.write_bytes(buf.getvalue())
    print(destino, len(buf.getvalue()) // 1024, "KB;", sum(len(l["pasos"]) for l in lecciones), "pasos;", len(ley), "códigos")
    for l in lecciones:
        for p in l["pasos"]:
            print(" ", p["fig"], list(p["imgs"]), p["codigos"])


if __name__ == "__main__":
    main()
