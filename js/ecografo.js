import { descargar, paqueteAlDia, borrar, codigoGuardado } from "./paquete.js";
import { crearSala, pantallaEncendida } from "./enlace.js";
import { torsoSVG } from "./torso.js";
import { crearMotor, sanear, DEF, LIM, W, H } from "./motor.js";
import { presentacion } from "./presentacion.js";

const $ = id => document.getElementById(id);
const estado = { lec: 0, paso: 0, colocada: false, vista: "eco", alfa: 0.5, leyenda: false };
let paq, sala, motor, cargadas = "";
let aj = sanear(JSON.parse(localStorage.getItem("ecosonda.ajustes") || "null"));
const medir = { activo: false, puntos: [] };
presentacion();

// ---------- arranque ----------
async function inicio() {
  try { paq = await paqueteAlDia(); } catch (e) { console.warn(e); }
  if (paq) return arrancar();
  $("acceso").hidden = false;
  $("codigo").focus();
}

$("form-codigo").addEventListener("submit", async ev => {
  ev.preventDefault();
  const msg = $("acceso-msg");
  msg.textContent = "Descargando y descifrando…";
  try {
    paq = await descargar($("codigo").value);
    $("acceso").hidden = true;
    arrancar();
  } catch (e) {
    msg.textContent = e.message === "codigo" ? "Código incorrecto." : e.message;
  }
});

function arrancar() {
  const guard = JSON.parse(localStorage.getItem("ecosonda.pos") || "{}");
  Object.assign(estado, { lec: guard.lec || 0, paso: guard.paso || 0 });
  if (!paq.lecciones[estado.lec]) estado.lec = 0;
  if (!paq.lecciones[estado.lec].pasos[estado.paso]) estado.paso = 0;
  $("leccion").innerHTML = paq.lecciones.map((l, i) => `<option value="${i}">${l.titulo}</option>`).join("");
  $("equipo").hidden = false;
  sala = crearSala();
  sala.alCambiar(n => {
    $("punto").classList.toggle("on", n > 0);
    $("enlace-txt").textContent = n ? (n === 1 ? "Sonda conectada" : n + " sondas conectadas") : "Sonda sin conectar";
    if ($("dlg-emparejar").open) pintarQR();
  });
  sala.alRecibir(async (msg, c) => {
    if (msg.t === "hola") {
      if (codigoGuardado()) sala.enviar({ t: "codigo", codigo: codigoGuardado() }, c);
      enviarEstado(c);
    }
    else if (msg.t === "colocada") colocar(true);
    else if (msg.t === "pide") sala.enviar({ t: "img", nombre: msg.nombre, buf: await paq.bytes(msg.nombre) }, c);
  });
  pantallaEncendida();
  motor = crearMotor($("cv-eco"), $("cv-dib"));
  motor.ajustes(aj);
  motor.alSegundo(pintarOSD);
  montarConsola();
  setInterval(() => $("reloj").textContent = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }), 1000);
  pintar();
}

// ---------- pintado ----------
const pasoActual = () => paq.lecciones[estado.lec].pasos[estado.paso];

