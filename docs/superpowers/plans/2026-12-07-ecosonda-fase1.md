# EcoSonda fase 1 (Día 1 + app completa) — plan de implementación

> Ejecución: nativa (Claude en la sesión). Pasos con casillas.

**Goal:** app web tablet (ecógrafo) + móvil (sonda) emparejados por QR, con el paquete del Día 1 del Hofer.
**Architecture:** web estática sin build (HTML + módulos ES) en GitHub Pages; PeerJS para el enlace; paquete de contenido (zip) cargado en la tablet, guardado en IndexedDB y reenviado al móvil por imagen. Herramienta Python + Swift (Vision) en el Mac para recortar figuras y leer pies.
**Tech Stack:** HTML/CSS/JS (ES modules), PeerJS 1.5 (CDN), JSZip 3 (CDN), qrcode-generator (CDN), PyMuPDF, Pillow, numpy, Swift Vision.
**Spec:** `docs/superpowers/specs/2026-12-07-ecosonda-design.md`

## Global Constraints
- Nunca imágenes del libro en el repo: `paquetes/` y `herramientas/salida/` en `.gitignore`.
- Móvil: imagen volteada verticalmente (profundo arriba), lado del marcador conservado; ajuste para invertir.
- Español en toda la interfaz.
- Día 1 = páginas 24-29 del PDF (índice del PDF).

## Review Focus
1. Móvil que se bloquea o pierde la conexión → reconecta solo y vuelve a pedir la imagen actual.
2. iPhone sin HTTPS o sin gesto → Wake Lock tras el primer toque; no rompe si no hay soporte.
3. Recortes que fusionan dos figuras o parten una → página de revisión y `lecciones.json` editable.
4. Figura sin «a» (solo b/c) → el paso se muestra sin foto de colocación.
5. Recarga de la tablet → el paquete sigue en IndexedDB y el código de sala se conserva.

---

### Task 1: Extracción de figuras del Día 1
**Files:** `herramientas/extraer.py`, `herramientas/ocr.swift`, `herramientas/salida/` (ignorada)
- [ ] `ocr.swift <png>` → JSON `[{texto, x, y, w, h}]` (Vision, es-ES, coordenadas normalizadas arriba-izquierda).
- [ ] `extraer.py --paginas 24-29` → renderiza a 200 dpi, detecta bloques de figura (máscara no-blanca, cierre morfológico, componentes > 4 % de la página), recorta, asocia cada recorte al pie «Fig. N-M x» más cercano por debajo, guarda `salida/fig_N-M_x.jpg` y `salida/figuras.json`.
- [ ] Verificar: hoja de contacto de recortes y revisión visual; corregir umbrales.

### Task 2: Paquete Día 1
**Files:** `herramientas/empaquetar.py`, `paquetes/hofer-dia1.zip` (ignorado)
- [ ] `lecciones.json`: `{titulo, lecciones:[{id, titulo, pasos:[{fig, titulo, indicacion, plano, imgs:{a,b,c}}]}], leyenda:{num: estructura}}`. Indicaciones redactadas a partir del texto del libro (leído en las páginas).
- [ ] Zip con `lecciones.json` + `img/*.jpg`.

### Task 3: App — núcleo y tablet
**Files:** `index.html`, `ecografo.html`, `sonda.html`, `js/enlace.js`, `js/paquete.js`, `js/ecografo.js`, `css/app.css`
- [ ] `paquete.js`: `cargarZip(file) → Paquete`, `guardar/abrir` en IndexedDB, `imagen(nombre) → Blob`.
- [ ] `enlace.js`: `crearSala() → {id, enviar(msg), alRecibir(fn), alConectar(fn)}`; `unirse(id)`. Mensajes: `{t:'img', vista, datos(dataURL)}`, `{t:'colocada'}`, `{t:'hola'}`.
- [ ] Tablet: selector de lección/paso, foto «a» + indicación, «Sonda colocada», vistas Eco/Dibujo/Lado a lado/Superponer (deslizador), QR de emparejado, estado de conexión.

### Task 4: App — sonda (móvil)
**Files:** `sonda.html`, `js/sonda.js`
- [ ] Une por `?sala=`; pantalla negra a pantalla completa; imagen volteada (`scaleY(-1)`), ajuste invertir guardado en localStorage; toque largo → `colocada`; Wake Lock; reconexión cada 3 s.

### Task 5: Prueba y publicación
- [ ] Prueba en Chrome: dos pestañas (tablet + sonda) con el paquete real; capturas.
- [ ] Repo `ecosonda` en GitHub (solo código) + Pages — **con OK de Santi**.
