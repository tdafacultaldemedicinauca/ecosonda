// Motor de imagen del ecógrafo simulado.
// A partir de una eco fija (escaneo del Hofer) simula ganancia, TGC, profundidad, foco, zoom
// y el granulado «en vivo» de un equipo real. Lo usan la tablet y el móvil con los mismos ajustes.

/** Centímetros que abarca la altura completa de las ecos del Hofer (fig. 19-2b: 37,5 px/cm sobre 376 px). */
export const PROF_NATIVA = 10;
export const LIM = { gan: [0, 100], prof: [4, 16], foco: [1, 16], zoom: [1, 3], cgan: [0, 100], escala: [10, 100] };
export const DEF = () => ({ gan: 60, tgc: [0, 0, 0, 0, 0, 0, 0, 0], prof: 10, foco: 6, zoom: 1, cong: false,
  color: false, cgan: 55, escala: 60, caja: [0.15, 0.3, 0.7, 0.55] });   // caja de color: [x, y, ancho, alto] en fracciones de la pantalla
export const W = 700, H = 560;
const EXT = 0.7;            // alto extra (fracción) de moteado sintético bajo la imagen real
const FPS = 20;

const lim = (v, a, b) => Math.min(b, Math.max(a, v));

/** Normaliza unos ajustes que llegan de fuera (localStorage o la tablet). */
export function sanear(p) {
  const d = DEF();
  p = { ...d, ...(p || {}) };
  for (const k of ["gan", "prof", "foco", "zoom", "cgan", "escala"]) p[k] = lim(+p[k] || d[k], ...LIM[k]);
  p.color = !!p.color;
  const c = Array.isArray(p.caja) ? p.caja.map(Number) : d.caja;
  const cw = lim(c[2] || 0.6, 0.15, 1), ch = lim(c[3] || 0.5, 0.15, 1);
  p.caja = [lim(c[0] || 0, 0, 1 - cw), lim(c[1] || 0, 0, 1 - ch), cw, ch];
  p.foco = Math.min(p.foco, p.prof);
  p.tgc = Array.from({ length: 8 }, (_, i) => lim(+(p.tgc || [])[i] || 0, -1, 1));
  p.cong = !!p.cong;
  return p;
}