async function pintar() {
  const lec = paq.lecciones[estado.lec], p = pasoActual();
  localStorage.setItem("ecosonda.pos", JSON.stringify({ lec: estado.lec, paso: estado.paso }));
  $("leccion").value = estado.lec;
  $("paso-num").textContent = `Paso ${estado.paso + 1}/${lec.pasos.length}`;
  $("paso-titulo").textContent = p.titulo;
  $("paso-plano").textContent = p.plano || "—";
  $("paso-marcador").textContent = p.marcador || "—";
  $("paso-indicacion").textContent = p.indicacion;
  $("osd-fig").textContent = "Fig. " + p.fig + " · Hofer";
  $("osd-plano").textContent = (p.plano || "").toUpperCase();
  $("guia-foto").innerHTML = p.imgs.foto
    ? `<img src="${await paq.url(p.imgs.foto)}" alt="Colocación de la sonda">`
    : torsoSVG(p.sonda, p.imgs.picto ? await paq.url(p.imgs.picto) : null);
  $("ant").disabled = estado.paso === 0 && estado.lec === 0;
  $("sig").disabled = estado.lec === paq.lecciones.length - 1 && estado.paso === lec.pasos.length - 1;

  const tieneCorte = p.imgs.eco || p.imgs.dibujo;
  $("colocada").hidden = !tieneCorte;
  $("colocada").textContent = estado.colocada ? "Ocultar corte" : "Sonda colocada";
  $("espera").hidden = estado.colocada || !tieneCorte;
  $("colocada-grande").hidden = !tieneCorte;
  $("imagenes").hidden = !(estado.colocada && tieneCorte);
  if (!tieneCorte) {   // paso solo de colocación
    $("espera").hidden = false;
    $("espera").querySelector(".espera-txt").innerHTML = `${p.titulo}<br><small>${p.ves || ""}</small>`;
  } else {
    $("espera").querySelector(".espera-txt").innerHTML = `Coloca la sonda como indica la guía<br><small>${p.marcador ? "Marcador: " + p.marcador + " · " : ""}también puedes mantener pulsado el móvil</small>`;
  }

  if (estado.colocada && tieneCorte) {
    const eco = p.imgs.eco ? await paq.url(p.imgs.eco) : "";
    const dib = p.imgs.dibujo ? await paq.url(p.imgs.dibujo) : "";
    const v = !eco ? "dibujo" : !dib ? "eco" : estado.vista;
    const clave = (p.imgs.eco || "") + "|" + (p.imgs.dibujo || "");
    if (clave !== cargadas) { cargadas = clave; medir.puntos = []; motor.ponerImagenes(eco, dib); }
    const lado = v === "lado";
    $("marco-2").hidden = !lado;
    (lado ? $("marco-2") : $("marco-1")).insertBefore($("cv-dib"), lado ? null : $("capa-svg"));
    $("cv-dib").style.opacity = lado || v === "dibujo" ? 1 : v === "superponer" ? estado.alfa : 0;
    $("par").classList.toggle("lado", lado);
    $("leyenda").innerHTML = (p.codigos || []).map(n => `<span><b>${n}</b> ${paq.leyenda[n] || "?"}</span>`).join("");
    $("leyenda").hidden = !estado.leyenda || !(p.codigos || []).length;
    $("paso-ves").textContent = p.ves || "";
    $("paso-ves").hidden = !p.ves;
    pintarSVG();
  } else {
    $("leyenda").hidden = true;
    $("paso-ves").hidden = true;
  }
  document.querySelectorAll("[data-vista]").forEach(b => {
    b.classList.toggle("on", b.dataset.vista === estado.vista);
    b.disabled = !(p.imgs.eco && p.imgs.dibujo) && b.dataset.vista !== "eco";
  });
  $("alfa").hidden = estado.vista !== "superponer";
  $("btn-leyenda").classList.toggle("on", estado.leyenda);
  enviarEstado();
}

