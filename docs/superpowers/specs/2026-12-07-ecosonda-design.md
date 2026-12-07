# EcoSonda — diseño (07-12-2026)

## Para qué
Practicar ecografía sin ecógrafo. El **móvil hace de sonda** y la **tablet de ecógrafo**. La app va por lecciones: dice dónde colocar la sonda y, al confirmar, muestra el corte (ecografía real y dibujo esquemático, intercambiables y comparables).

## Decidido por Santi
- Modo **A**: imagen fija por paso (sin barrido por inclinación). La app queda preparada para el modo B (varias imágenes por paso) más adelante.
- Móvil: **solo la imagen**, sin interfaz, **en vertical**, con **lo profundo arriba y lo superficial abajo** (se apunta con el borde superior del móvil al cuerpo).
- Tablet: interfaz que imita un ecógrafo; por lecciones, indicando dónde colocar la sonda.
- Imágenes: ecografía + dibujo; se pueden **cambiar o comparar**.
- Recurso: **Hofer, *Curso Básico de Ecografía*, 4.ª ed.** (PDF de 128 páginas escaneadas, sin capa de texto).

## Material (lo que hay en el PDF)
- 7 «días» de curso = 7 lecciones (retroperitoneo craneal, abdomen superior transversal, hígado, riñón, días 5 y 6, calota del lactante), más ejercicios con soluciones, «Dibujos de planos estándares» (p. 116), valores normales y **tabla de códigos numéricos → estructuras** (p. 126).
- Cada corte suele venir como **Fig. N-M a / b / c**: a = foto de colocación de la sonda, b = ecografía, c = dibujo con números. Algunos cortes solo tienen b y c.

## Enfoques considerados (conexión móvil ↔ tablet)
1. **WebRTC directo con PeerJS** — elegido (decisión de Claude). Emparejado por QR, sin cuentas ni servidor propio. Riesgo: wifis que bloqueen la conexión directa; en ese caso se cambia la capa de transporte (punto 2) sin tocar el resto.
2. Firebase/Supabase Realtime — más robusto, pero ata la app a un proyecto y sus límites.
3. Servidor local en el Mac — descartado: solo funciona en casa.

## Diseño
**Una sola web (PWA)**. Al abrir, «Soy el ecógrafo» o «Soy la sonda».

### Tablet (ecógrafo)
```
┌───────────────────────────────────────────────┐
│ Día 3 · Hígado            Paso 4/12      ● ok │
├──────────────┬────────────────────────────────┤
│ FOTO «a»     │                                │
│ (colocación) │      IMAGEN (b o c)            │
│ texto: plano,│   fondo negro, marcador ◆,     │
│ marcador     │   regla de profundidad         │
├──────────────┴────────────────────────────────┤
│ [Eco] [Dibujo] [Lado a lado] [Superponer ⇆]   │
│ [Leyenda 1-47]   ◀  «Sonda colocada»  ▶       │
└───────────────────────────────────────────────┘
```
- Flujo del paso: se ve la foto «a» y la indicación → el alumno coloca el móvil y pulsa «Sonda colocada» (en la tablet o en el móvil) → aparece el corte en ambas pantallas.
- **Superponer**: el dibujo se funde sobre la eco con un deslizador (el escaneo del libro los da a la misma escala aproximada; se alinean a mano una vez si hace falta).
- **Leyenda**: los números del dibujo con su estructura (tabla de la p. 126).
- Sin móvil emparejado, la tablet funciona sola como atlas.

### Móvil (sonda)
- Pantalla completa, vertical, fondo negro, **solo la imagen** que muestre la tablet (eco o dibujo), **volteada verticalmente** (profundo arriba, superficial abajo; el lado del marcador se conserva). Ajuste para invertir si al probar no convence.
- Pantalla siempre encendida (Wake Lock). Toque largo = «Sonda colocada».

### Contenido y derechos
- El libro es material con derechos: **las imágenes no van al repositorio ni a una web pública** (misma regla que Wuolah).
- El código de la app sí puede estar en GitHub Pages. El contenido va en un **paquete** (`hofer.zip`: imágenes recortadas + `lecciones.json`) que se carga **una vez en la tablet** (se guarda en el navegador, IndexedDB). La tablet **envía al móvil** cada imagen por la conexión: el móvil no necesita el paquete.
- `lecciones.json`: lección → pasos → {figura, plano, marcador, indicación, imágenes a/b/c, códigos que aparecen}.

### Preparación del paquete (herramienta en el Mac)
1. Extraer las páginas del PDF (PyMuPDF).
2. Recortar automáticamente las figuras (bloques no blancos) y leer los pies «Fig. 20-2 a» con el OCR de macOS (Vision).
3. Agrupar a/b/c por figura y por día; generar `lecciones.json` con el texto del libro resumido como indicación.
4. Página de revisión para corregir recortes o agrupaciones dudosas.
5. Empaquetar.

## Fuera de alcance (por ahora)
- Barrido por inclinación/giro (modo B).
- Detección de posición sobre el cuerpo (el móvil no puede saberla).
- Cuentas, progreso entre dispositivos, preguntas tipo test.

## Fases
1. Paquete del **Día 1** + app completa (tablet, móvil, emparejado) → Santi lo prueba con su móvil y su tablet.
2. Resto de días, leyenda de códigos, ejercicios del libro.
3. Modo B si hace falta.

## Para quien lo construya
- iOS exige permiso por gesto para sensores y HTTPS: GitHub Pages cumple.
- Carpeta del proyecto: `~/ecosonda` (repo nuevo; público solo el código, nunca `paquetes/`).
