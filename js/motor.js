// Motor de imagen del ecógrafo simulado.
// A partir de una eco fija (escaneo del Hofer) simula ganancia, TGC, profundidad, foco, zoom
// y el granulado «en vivo» de un equipo real. Lo usan la tablet y el móvil con los mismos ajustes.

/** Centímetros que abarca la altura completa de las ecos del Hofer (fig. 19-2b: 37,5 px/cm sobre 376 px). */
export const PROF_NATIVA = 10;
export const LIM = { gan: [0, 100], prof: [4, 16], foco: [1, 16], zoom: [1, 3] };
export const DEF = () => ({ gan: 60, tgc: [0, 0, 0, 0, 0, 0, 0, 0], prof: 10, foco: 6, zoom: 1, cong: false });
export const W = 700, H = 560;
const EXT = 0.7;            // alto extra (fracción) de moteado sintético bajo la imagen real
const FPS = 20;

const lim = (v, a, b) => Math.min(b, Math.max(a, v));

/** Normaliza unos ajustes que llegan de fuera (localStorage o la tablet). */
export function sanear(p) {
  const d = DEF();
  p = { ...d, ...(p || {}) };
  for (const k of ["gan", "prof", "foco", "zoom"]) p[k] = lim(+p[k] || d[k], ...LIM[k]);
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
 * Crea el motor sobre un canvas de eco (y opcionalmente otro para el dibujo, con la misma geometría).
 * Devuelve { ponerImagenes(eco, dibujo), ajustes(p), mapa(), cmEn(y), yDe(cm), destruir() }.
 */
export function crearMotor(cvEco, cvDib) {
  cvEco.width = W; cvEco.height = H;
  const ctx = cvEco.getContext("2d", { willReadFrequently: true });
  const tmp = lienzo(W, H), tctx = tmp.getContext("2d", { willReadFrequently: true });
  let dctx = null;
  if (cvDib) { cvDib.width = W; cvDib.height = H; dctx = cvDib.getContext("2d"); }
  let fuente = null, dibujo = null, trazos = null, caja = [0, 0, 1, 1], modoDib = "original", p = DEF(), clave = "", nit = null, bor = null, den = null;
  const salida = ctx.createImageData(W, H);
  let raf = 0, ultimo = 0, sucio = true, fps = 0, cuadros = 0, tFps = performance.now();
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
    async ponerImagenes(srcEco, srcDib, cajaDib) {
      const mio = ++turno;
      const [e, d] = await Promise.all([cargar(srcEco), cargar(srcDib)]);
      if (mio !== turno) return;
      fuente = e ? preparar(e) : null;
      dibujo = d; trazos = d ? aTrazos(d) : null; caja = cajaDib || [0, 0, 1, 1];
      clave = ""; sucio = true;
      if (!fuente) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); }
      pintar(false);
    },
    ajustes(np) { p = sanear(np); sucio = true; },
    get p() { return p; },
    get fps() { return p.cong ? 0 : fps; },
    alSegundo(f) { avisos.add(f); },
    geom, cmEn, yDe,
    /** px de pantalla por cm (para medir) */
    ppc: () => geom().ppc,
    destruir() { cancelAnimationFrame(raf); },
  };
}
