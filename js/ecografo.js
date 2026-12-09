import { descargar, paqueteAlDia, borrar, codigoGuardado } from "./paquete.js?v=202612091303";
import { crearSala, pantallaEncendida } from "./enlace.js?v=202612091303";
import { torsoSVG } from "./torso.js?v=202612091303";
import { crearMotor, sanear, DEF, LIM, W, H } from "./motor.js?v=202612091303";
import { presentacion } from "./presentacion.js?v=202612091303";
import { VASOS } from "./vasos.js?v=202612091303";
import { NUMEROS } from "./numeros.js?v=202612091303";
import { ALINEADO } from "./alineado.js?v=202612091303";

const $ = id => document.getElementById(id);
const estado = { lec: 0, paso: 0, colocada: false, vista: "eco", alfa: 0.75, leyenda: false };
let paq, sala, motor, cargadas = "";
// modo aprendizaje: pide señalar, en orden aleatorio, el número de cada estructura de la leyenda
const apr = { activo: false, clave: null, pend: [], actual: null, hechos: [], total: 0, primera: true, aLaPrimera: 0, fallos: 0, msg: "", mal: null, ver: false };
let aj = sanear(JSON.parse(localStorage.getItem("ecosonda.ajustes") || "null"));
const medir = { activo: false, lista: [] };   // lista de medidas: cada una [[x,y]] o [[x,y],[x,y]]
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
    if (!$("conectar").hidden) pintarConectar(n);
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
  abrirConectar();   // cada vez que se abre el ecógrafo (se puede saltar)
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
    if (clave !== cargadas) { cargadas = clave; medir.lista = []; motor.ponerImagenes(eco, dib, ALINEADO[p.imgs.eco], VASOS[p.imgs.eco]).then(() => pintarSVG()); }
    motor.modoDibujo(v === "superponer" ? "trazos" : "original");
    const lado = v === "lado";
    $("marco-2").hidden = !lado;
    (lado ? $("marco-2") : $("marco-1")).insertBefore($("cv-dib"), lado ? null : $("capa-svg"));
    $("cv-dib").style.opacity = lado || v === "dibujo" ? 1 : v === "superponer" ? estado.alfa : 0;
    $("par").classList.toggle("lado", lado);
    $("leyenda").innerHTML = (p.codigos || []).map(n => `<span><b>${n}</b> ${paq.leyenda[n] || "?"}</span>`).join("");
    $("leyenda").hidden = !estado.leyenda || !(p.codigos || []).length || apr.activo;   // en aprendizaje, la leyenda daría las respuestas
    $("paso-ves").textContent = p.ves || "";
    $("paso-ves").hidden = !p.ves;
    pintarSVG(); pintarOSD();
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
  if (apr.activo && apr.clave !== clavePaso()) nuevaRonda();
  pintarApr();
  enviarEstado();
}

// ---------- modo aprendizaje ----------
const clavePaso = () => estado.lec + "|" + estado.paso;
const barajar = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nombre = c => paq.leyenda[c] || "?";
function numerosPaso() { const p = pasoActual(); return (p.imgs.eco && p.imgs.dibujo && NUMEROS[p.imgs.eco]) || null; }

