import { unirse, pantallaEncendida } from "./enlace.js";

const $ = id => document.getElementById(id);
const sala = new URLSearchParams(location.search).get("sala");
const imgs = new Map();          // nombre → objectURL
const pedidas = new Set();
let ultimo = null;

function aplicarOrientacion() {
  const invertir = localStorage.getItem("ecosonda.invertir") === "1";
  $("invertir").checked = invertir;
  $("marco").classList.toggle("volteada", !invertir);
}
aplicarOrientacion();
$("invertir").onchange = e => { localStorage.setItem("ecosonda.invertir", e.target.checked ? "1" : "0"); aplicarOrientacion(); };
$("ajuste").onclick = () => $("dlg-ajuste").showModal();

function aviso(txt) { $("aviso").textContent = txt || ""; $("aviso").hidden = !txt; }

if (!sala) {
  aviso("Abre esta página escaneando el QR del ecógrafo.");
} else {
  const enlace = unirse(sala);
  enlace.alCambiar(ok => { if (!ok) aviso("Conectando con el ecógrafo…"); else if (!ultimo) aviso("Conectado"); });
  enlace.alRecibir(msg => {
    if (msg.t === "estado") { ultimo = msg; pintar(enlace); }
    else if (msg.t === "img") {
      imgs.set(msg.nombre, URL.createObjectURL(new Blob([msg.buf], { type: "image/jpeg" })));
      if (ultimo) pintar(enlace);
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

function pintar(enlace) {
  const m = ultimo;
  if (!m.colocada) {
    $("marco").hidden = true;
    aviso("");
    return;
  }
  const faltan = [m.eco, m.dibujo].filter(n => n && !imgs.has(n));
  faltan.filter(n => !pedidas.has(n)).forEach(nombre => { pedidas.add(nombre); enlace.enviar({ t: "pide", nombre }); setTimeout(() => pedidas.delete(nombre), 5000); });
  if (faltan.length) { aviso("Recibiendo imagen…"); return; }
  aviso("");
  const eco = imgs.get(m.eco) || imgs.get(m.dibujo);
  const dib = imgs.get(m.dibujo) || eco;
  const v = !m.eco ? "dibujo" : !m.dibujo ? "eco" : m.vista;
  $("s-eco").src = eco;
  $("s-dibujo").src = dib;
  $("s-dibujo").style.opacity = v === "dibujo" ? 1 : v === "superponer" ? m.alfa : 0;
  $("marco").hidden = false;
}