// ---------- escala, foco y calibradores (SVG sobre la eco, en coordenadas del lienzo 700×560) ----------
function pintarSVG() {
  if (!motor) return;
  const top = motor.cmEn(0), fondo = motor.cmEn(H);
  let s = "";
  for (let cm = Math.ceil(top); cm <= fondo; cm++) {
    const y = motor.yDe(cm), largo = cm % 5 === 0 ? 14 : 7;
    s += `<line x1="${W - 4 - largo}" x2="${W - 4}" y1="${y}" y2="${y}" class="tic"/>`;
    if (cm % 5 === 0 || aj.prof <= 6) s += `<text x="${W - 22}" y="${Math.max(13, Math.min(H - 3, y + 4))}" class="tic-txt" text-anchor="end">${cm}</text>`;
  }
  const yf = motor.yDe(aj.foco);
  s += `<path d="M ${W - 2} ${yf} l -11 -7 v 14 z" class="foco"/>`;
  const pts = medir.puntos;
  if (pts.length) {
    const [a, b] = pts;
    if (b) s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="cal-linea"/>`;
    pts.forEach(([x, y], i) => s += `<g class="cal" transform="translate(${x} ${y})"><path d="M -9 0 H 9 M 0 -9 V 9"/><text x="10" y="-8">${i ? "B" : "A"}</text></g>`);
  }
  $("capa-svg").innerHTML = s;
  const m = $("medida");
  if (pts.length === 2) {
    const mm = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) / motor.ppc() * 10;
    m.innerHTML = `Distancia <b>${mm.toFixed(1).replace(".", ",")} mm</b>`;
    m.hidden = false;
  } else {
    m.innerHTML = medir.activo ? (pts.length ? "Toca el punto B" : "Toca el punto A") : "";
    m.hidden = !medir.activo;
  }
}

function pintarOSD() {
  $("o-gan").textContent = Math.round(aj.gan);
  $("o-prof").textContent = String(aj.prof).replace(".", ",");
  $("o-foco").textContent = String(aj.foco).replace(".", ",");
  $("o-zoom").textContent = "×" + aj.zoom.toFixed(1).replace(".", ",");
  $("o-fps").textContent = aj.cong ? "" : (motor ? motor.fps : 0) + " fps";
  $("congelado").hidden = !aj.cong;
  $("btn-congelar").classList.toggle("on", aj.cong);
  $("btn-medir").classList.toggle("on", medir.activo);
}

// ---------- consola: perillas, TGC y teclas ----------
const PERILLAS = [
  { k: "gan", et: "Ganancia", paso: 1, fmt: v => Math.round(v) + " dB" },
  { k: "prof", et: "Profundidad", paso: 1, fmt: v => v + " cm" },
  { k: "foco", et: "Foco", paso: 0.5, fmt: v => String(v).replace(".", ",") + " cm" },
  { k: "zoom", et: "Zoom", paso: 0.1, fmt: v => "×" + v.toFixed(1).replace(".", ",") },
];

function cambiar(nuevo, { guardar = true } = {}) {
  aj = sanear({ ...aj, ...nuevo });
  if (aj.foco > aj.prof) aj.foco = aj.prof;
  motor.ajustes(aj);
  if (guardar) localStorage.setItem("ecosonda.ajustes", JSON.stringify(aj));
  pintarPerillas(); pintarOSD(); pintarSVG();
  enviarAjustes();
}

function montarConsola() {
  $("perillas").innerHTML = PERILLAS.map(d => `
    <div class="perilla" data-k="${d.k}">
      <div class="per-et">${d.et}</div>
      <div class="dial" tabindex="0" role="slider" aria-label="${d.et}">
        <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" class="dial-fondo"/><path class="dial-arco"/><circle cx="50" cy="50" r="29" class="dial-pomo"/><line x1="50" y1="50" x2="50" y2="26" class="dial-aguja"/></svg>
      </div>
      <div class="per-fila">
        <button class="per-b" data-d="-1" aria-label="Bajar ${d.et}">−</button>
        <div class="per-val"></div>
        <button class="per-b" data-d="1" aria-label="Subir ${d.et}">+</button>
      </div>
    </div>`).join("");
  document.querySelectorAll(".perilla").forEach(el => {
    const d = PERILLAS.find(x => x.k === el.dataset.k);
    const [mn, mx] = LIM[d.k];
    const redondo = v => Math.round(v / d.paso) * d.paso;
    el.querySelectorAll(".per-b").forEach(b => {
      let rep = null;
      const uno = () => cambiar({ [d.k]: +(redondo(aj[d.k] + d.paso * b.dataset.d)).toFixed(2) });
      b.onpointerdown = e => { e.preventDefault(); uno(); rep = setInterval(uno, 140); };
      ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, () => clearInterval(rep)));
    });
    // girar: arrastrar arriba/abajo (o a los lados) sobre el dial
    const dial = el.querySelector(".dial");
    let ini = null;
    dial.onpointerdown = e => { ini = { y: e.clientY, x: e.clientX, v: aj[d.k] }; dial.setPointerCapture(e.pointerId); };
    dial.onpointermove = e => {
      if (!ini) return;
      const delta = ((ini.y - e.clientY) + (e.clientX - ini.x)) / 160 * (mx - mn);
      cambiar({ [d.k]: +(redondo(ini.v + delta)).toFixed(2) });
    };
    dial.onpointerup = dial.onpointercancel = () => { ini = null; };
    dial.addEventListener("wheel", e => { e.preventDefault(); cambiar({ [d.k]: +(redondo(aj[d.k] - Math.sign(e.deltaY) * d.paso)).toFixed(2) }); }, { passive: false });
    dial.onkeydown = e => {
      const s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
      if (s) { e.preventDefault(); e.stopPropagation(); cambiar({ [d.k]: +(redondo(aj[d.k] + s * d.paso)).toFixed(2) }); }
    };
  });
  $("tgc").innerHTML = aj.tgc.map((_, i) => `<input type="range" min="-1" max="1" step="0.05" data-i="${i}" aria-label="TGC franja ${i + 1}">`).join("");
  $("tgc").querySelectorAll("input").forEach(r => {
    r.oninput = () => { const t = [...aj.tgc]; t[+r.dataset.i] = +r.value; cambiar({ tgc: t }); };
    r.ondblclick = () => { const t = [...aj.tgc]; t[+r.dataset.i] = 0; cambiar({ tgc: t }); };
  });
  $("tgc-cero").onclick = () => cambiar({ tgc: DEF().tgc });
  $("btn-congelar").onclick = () => cambiar({ cong: !aj.cong });
  $("btn-medir").onclick = () => { medir.activo = !medir.activo; if (medir.activo && medir.puntos.length === 2) medir.puntos = []; pintarOSD(); pintarSVG(); };
  $("btn-borrar").onclick = () => { medir.puntos = []; pintarSVG(); };
  $("btn-reiniciar").onclick = () => { medir.puntos = []; cambiar({ ...DEF(), cong: aj.cong }); };
  // calibradores: tocar sobre la eco con «Medir» activo
  $("capa-svg").addEventListener("pointerdown", e => {
    if (!medir.activo) return;
    const svg = $("capa-svg"), pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const q = pt.matrixTransform(svg.getScreenCTM().inverse());
    if (q.x < 0 || q.y < 0 || q.x > W || q.y > H) return;
    if (medir.puntos.length >= 2) medir.puntos = [];
    medir.puntos.push([q.x, q.y]);
    if (medir.puntos.length === 2 && !aj.cong) cambiar({ cong: true });   // como en un equipo real: se mide congelado
    pintarSVG();
  });
  pintarPerillas(); pintarOSD();
}

function pintarPerillas() {
  document.querySelectorAll(".perilla").forEach(el => {
    const d = PERILLAS.find(x => x.k === el.dataset.k);
    const [mn, mx] = LIM[d.k];
    const top = d.k === "foco" ? aj.prof : mx;
    const f = (aj[d.k] - mn) / (top - mn);
    const a0 = -135, a = a0 + 270 * Math.min(1, Math.max(0, f));
    const pol = ang => [50 + 40 * Math.sin(ang * Math.PI / 180), 50 - 40 * Math.cos(ang * Math.PI / 180)];
    const [x0, y0] = pol(a0), [x1, y1] = pol(a);
    el.querySelector(".dial-arco").setAttribute("d", `M ${x0} ${y0} A 40 40 0 ${a - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`);
    el.querySelector(".dial-aguja").setAttribute("transform", `rotate(${a} 50 50)`);
    el.querySelector(".per-val").textContent = d.fmt(aj[d.k]);
    el.querySelector(".dial").setAttribute("aria-valuenow", aj[d.k]);
  });
  $("tgc").querySelectorAll("input").forEach(r => { if (document.activeElement !== r) r.value = aj.tgc[+r.dataset.i]; });
}

let tAjustes = 0, pendiente = null;
function enviarAjustes() {
  if (!sala) return;
  const ahora = Date.now();
  clearTimeout(pendiente);
  if (ahora - tAjustes > 100) { tAjustes = ahora; sala.enviar({ t: "ajustes", aj }); }
  else pendiente = setTimeout(enviarAjustes, 110);
}

function enviarEstado(solo) {
  if (!sala) return;
  const p = pasoActual();
  sala.enviar({
    t: "estado",
    colocada: estado.colocada && !!(p.imgs.eco || p.imgs.dibujo),
    vista: estado.vista, alfa: estado.alfa,
    eco: p.imgs.eco || null, dibujo: p.imgs.dibujo || null,
    titulo: p.titulo, aj,
    paso: estado.paso + 1, total: paq.lecciones[estado.lec].pasos.length,
  }, solo);
}

// ---------- mandos ----------
function colocar(v) { estado.colocada = v; pintar(); }
function mover(d) {
  const lec = paq.lecciones[estado.lec];
  let { lec: l, paso } = estado;
  paso += d;
  if (paso < 0) { if (l === 0) return; l--; paso = paq.lecciones[l].pasos.length - 1; }
  if (paso >= lec.pasos.length) { if (l === paq.lecciones.length - 1) return; l++; paso = 0; }
  Object.assign(estado, { lec: l, paso, colocada: false });
  pintar();
}
$("ant").onclick = () => mover(-1);
$("sig").onclick = () => mover(1);
$("colocada").onclick = () => colocar(!estado.colocada);
$("colocada-grande").onclick = () => colocar(true);
$("leccion").onchange = e => { Object.assign(estado, { lec: +e.target.value, paso: 0, colocada: false }); pintar(); };
document.querySelectorAll("[data-vista]").forEach(b => b.onclick = () => { estado.vista = b.dataset.vista; pintar(); });
$("alfa").oninput = e => { estado.alfa = e.target.value / 100; $("cv-dib").style.opacity = estado.alfa; enviarEstado(); };
$("btn-leyenda").onclick = () => { estado.leyenda = !estado.leyenda; pintar(); };
document.addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
  if (e.key === "ArrowRight") mover(1);
  else if (e.key === "ArrowLeft") mover(-1);
  else if (e.key === " " && e.target.tagName !== "INPUT") { e.preventDefault(); colocar(!estado.colocada); }
  else if ((e.key === "f" || e.key === "F") && e.target.tagName !== "INPUT" && motor) cambiar({ cong: !aj.cong });
});

// ---------- emparejar ----------
function urlSonda() {
  return new URL("sonda.html?sala=" + sala.codigo, location.href).href;
}
function pintarQR() {
  const qr = qrcode(0, "M");
  qr.addData(urlSonda()); qr.make();
  $("qr").innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  $("url-sonda").textContent = urlSonda().replace(/^https?:\/\//, "");
}
$("btn-emparejar").onclick = () => { pintarQR(); $("dlg-emparejar").showModal(); };
$("btn-olvidar").onclick = async ev => {
  const b = ev.currentTarget;
  if (!b.dataset.seguro) { b.dataset.seguro = "1"; b.textContent = "Pulsa otra vez para borrar"; setTimeout(() => { delete b.dataset.seguro; b.textContent = "Borrar lecciones de esta tablet"; }, 4000); return; }
  await borrar();
  localStorage.removeItem("ecosonda.pos");
  location.reload();
};

inicio();