function nuevaRonda() {
  const p = pasoActual(), pos = numerosPaso() || {};
  Object.assign(apr, { clave: clavePaso(), pend: barajar((p.codigos || []).filter(c => pos[c])), hechos: [], aLaPrimera: 0, fallos: 0 });
  apr.total = apr.pend.length;
  siguienteApr();
}
function siguienteApr() {
  Object.assign(apr, { actual: apr.pend.shift() ?? null, primera: true, msg: "", mal: null, ver: false });
  pintarApr(); pintarSVG();
}
function activarApr(on) {
  apr.activo = on;
  if (on) {
    estado.vista = "superponer"; estado.alfa = 0.8; $("alfa").value = 80;
    estado.colocada = true; medir.activo = false;
    apr.clave = null;
  }
  pintar(); pintarOSD();
}
function pintarApr() {
  $("btn-aprender").classList.toggle("on", apr.activo);
  $("guia").classList.toggle("aprendiendo", apr.activo);
  document.body.classList.toggle("aprendiendo", apr.activo);
  const el = $("aprender");
  el.hidden = !apr.activo;
  if (!apr.activo) return;
  const p = pasoActual();
  let h = `<div class="apr-cab"><span>🎓 Modo aprendizaje</span><button class="mini" data-apr="salir">Salir</button></div><div class="apr-fig">${p.titulo}</div>`;
  if (!numerosPaso() || !apr.total) {
    h += `<p class="apr-nota">Este paso no tiene dibujo con números para practicar. Pasa al siguiente corte con ▶.</p>`;
  } else if (apr.actual == null) {
    const nota = apr.aLaPrimera === apr.total ? "¡Perfecto!" : apr.aLaPrimera >= apr.total * 0.7 ? "¡Muy bien!" : "Hay que repasar";
    h += `<div class="apr-fin"><div class="apr-fin-t">${nota}</div><div><b>${apr.aLaPrimera}</b> de <b>${apr.total}</b> a la primera</div></div>
      <div class="apr-botones"><button data-apr="repetir">↺ Repetir</button><button class="principal" data-apr="siguiente">Siguiente corte ▶</button></div>`;
  } else {
    h += `<div class="apr-pide">Señala el número de</div><div class="apr-nombre">${nombre(apr.actual)}</div>
      <div class="apr-pista">Toca <b>encima del número</b> en la imagen, no la estructura.</div>
      <div class="apr-msg ${apr.msg.startsWith("✓") ? "bien" : apr.msg ? "mal" : ""}">${apr.msg || "&nbsp;"}</div>
      <div class="apr-botones"><button data-apr="ver">👁 Ver</button><button data-apr="saltar">Saltar ↷</button></div>`;
  }
  if (apr.total) {
    const n = apr.hechos.length;
    h += `<div class="apr-progreso"><div class="apr-barra"><span style="width:${(n / apr.total) * 100}%"></span></div>
      <div>${n} / ${apr.total} · a la primera: ${apr.aLaPrimera} · fallos: ${apr.fallos}</div></div>`;
  }
  el.innerHTML = h;
}
$("aprender").addEventListener("click", e => {
  const b = e.target.closest("[data-apr]");
  if (!b) return;
  const a = b.dataset.apr;
  if (a === "salir") activarApr(false);
  else if (a === "repetir") nuevaRonda();
  else if (a === "siguiente") { mover(1); }
  else if (a === "saltar") { apr.pend.push(apr.actual); apr.primera = true; siguienteApr(); }
  else if (a === "ver") { apr.ver = true; if (apr.primera) { apr.primera = false; apr.fallos++; } apr.msg = `Es el <b>${apr.actual}</b>: está marcado en amarillo`; pintarApr(); pintarSVG(); }
});
// posiciones de los números en el lienzo, con un radio de acierto proporcional al tamaño del dibujo
function numerosEnLienzo() {
  const pos = numerosPaso();
  if (!pos || !motor) return { lista: [], r: 0 };
  const [x0] = motor.deDibujo(0, 0), [x1] = motor.deDibujo(1, 0);
  const lista = [];
  for (const [c, pts] of Object.entries(pos)) for (const [u, v] of pts) { const [x, y] = motor.deDibujo(u, v); lista.push({ c: +c, x, y }); }
  return { lista, r: Math.max(14, (x1 - x0) * 0.032) };
}
function tocarApr(q) {
  if (apr.actual == null) return;
  const { lista, r } = numerosEnLienzo();
  let mejor = null, md = 1e9;
  for (const n of lista) { const d = Math.hypot(n.x - q.x, n.y - q.y); if (d < md) { md = d; mejor = n; } }
  if (!mejor || md > r * 1.25) { apr.msg = "Ahí no hay ningún número: toca justo encima de uno"; apr.mal = null; pintarApr(); return; }
  if (mejor.c === apr.actual) {
    if (apr.primera) apr.aLaPrimera++;
    apr.hechos.push(apr.actual);
    apr.msg = `✓ ${apr.actual} · ${nombre(apr.actual)}`; apr.mal = null; apr.ver = false;
    pintarApr(); pintarSVG();
    const yo = apr.actual;
    setTimeout(() => { if (apr.activo && apr.actual === yo) siguienteApr(); }, 900);
  } else {
    if (apr.primera) { apr.primera = false; }
    apr.fallos++;
    apr.mal = mejor;
    apr.msg = `✗ Ese es el ${mejor.c} · ${nombre(mejor.c)}`;
    pintarApr(); pintarSVG();
  }
}
function svgApr() {
  if (!apr.activo || !estado.colocada) return "";
  const { lista, r } = numerosEnLienzo();
  let s = "";
  for (const n of lista) {
    if (apr.hechos.includes(n.c)) s += `<circle cx="${n.x}" cy="${n.y}" r="${r}" class="apr-ok"/>`;
    else if (apr.ver && n.c === apr.actual) s += `<circle cx="${n.x}" cy="${n.y}" r="${r}" class="apr-ver"/>`;
  }
  if (apr.mal) s += `<circle cx="${apr.mal.x}" cy="${apr.mal.y}" r="${r}" class="apr-mal"/>`;
  return s;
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
  if (aj.color && hayColor()) {
    const [cx, cy, cw, ch] = aj.caja;
    s += `<rect x="${cx * W}" y="${cy * H}" width="${cw * W}" height="${ch * H}" class="caja-color"/>`;
    s += `<rect x="${(cx + cw) * W - 16}" y="${(cy + ch) * H - 16}" width="16" height="16" class="caja-tirador"/>`;
    s += `<defs><linearGradient id="barra-color" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd23c"/><stop offset=".2" stop-color="#ff2a00"/><stop offset=".48" stop-color="#5a0000"/><stop offset=".52" stop-color="#00005a"/><stop offset=".8" stop-color="#0030ff"/><stop offset="1" stop-color="#3cf0ff"/></linearGradient></defs>`;
    s += `<rect x="8" y="${H / 2 - 70}" width="10" height="140" fill="url(#barra-color)" rx="2"/>`;
    s += `<text x="22" y="${H / 2 - 60}" class="tic-txt">+${aj.escala}</text><text x="22" y="${H / 2 + 70}" class="tic-txt">−${aj.escala}</text><text x="22" y="${H / 2 + 4}" class="tic-txt">cm/s</text>`;
  }
  const yf = motor.yDe(aj.foco);
  s += `<path d="M ${W - 2} ${yf} l -11 -7 v 14 z" class="foco"/>`;
  const COL = ["#ffe14d", "#7dff8a", "#ff9ad5", "#8fd8ff", "#ffb35c", "#c9a8ff"];
  const filas = [];
  medir.lista.forEach((pts, n) => {
    const c = COL[n % COL.length], [a, b] = pts;
    if (b) s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="cal-linea" style="stroke:${c}"/>`;
    pts.forEach(([x, y], i) => s += `<g class="cal" transform="translate(${x} ${y})" style="--c:${c}"><path d="M -9 0 H 9 M 0 -9 V 9"/>${i ? `<text x="10" y="-8">${n + 1}</text>` : ""}</g>`);
    if (b) filas.push(`<div class="medida-fila" style="color:${c}"><span>${n + 1} · <b>${(Math.hypot(b[0] - a[0], b[1] - a[1]) / motor.ppc() * 10).toFixed(1).replace(".", ",")} mm</b></span><button class="medida-x" data-borrar="${n}" aria-label="Borrar la medida ${n + 1}">✕</button></div>`);
  });
  $("capa-svg").innerHTML = s + svgApr();
  const m = $("medida"), ult = medir.lista[medir.lista.length - 1];
  const pista = medir.activo ? `<div class="medida-pista">${ult && ult.length === 1 ? "Toca el segundo punto" : medir.lista.length ? "Toca para otra medida" : "Toca el primer punto"}</div>` : "";
  const todas = medir.lista.length > 1 ? `<button class="medida-todas" data-borrar="todas">Borrar todas</button>` : "";
  m.innerHTML = filas.join("") + todas + pista;
  m.hidden = !m.innerHTML;
}

const hayColor = () => { const p = paq && pasoActual(); return !!(p && VASOS[p.imgs.eco] && estado.colocada); };

function pintarOSD() {
  $("o-gan").textContent = Math.round(aj.gan);
  $("o-prof").textContent = String(aj.prof).replace(".", ",");
  $("o-foco").textContent = String(aj.foco).replace(".", ",");
  $("o-zoom").textContent = "×" + aj.zoom.toFixed(1).replace(".", ",");
  $("o-fps").textContent = aj.cong ? "" : (motor ? motor.fps : 0) + " fps";
  $("congelado").hidden = !aj.cong;
  $("btn-congelar").classList.toggle("on", aj.cong);
  $("btn-medir").classList.toggle("on", medir.activo);
  $("btn-color").classList.toggle("on", aj.color && hayColor());
  $("btn-color").disabled = !hayColor();
  $("btn-bn").classList.toggle("on", !(aj.color && hayColor()));
  $("o-color").textContent = aj.color && hayColor() ? `COLOR · ±${aj.escala} cm/s` : "";
  $("consola").classList.toggle("modo-color", aj.color && hayColor());
}

// ---------- consola: perillas, TGC y teclas ----------
const PERILLAS = [
  { k: "gan", et: "Ganancia", paso: 1, fmt: v => Math.round(v) + " dB" },
  { k: "prof", et: "Profundidad", paso: 1, fmt: v => v + " cm" },
  { k: "foco", et: "Foco", paso: 0.5, fmt: v => String(v).replace(".", ",") + " cm" },
  { k: "zoom", et: "Zoom", paso: 0.1, fmt: v => "×" + v.toFixed(1).replace(".", ",") },
  { k: "cgan", et: "Gan. color", paso: 1, fmt: v => Math.round(v) + " %", color: true },
  { k: "escala", et: "Escala", paso: 5, fmt: v => "±" + Math.round(v) + " cm/s", color: true },
];

function cambiar(nuevo, { guardar = true } = {}) {
  // al descongelar o cambiar la escala, las medidas dejan de valer (como en un equipo real)
  if (nuevo.cong === false || ("prof" in nuevo && nuevo.prof !== aj.prof) || ("zoom" in nuevo && nuevo.zoom !== aj.zoom)) medir.lista = [];
  aj = sanear({ ...aj, ...nuevo });
  if (aj.foco > aj.prof) aj.foco = aj.prof;
  motor.ajustes(aj);
  if (guardar) localStorage.setItem("ecosonda.ajustes", JSON.stringify(aj));
  pintarPerillas(); pintarOSD(); pintarSVG();
  enviarAjustes();
}

function montarConsola() {
  $("perillas").innerHTML = PERILLAS.map(d => `
    <div class="perilla${d.color ? " de-color" : ""}" data-k="${d.k}">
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
  $("btn-color").onclick = () => cambiar({ color: !aj.color });
  $("btn-bn").onclick = () => cambiar({ color: false });
  $("btn-medir").onclick = () => { if (apr.activo) activarApr(false); medir.activo = !medir.activo; pintarOSD(); pintarSVG(); };
  $("btn-borrar").onclick = () => { medir.lista = []; pintarSVG(); };
  $("medida").addEventListener("click", e => {
    const b = e.target.closest("[data-borrar]");
    if (!b) return;
    if (b.dataset.borrar === "todas") medir.lista = []; else medir.lista.splice(+b.dataset.borrar, 1);
    pintarSVG();
  });
  $("btn-reiniciar").onclick = () => { medir.lista = []; cambiar({ ...DEF(), cong: aj.cong }); };
  // calibradores: tocar sobre la eco con «Medir» activo
  const aLienzo = e => { const svg = $("capa-svg"), pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); };
  let arrastre = null;
  $("capa-svg").addEventListener("pointerdown", e => {
    if (apr.activo || medir.activo || !aj.color || !hayColor()) return;
    const q = aLienzo(e), [cx, cy, cw, ch] = aj.caja;
    const X = q.x / W, Y = q.y / H;
    const tirador = X > cx + cw - 30 / W && X < cx + cw + 10 / W && Y > cy + ch - 30 / H && Y < cy + ch + 10 / H;
    const dentro = X > cx && X < cx + cw && Y > cy && Y < cy + ch;
    if (!tirador && !dentro) return;
    arrastre = { X, Y, caja: [...aj.caja], tirador };
    $("capa-svg").setPointerCapture(e.pointerId);
  });
  $("capa-svg").addEventListener("pointermove", e => {
    if (!arrastre) return;
    const q = aLienzo(e), dX = q.x / W - arrastre.X, dY = q.y / H - arrastre.Y, [cx, cy, cw, ch] = arrastre.caja;
    cambiar({ caja: arrastre.tirador ? [cx, cy, cw + dX, ch + dY] : [cx + dX, cy + dY, cw, ch] });
  });
  ["pointerup", "pointercancel"].forEach(ev => $("capa-svg").addEventListener(ev, () => { arrastre = null; }));
  $("capa-svg").addEventListener("pointerdown", e => {
    if (apr.activo) { const q = aLienzo(e); tocarApr(q); return; }
    if (!medir.activo) return;
    const q = aLienzo(e);
    if (q.x < 0 || q.y < 0 || q.x > W || q.y > H) return;
    const ult = medir.lista[medir.lista.length - 1];
    if (ult && ult.length === 1) ult.push([q.x, q.y]);
    else medir.lista.push([[q.x, q.y]]);
    if (!aj.cong) cambiar({ cong: true });   // como en un equipo real: se mide con la imagen congelada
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
  Object.assign(estado, { lec: l, paso, colocada: apr.activo });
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
$("btn-aprender").onclick = () => activarApr(!apr.activo);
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
function qrSVG() {
  const qr = qrcode(0, "M");
  qr.addData(urlSonda()); qr.make();
  return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}
function pintarQR() {
  $("qr").innerHTML = qrSVG();
  $("url-sonda").textContent = urlSonda().replace(/^https?:\/\//, "");
}

// ---------- paso intermedio: conectar la sonda (opcional) ----------
let autoCierre = null;
function abrirConectar() {
  $("conectar").hidden = false;
  pintarConectar(sala.conectados());
}
function pintarConectar(n) {
  $("qr-grande").innerHTML = qrSVG();
  $("url-grande").textContent = urlSonda().replace(/^https?:\/\//, "");
  $("con-estado").classList.toggle("ok", n > 0);
  $("con-estado-txt").textContent = n ? (n === 1 ? "Sonda conectada" : n + " sondas conectadas") : "Esperando la sonda…";
  $("con-empezar").textContent = n ? "Empezar" : "Empezar sin sonda";
  $("con-empezar").classList.toggle("lista", n > 0);
}
function cerrarConectar() {
  clearTimeout(autoCierre);
  sessionStorage.setItem("ecosonda.conectado", "1");
  $("conectar").classList.add("fuera");
  setTimeout(() => { $("conectar").hidden = true; $("conectar").classList.remove("fuera"); }, 400);
}
$("con-empezar").onclick = cerrarConectar;
$("btn-emparejar").onclick = () => { pintarQR(); $("dlg-emparejar").showModal(); };
$("btn-olvidar").onclick = async ev => {
  const b = ev.currentTarget;
  if (!b.dataset.seguro) { b.dataset.seguro = "1"; b.textContent = "Pulsa otra vez para borrar"; setTimeout(() => { delete b.dataset.seguro; b.textContent = "Borrar lecciones de esta tablet"; }, 4000); return; }
  await borrar();
  localStorage.removeItem("ecosonda.pos");
  location.reload();
};

inicio();
