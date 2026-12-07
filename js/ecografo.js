import { descargar, paqueteAlDia, borrar, codigoGuardado } from "./paquete.js";
import { crearSala, pantallaEncendida } from "./enlace.js";
import { torsoSVG } from "./torso.js";

const $ = id => document.getElementById(id);
const estado = { lec: 0, paso: 0, colocada: false, vista: "eco", alfa: 0.5, leyenda: false };
let paq, sala;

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
  $("osd-fig").textContent = "Fig. " + p.fig;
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
    $("img-eco").src = eco || dib;
    $("img-dibujo").src = dib || eco;
    $("img-dibujo-2").src = dib;
    $("marco-2").hidden = v !== "lado";
    $("img-dibujo").style.opacity = v === "dibujo" ? 1 : v === "superponer" ? estado.alfa : 0;
    $("par").classList.toggle("lado", v === "lado");
    $("leyenda").innerHTML = (p.codigos || []).map(n => `<span><b>${n}</b> ${paq.leyenda[n] || "?"}</span>`).join("");
    $("leyenda").hidden = !estado.leyenda || !(p.codigos || []).length;
    $("paso-ves").textContent = p.ves || "";
    $("paso-ves").hidden = !p.ves;
    pintarRegla();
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

function pintarRegla() {
  // regla de profundidad orientativa (0-16 cm)
  $("regla").innerHTML = Array.from({ length: 9 }, (_, i) => `<span style="top:${i * 12.5}%">${i * 2}</span>`).join("");
}

function enviarEstado(solo) {
  if (!sala) return;
  const p = pasoActual();
  sala.enviar({
    t: "estado",
    colocada: estado.colocada && !!(p.imgs.eco || p.imgs.dibujo),
    vista: estado.vista, alfa: estado.alfa,
    eco: p.imgs.eco || null, dibujo: p.imgs.dibujo || null,
    titulo: p.titulo,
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
$("alfa").oninput = e => { estado.alfa = e.target.value / 100; $("img-dibujo").style.opacity = estado.alfa; enviarEstado(); };
$("btn-leyenda").onclick = () => { estado.leyenda = !estado.leyenda; pintar(); };
document.addEventListener("keydown", e => {
  if (e.key === "ArrowRight") mover(1);
  else if (e.key === "ArrowLeft") mover(-1);
  else if (e.key === " " && e.target.tagName !== "INPUT") { e.preventDefault(); colocar(!estado.colocada); }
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
