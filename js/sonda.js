import { unirse, pantallaEncendida } from "./enlace.js?v=202612091244";
import { descargar, paqueteAlDia, codigoGuardado } from "./paquete.js?v=202612091244";
import { crearMotor } from "./motor.js?v=202612091244";
import { presentacion } from "./presentacion.js?v=202612091244";
import { VASOS } from "./vasos.js?v=202612091244";
import { ALINEADO } from "./alineado.js?v=202612091244";

const $ = id => document.getElementById(id);
const sala = new URLSearchParams(location.search).get("sala");
const recibidas = new Map();     // imágenes llegadas por la conexión (plan B): nombre → objectURL
const pedidas = new Set();
const motor = crearMotor($("s-eco"), $("s-dibujo"));
let cargadas = "";
presentacion({ breve: true, segundos: 4 });
let ultimo = null, paq = null, enlace = null, descargando = false, conectado = false;

function aplicarOrientacion() {
  const invertir = localStorage.getItem("ecosonda.invertir") === "1";
  $("invertir").checked = invertir;
  $("marco").classList.toggle("volteada", !invertir);
}
aplicarOrientacion();
$("invertir").onchange = e => { localStorage.setItem("ecosonda.invertir", e.target.checked ? "1" : "0"); aplicarOrientacion(); };
$("ajuste").onclick = () => $("dlg-ajuste").showModal();

function aviso(txt, pequeno = "") {
  $("aviso").innerHTML = txt ? `${txt}${pequeno ? `<small>${pequeno}</small>` : ""}` : "";
  $("aviso").hidden = !txt;
}

async function obtenerPaquete(codigo) {
  if (paq || descargando) return;
  descargando = true;
  try {
    paq = codigo && codigo !== codigoGuardado() ? await descargar(codigo) : await paqueteAlDia();
    if (!paq && codigo) paq = await descargar(codigo);
  } catch (e) { console.warn("Sin paquete propio; se piden las imágenes al ecógrafo", e); }
  descargando = false;
  pintar();
}

async function urlImagen(nombre) {
  if (!nombre) return null;
  if (paq) return paq.url(nombre);
  if (recibidas.has(nombre)) return recibidas.get(nombre);
  if (!pedidas.has(nombre)) {
    pedidas.add(nombre);
    enlace.enviar({ t: "pide", nombre });
    setTimeout(() => pedidas.delete(nombre), 6000);
  }
  return null;
}

if (!sala) {
  aviso("Abre esta página escaneando el QR del ecógrafo");
} else {
  aviso("Conectando con el ecógrafo…");
  obtenerPaquete();
  enlace = unirse(sala);
  enlace.alCambiar(ok => { conectado = ok; pintar(); });
  enlace.alRecibir(msg => {
    if (msg.t === "estado") { ultimo = msg; if (msg.aj) motor.ajustes(msg.aj); pintar(); }
    else if (msg.t === "ajustes") motor.ajustes(msg.aj);
    else if (msg.t === "codigo") obtenerPaquete(msg.codigo);
    else if (msg.t === "img") {
      recibidas.set(msg.nombre, URL.createObjectURL(new Blob([msg.buf], { type: "image/jpeg" })));
      pintar();
    }
  });

  // mantener pulsado = sonda colocada
  let t = null;
  const vista = $("vista");
  vista.addEventListener("pointerdown", () => { t = setTimeout(() => { enlace.enviar({ t: "colocada" }); navigator.vibrate?.(60); }, 600); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => vista.addEventListener(ev, () => clearTimeout(t)));
  vista.addEventListener("contextmenu", e => e.preventDefault());
  document.addEventListener("pointerdown", pantallaEncendida, { once: true });
}

let turno = 0;
async function pintar() {
  const mio = ++turno;
  if (!sala) return;
  if (!conectado) { $("marco").hidden = true; aviso("Conectando con el ecógrafo…", "Comprueba que la tablet tiene abierto el ecógrafo"); return; }
  const m = ultimo;
  if (!m) { $("marco").hidden = true; aviso("Conectado", "Esperando al ecógrafo…"); return; }
  if (!m.colocada) {
    $("marco").hidden = true;
    aviso(`Paso ${m.paso}/${m.total} · ${m.titulo}`, "Coloca la sonda y mantén pulsada la pantalla");
    return;
  }
  const [eco, dib] = await Promise.all([urlImagen(m.eco), urlImagen(m.dibujo)]);
  if (mio !== turno) return;               // llegó un estado más nuevo mientras tanto
  if ((m.eco && !eco) || (m.dibujo && !dib)) { $("marco").hidden = true; aviso("Recibiendo imagen…"); return; }
  const v = !m.eco ? "dibujo" : !m.dibujo ? "eco" : m.vista;
  const clave = (m.eco || "") + "|" + (m.dibujo || "");
  if (clave !== cargadas) { cargadas = clave; motor.ponerImagenes(eco, dib, ALINEADO[m.eco], VASOS[m.eco]); }
  motor.modoDibujo(v === "superponer" ? "trazos" : "original");
  $("s-dibujo").style.opacity = v === "dibujo" ? 1 : v === "superponer" ? m.alfa : 0;
  $("marco").hidden = false;
  aviso("");
}