// tabla de ruido aproximadamente gaussiano, reutilizada con desplazamientos aleatorios
const RUIDO = (() => {
  const n = 1 << 18, r = new Float32Array(n);
  for (let i = 0; i < n; i++) r[i] = (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  return r;
})();
const MASK = RUIDO.length - 1;
const UNI = Float32Array.from({ length: RUIDO.length }, Math.random);   // ruido uniforme 0-1 para el color

function lienzo(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

function desenfocar(g, w, h, r) {
  // desenfoque de caja separable, dos pasadas
  const t = new Float32Array(g.length), o = new Float32Array(g.length);
  const pasada = (src, dst, horiz) => {
    const n = horiz ? w : h, m = horiz ? h : w;
    for (let j = 0; j < m; j++) {
      let acc = 0;
      const at = i => src[horiz ? j * w + lim(i, 0, w - 1) : lim(i, 0, h - 1) * w + j];
      for (let i = -r; i <= r; i++) acc += at(i);
      for (let i = 0; i < n; i++) {
        dst[horiz ? j * w + i : i * w + j] = acc / (2 * r + 1);
        acc += at(i + r + 1) - at(i - r);
      }
    }
  };
  pasada(g, t, true); pasada(t, o, false);
  pasada(o, t, true); pasada(t, o, false);
  return o;
}

/** Prepara la fuente: niveles automáticos, extensión con moteado y versión desenfocada. */
function preparar(img) {
  const w = img.naturalWidth, h = img.naturalHeight, he = Math.round(h * (1 + EXT));
  const c = lienzo(w, h), cx = c.getContext("2d", { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * he);
  const hist = new Uint32Array(256);
  for (let i = 0; i < w * h; i++) { const v = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) | 0; g[i] = v; hist[v]++; }
  const pct = q => { let a = 0; for (let v = 0; v < 256; v++) { a += hist[v]; if (a >= q * w * h) return v; } return 255; };
  const neg = pct(0.03), bla = Math.max(neg + 20, pct(0.995));
  for (let i = 0; i < w * h; i++) g[i] = lim((g[i] - neg) / (bla - neg), 0, 1) ** 1.25;
  // brillo medio de la franja inferior por columna, para continuar el tejido hacia abajo
  const banda = Math.max(4, Math.round(h * 0.08)), med = new Float32Array(w);
  for (let x = 0; x < w; x++) { let s = 0; for (let y = h - banda; y < h; y++) s += g[y * w + x]; med[x] = s / banda; }
  const medS = desenfocar(med, w, 1, Math.round(w / 25));
  let k = 12345;
  for (let y = h; y < he; y++) {
    const cm = (y - h) / h * PROF_NATIVA, at = 0.55 * Math.exp(-0.45 * cm), mezcla = Math.min(1, cm / 0.6);
    for (let x = 0; x < w; x++) {
      k = (k * 1103515245 + 12345) & 0x7fffffff;
      const sp = (k / 0x7fffffff) ** 2 * 2;   // moteado tipo Rayleigh
      const ult = g[(h - 1 - ((y - h) % banda)) * w + x];      // continúa la textura real los primeros mm
      g[y * w + x] = ult * (1 - mezcla) * Math.exp(-0.45 * cm) + medS[x] * at * sp * mezcla;
    }
  }
  const b = desenfocar(g, w, he, Math.max(2, Math.round(w / 170)));
  const aLienzo = arr => {
    const cc = lienzo(w, he), x2 = cc.getContext("2d"), id = x2.createImageData(w, he);
    for (let i = 0; i < w * he; i++) { const v = arr[i] * 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
    x2.putImageData(id, 0, 0);
    return cc;
  };
  return { w, h, he, nitida: aLienzo(g), borrosa: aLienzo(b) };
}

/** Dibujo del libro → trazos de color: el blanco se vuelve transparente, las líneas y los números en cian. */
function aTrazos(img) {
  const w = img.naturalWidth, h = img.naturalHeight, c = lienzo(w, h), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const id = x.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const L = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
    const a = L > 0.9 ? 0 : L > 0.55 ? (0.9 - L) * 0.9 : 0.35 + (0.55 - L) * 1.2;   // rellenos grises suaves, líneas fuertes
    d[i] = 70; d[i + 1] = 225; d[i + 2] = 255; d[i + 3] = Math.min(1, a) * 255;
  }
  x.putImageData(id, 0, 0);
  return c;
}

/**
 * Mapa de vasos a partir del dibujo: zonas negras (rellenos de vasos) asignadas al eje de vaso más cercano.
 * Devuelve { w, h, id: Int16Array (−1 = nada), fx, fy: dirección del flujo (unidad), vasos } o null.
 */
function mapaVasos(img, vasos) {
  if (!img || !vasos || !vasos.length) return null;
  const w = img.naturalWidth, h = img.naturalHeight, c = lienzo(w, h), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, w, h).data, n = w * h;
  // luminancia suavizada: algunos vasos del libro están impresos en trama de puntos, no en negro liso
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
  const ls = desenfocar(lum, w, h, 2);
  let m = new Uint8Array(n);
  for (let i = 0; i < n; i++) m[i] = ls[i] < 105 ? 1 : 0;
  // apertura (quita líneas finas y números): erosión y dilatación con radio r
  const r = 1;   // radio 1: quita trazos de 1-2 px y deja los vasos finos y los círculos
  const morf = (src, erosion) => {
    const t = new Uint8Array(n), o = new Uint8Array(n);
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      let v = erosion ? 1 : 0;
      for (let k = -r; k <= r && (erosion ? v : !v); k++) { const q = src[yy * w + lim(xx + k, 0, w - 1)]; v = erosion ? v & q : v | q; }
      t[yy * w + xx] = v;
    }
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      let v = erosion ? 1 : 0;
      for (let k = -r; k <= r && (erosion ? v : !v); k++) { const q = t[lim(yy + k, 0, h - 1) * w + xx]; v = erosion ? v & q : v | q; }
      o[yy * w + xx] = v;
    }
    return o;
  };
  m = morf(morf(m, true), false);
  // rellenar huecos encerrados y pequeños (números y brillos dibujados dentro de los vasos)
  {
    const hueco = new Int32Array(n).fill(-1), pil = new Int32Array(n), maxA = n * 0.004;
    for (let i0 = 0; i0 < n; i0++) {
      if (m[i0] || hueco[i0] >= 0) continue;
      let sp = 0, borde = false; const zona = []; pil[sp++] = i0; hueco[i0] = 1;
      while (sp) {
        const j = pil[--sp], jx = j % w, jy = (j / w) | 0; zona.push(j);
        if (jx === 0 || jy === 0 || jx === w - 1 || jy === h - 1) borde = true;
        for (const k of [j - 1, j + 1, j - w, j + w]) {
          if (k < 0 || k >= n || (k === j - 1 && jx === 0) || (k === j + 1 && jx === w - 1)) continue;
          if (!m[k] && hueco[k] < 0) { hueco[k] = 1; pil[sp++] = k; }
        }
      }
      if (!borde && zona.length < maxA) for (const j of zona) m[j] = 1;
    }
  }
  // componentes conexas
  const comp = new Int32Array(n).fill(-1), pila = new Int32Array(n);
  let nc = 0;
  for (let i = 0; i < n; i++) {
    if (!m[i] || comp[i] >= 0) continue;
    let sp = 0; pila[sp++] = i; comp[i] = nc;
    while (sp) {
      const j = pila[--sp], jx = j % w;
      for (const k of [j - 1, j + 1, j - w, j + w]) {
        if (k < 0 || k >= n || (k === j - 1 && jx === 0) || (k === j + 1 && jx === w - 1)) continue;
        if (m[k] && comp[k] < 0) { comp[k] = nc; pila[sp++] = k; }
      }
    }
    nc++;
  }
  // qué componentes toca cada vaso (busca el píxel negro más cercano a cada punto del eje)
  const busca = (px, py) => {
    const X = Math.round(px * w), Y = Math.round(py * h), R = Math.round(w / 40);
    let mejor = -1, md = 1e9;
    for (let yy = Math.max(0, Y - R); yy <= Math.min(h - 1, Y + R); yy++)
      for (let xx = Math.max(0, X - R); xx <= Math.min(w - 1, X + R); xx++) {
        const k = yy * w + xx;
        if (comp[k] >= 0) { const dd = (xx - X) ** 2 + (yy - Y) ** 2; if (dd < md) { md = dd; mejor = comp[k]; } }
      }
    return mejor;
  };
  const porComp = new Map();
  vasos.forEach((v, vi) => {
    const pts = v.linea || [v.punto];
    const muestras = [];
    for (let k = 0; k < pts.length; k++) {
      muestras.push(pts[k]);
      if (k < pts.length - 1) for (let t = 0.25; t < 1; t += 0.25) muestras.push([pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t]);
    }
    for (const [px, py] of muestras) {
      const cc = busca(px, py);
      if (cc < 0) continue;
      if (!porComp.has(cc)) porComp.set(cc, new Set());
      porComp.get(cc).add(vi);
    }
  });
  const id = new Int16Array(n).fill(-1), fx = new Float32Array(n), fy = new Float32Array(n);
  const segs = vasos.map(v => {
    const pts = (v.linea || [v.punto]).map(([a, b]) => [a * w, b * h]);
    if (pts.length === 1) return [[pts[0], pts[0]]];
    return pts.slice(1).map((q, k) => [pts[k], q]);
  });
  for (let i = 0; i < n; i++) {
    const cc = comp[i];
    if (cc < 0 || !porComp.has(cc)) continue;
    const px = i % w, py = (i / w) | 0;
    let mejor = -1, md = 1e18, tx = 0, ty = 0;
    for (const vi of porComp.get(cc)) {
      for (const [[ax, ay], [bx, by]] of segs[vi]) {
        const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy;
        const t = L2 ? lim(((px - ax) * vx + (py - ay) * vy) / L2, 0, 1) : 0;
        const dd = (px - ax - t * vx) ** 2 + (py - ay - t * vy) ** 2;
        if (dd < md) { md = dd; mejor = vi; const L = Math.sqrt(L2) || 1; tx = vx / L; ty = vy / L; }
      }
    }
    id[i] = mejor; fx[i] = tx; fy[i] = ty;
  }
  // «centro» del vaso (1 en el eje, ~0.3 junto a la pared): perfil de velocidades laminar
  const mm = new Float32Array(n); for (let i = 0; i < n; i++) mm[i] = id[i] >= 0 ? 1 : 0;
  const centro = desenfocar(mm, w, h, Math.max(2, Math.round(w / 120)));
  // suavizar la dirección del flujo en los codos del eje (si no, el color cambia en líneas rectas)
  const rr = Math.max(4, Math.round(w / 30)), sx = desenfocar(fx, w, h, rr), sy = desenfocar(fy, w, h, rr);
  for (let i = 0; i < n; i++) if (id[i] >= 0 && !vasos[id[i]].punto) { const L = Math.hypot(sx[i], sy[i]); if (L > 1e-3) { fx[i] = sx[i] / L; fy[i] = sy[i] / L; } }
  const art = Uint8Array.from(vasos, v => v.tipo === "a" ? 1 : 0);
  const perp = Float32Array.from(vasos, v => v.punto ? 0.55 * (v.perp || 1) : 0);
  return { w, h, id, fx, fy, centro, art, perp, vasos };
}

// paleta Doppler: v en [−1, 1] (positivo = hacia la sonda = rojo). Con aliasing el signo se invierte.
function paletaColor(v) {
  const a = Math.min(1, Math.abs(v));
  return v >= 0
    ? [70 + 185 * Math.min(1, a * 1.8), Math.max(0, (a - 0.55) * 2.2) * 235, Math.max(0, (a - 0.85) * 3) * 120]
    : [Math.max(0, (a - 0.85) * 3) * 80, Math.max(0, (a - 0.55) * 2.2) * 225, 90 + 165 * Math.min(1, a * 1.8)];
}

/**
 * Crea el motor sobre un canvas de eco (y opcionalmente otro para el dibujo, con la misma geometría).
 * Devuelve { ponerImagenes(eco, dibujo), ajustes(p), mapa(), cmEn(y), yDe(cm), destruir() }.
 */
export function crearMotor(cvEco, cvDib) {
  cvEco.width = W; cvEco.height = H;
  const ctx = cvEco.getContext("2d", { willReadFrequently: true });
  const tmp = lienzo(W, H), tctx = tmp.getContext("2d", { willReadFrequently: true });
  let dctx = null;
  if (cvDib) { cvDib.width = W; cvDib.height = H; dctx = cvDib.getContext("2d"); }
  let vasos = null, mapaU = null, mapaV = null, haz = null;   // haz: dirección del haz por píxel (x, y intercalados)
  let fuente = null, dibujo = null, trazos = null, caja = [0, 0, 1, 1], modoDib = "original", p = DEF(), clave = "", nit = null, bor = null, den = null;
  const salida = ctx.createImageData(W, H);
  // cimbreo lento: dos patrones de ruido que se funden uno en otro cada PERIODO_CIMBREO ms
  const PERIODO_CIMBREO = 260;
  let cimA = 1, cimB = 2, cimT0 = 0;
  let tCong = 0, raf = 0, ultimo = 0, sucio = true, fps = 0, cuadros = 0, tFps = performance.now();
  const avisos = new Set();

  const medidas = () => fuente || (dibujo ? { w: dibujo.naturalWidth, h: dibujo.naturalHeight } : { w: W, h: H });
  function geom() {
    const ppc = H / p.prof * p.zoom;                  // px de pantalla por cm
    const dim = medidas();
    const s = ppc / (dim.h / PROF_NATIVA);
    const fw = dim.w * s;
    // sin zoom: imagen arriba y centrada; el zoom amplía alrededor del centro de la pantalla
    const x0 = W / 2 - fw / 2;
    const y0 = H / 2 - (H / 2) * p.zoom;
    return { ppc, s, x0, y0 };
  }
  const cmEn = y => { const g = geom(); return (y - g.y0) / g.ppc; };
  const yDe = cm => { const g = geom(); return g.y0 + cm * g.ppc; };

  function transformar() {
    const g = geom(), dim = medidas(), k = [g.s, g.x0, g.y0, dim.w].join();
    if (k === clave) return;
    clave = k;
    pintarDibujo(g, dim);
    if (!fuente) return;
    const capa = src => {
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.clearRect(0, 0, W, H);
      tctx.setTransform(g.s, 0, 0, g.s, g.x0, g.y0);
      tctx.imageSmoothingQuality = "high";
      tctx.drawImage(src, 0, 0);
      return tctx.getImageData(0, 0, W, H).data;
    };
    nit = capa(fuente.nitida).slice();
    bor = capa(fuente.borrosa);
    den = nit;   // el canal alfa dice si el píxel tiene imagen
    if (vasos) {   // pantalla → píxel del dibujo, por columnas y filas
      const [cx, cy, cw, ch] = caja;
      mapaU = new Int32Array(W); mapaV = new Int32Array(H);
      for (let x = 0; x < W; x++) { const u = ((x - g.x0) / g.s - cx * fuente.w) / (cw * fuente.w); mapaU[x] = u >= 0 && u < 1 ? (u * vasos.w) | 0 : -1; }
      for (let y = 0; y < H; y++) { const v = ((y - g.y0) / g.s - cy * fuente.h) / (ch * fuente.h); mapaV[y] = v >= 0 && v < 1 ? (v * vasos.h) | 0 : -1; }
      haz = new Float32Array(W * H * 2);
      const apX = W / 2, apY = g.y0 - 4 * g.ppc;   // vértice del haz convex, ~4 cm por encima de la piel
      for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k += 2) {
        const ex = x - apX, ey = y - apY, L = Math.sqrt(ex * ex + ey * ey) || 1; haz[k] = ex / L; haz[k + 1] = ey / L;
      }
    }
  }
  function pintarDibujo(g, dim) {
    if (!dctx) return;
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.fillStyle = "#000"; dctx.fillRect(0, 0, W, H);
    if (!dibujo) return;
    const tr = modoDib === "trazos" && trazos;
    if (tr) dctx.clearRect(0, 0, W, H);          // en «Superponer» solo los trazos, fondo transparente
    dctx.setTransform(g.s, 0, 0, g.s, g.x0, g.y0);
    const [cx, cy, cw, ch] = fuente ? caja : [0, 0, 1, 1];
    dctx.drawImage(tr ? trazos : dibujo, cx * dim.w, cy * dim.h, cw * dim.w, ch * dim.h);
  }

  function pintar(vivo) {
    transformar();
    if (!fuente) return;
    const o = salida.data, desp = vivo ? (Math.random() * MASK) | 0 : 7;
    const ganDb = (p.gan - 60) * 0.75;
    // Doppler color: velocidad arterial pulsátil (≈70 lpm) y venosa casi continua; la escala decide el aliasing
    const col = p.color && vasos && mapaU && haz;
    let velA = 0, velV = 0, umbral = 0, sangrado = 0, bx0 = 0, bx1 = 0, by0 = 0, by1 = 0;
    let vW = 0, vId = null, vFx = null, vFy = null, vCtr = null, vArt = null, vPerp = null;
    let cimF = 0;
    if (col && vivo) {
      const ahora = performance.now();
      if (ahora - cimT0 > PERIODO_CIMBREO) { cimA = cimB; cimB = (Math.random() * MASK) | 0; cimT0 = ahora; }
      cimF = (ahora - cimT0) / PERIODO_CIMBREO; cimF = cimF * cimF * (3 - 2 * cimF);
    }
    if (col) {
      const t = (vivo ? performance.now() : tCong) / 1000, fase = (t % 0.86) / 0.86;
      const sist = fase < 0.2 ? Math.sin(fase / 0.2 * Math.PI / 2) : Math.exp(-(fase - 0.2) * 4);   // subida y caída suaves
      // velocidades reales en cm/s divididas por la escala (límite de Nyquist): por encima de ±1 hay aliasing
      velA = (32 + 38 * sist) / p.escala;            // arterias: ~70 cm/s en sístole, ~32 en diástole (latido discreto)
      velV = (20 + 4 * Math.sin(t * 1.4)) / p.escala; // venas: flujo casi continuo, ~20 cm/s, con la respiración
      umbral = lim((70 - p.cgan) / 70, 0, 1);         // poca ganancia de color: relleno incompleto
      sangrado = Math.max(0, (p.cgan - 72) / 28) * 0.08; // mucha: color que se sale a los tejidos
      bx0 = p.caja[0] * W; bx1 = bx0 + p.caja[2] * W; by0 = p.caja[1] * H; by1 = by0 + p.caja[3] * H;
      vW = vasos.w; vId = vasos.id; vFx = vasos.fx; vFy = vasos.fy; vCtr = vasos.centro; vArt = vasos.art; vPerp = vasos.perp;
    }
    for (let y = 0; y < H; y++) {
      const cm = cmEn(y);
      // TGC: 8 franjas repartidas sobre la profundidad visible, interpoladas
      const f8 = lim(y / H * 8 - 0.5, 0, 7), i0 = Math.floor(f8), i1 = Math.min(7, i0 + 1), fr = f8 - i0;
      const tgcDb = (p.tgc[i0] * (1 - fr) + p.tgc[i1] * fr) * 14;
      const fac = 10 ** ((ganDb + tgcDb) / 30);
      const bl = Math.min(1, Math.abs(cm - p.foco) / 5) * 0.85;   // desenfoque lejos del foco
      let i = y * W * 4;
      for (let x = 0; x < W; x++, i += 4) {
        if (den[i + 3] === 0) { o[i] = o[i + 1] = o[i + 2] = 0; o[i + 3] = 255; continue; }   // fuera del haz: negro
        let v = (nit[i] * (1 - bl) + bor[i] * bl) / 255;
        const n = RUIDO[(desp + (i >> 2)) & MASK];
        v = v * (1 + 0.13 * n) + 0.018 * Math.abs(n);   // moteado + suelo de ruido electrónico
        let q = v * fac;
        q = q > 1 ? 1 : q < 0 ? 0 : q ** 0.9;
        o[i] = o[i + 1] = o[i + 2] = q * 255; o[i + 3] = 255;
        if (col && x >= bx0 && x < bx1 && y >= by0 && y < by1) {
          const u = mapaU[x], vv = mapaV[y];
          const j = u >= 0 && vv >= 0 ? vv * vW + u : -1, vi = j >= 0 ? vId[j] : -1;
          // ruido en grumos de ~4 px (el color de un ecógrafo sale a manchas, no a puntos)
          const rr = (RUIDO[(desp * 3 + (y >> 2) * 211 + (x >> 2)) & MASK] + 2) * 0.25;
          // «cimbreo»: un segundo ruido en grumos de 3 px, distinto en cada cuadro, que hace temblar la velocidad y el borde
          const kc = ((y / 3) | 0) * 389 + ((x / 3) | 0) * 13;
          const r2 = UNI[(cimA + kc) & MASK] * (1 - cimF) + UNI[(cimB + kc) & MASK] * cimF;
          let vel2 = 0, pinta = false;
          if (vi >= 0) {
            const cosb = vPerp[vi] ? vPerp[vi] : -(vFx[j] * haz[(y * W + x) * 2] + vFy[j] * haz[(y * W + x) * 2 + 1]);   // + = hacia la sonda
            const ctr = vCtr[j];
            // junto a la pared el color parpadea (flujo lento, por debajo del filtro de pared en algunos cuadros)
            if ((cosb > 0.08 || cosb < -0.08) && rr > umbral * 0.85 && r2 > (1 - ctr) * 0.6 + umbral * 0.3 - 0.05) {
              vel2 = cosb * (vArt[vi] ? velA : velV) * (0.35 + 0.9 * ctr) * (0.4 + 1.2 * r2);
              if (vel2 > 1) vel2 -= 2; else if (vel2 < -1) vel2 += 2;   // aliasing
              pinta = true;
            }
          } else if (sangrado && rr > 1 - sangrado) { vel2 = (rr - 0.5) * 1.2; pinta = true; }
          if (pinta) {   // paleta Doppler: + rojo→amarillo (hacia la sonda), − azul→celeste (se aleja)
            const aa = vel2 < 0 ? -vel2 : vel2, s1 = aa * 1.8 > 1 ? 1 : aa * 1.8, s2 = aa > 0.55 ? (aa - 0.55) * 2.2 : 0, s3 = aa > 0.85 ? (aa - 0.85) * 3 : 0;
            if (vel2 >= 0) { o[i] = 70 + 185 * s1; o[i + 1] = s2 * 235; o[i + 2] = s3 * 120; }
            else { o[i] = s3 * 80; o[i + 1] = s2 * 225; o[i + 2] = 90 + 165 * s1; }
          }
        }
      }
    }
    ctx.putImageData(salida, 0, 0);
    cuadros++;
    const ahora = performance.now();
    if (ahora - tFps > 1000) { fps = Math.round(cuadros * 1000 / (ahora - tFps)); cuadros = 0; tFps = ahora; avisos.forEach(f => f()); }
  }

  function bucle(t) {
    raf = requestAnimationFrame(bucle);
    if (!fuente) { if (sucio) { transformar(); sucio = false; } return; }
    if (p.cong) { if (sucio) { pintar(false); sucio = false; } return; }
    if (t - ultimo < 1000 / FPS) return;
    ultimo = t; sucio = false;
    pintar(true);
  }
  raf = requestAnimationFrame(bucle);

  const cargar = src => new Promise((ok, mal) => {
    if (!src) return ok(null);
    const im = new Image();
    im.onload = () => ok(im); im.onerror = mal; im.src = src;
  });

  let turno = 0;
  return {
    /** "original" (dibujo del libro) o "trazos" (líneas de color con fondo transparente, para superponer) */
    modoDibujo(m) { if (m !== modoDib) { modoDib = m; clave = ""; sucio = true; if (!fuente) transformar(); } },
    /** ¿Tiene esta figura vasos para el Doppler? */
    get hayVasos() { return !!vasos; },
    async ponerImagenes(srcEco, srcDib, cajaDib, listaVasos) {
      const mio = ++turno;
      const [e, d] = await Promise.all([cargar(srcEco), cargar(srcDib)]);
      if (mio !== turno) return;
      fuente = e ? preparar(e) : null;
      dibujo = d; trazos = d ? aTrazos(d) : null; caja = cajaDib || [0, 0, 1, 1];
      vasos = d && e ? mapaVasos(d, listaVasos) : null; mapaU = mapaV = null;
      clave = ""; sucio = true;
      if (!fuente) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); }
      pintar(false);
    },
    ajustes(np) { const antes = p.cong; p = sanear(np); if (p.cong && !antes) tCong = performance.now(); sucio = true; },
    get p() { return p; },
    get fps() { return p.cong ? 0 : fps; },
    alSegundo(f) { avisos.add(f); },
    geom, cmEn, yDe,
    /** Punto del dibujo (fracciones 0-1) → coordenadas del lienzo 700×560. */
    deDibujo(u, v) {
      const g = geom(), dim = medidas(), [cx, cy, cw, ch] = fuente ? caja : [0, 0, 1, 1];
      return [g.x0 + g.s * (cx + u * cw) * dim.w, g.y0 + g.s * (cy + v * ch) * dim.h];
    },
    /** px de pantalla por cm (para medir) */
    ppc: () => geom().ppc,
    destruir() { cancelAnimationFrame(raf); },
  };
}
