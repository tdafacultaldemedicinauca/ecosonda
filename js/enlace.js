// Enlace tablet ↔ móvil con PeerJS (WebRTC). La tablet es la «sala»; el móvil se une con su código.
const PREFIJO = "ecosonda-v1-";

function codigoNuevo() {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), b => letras[b % letras.length]).join("");
}

/**
 * Tablet: abre una sala estable (se guarda en localStorage).
 * @returns {{codigo:string, enviar:(msg)=>void, alRecibir:(fn)=>void, alCambiar:(fn)=>void, conectados:()=>number}}
 */
export function crearSala() {
  let codigo = localStorage.getItem("ecosonda.sala");
  if (!codigo) { codigo = codigoNuevo(); localStorage.setItem("ecosonda.sala", codigo); }
  const conexiones = new Set();
  let recibir = () => {}, cambiar = () => {};
  let peer;

  function arrancar() {
    peer = new Peer(PREFIJO + codigo, { debug: 1 });
    peer.on("connection", c => {
      c.on("open", () => { conexiones.add(c); cambiar(conexiones.size); });
      c.on("data", d => recibir(d, c));
      const fuera = () => { conexiones.delete(c); cambiar(conexiones.size); };
      c.on("close", fuera); c.on("error", fuera);
    });
    peer.on("disconnected", () => setTimeout(() => !peer.destroyed && peer.reconnect(), 2000));
    peer.on("error", e => {
      if (e.type === "unavailable-id") {           // otra pestaña tiene la sala: código nuevo
        codigo = codigoNuevo(); localStorage.setItem("ecosonda.sala", codigo);
        peer.destroy(); arrancar(); cambiar(conexiones.size, codigo);
      } else if (["network", "server-error", "socket-error", "socket-closed"].includes(e.type)) {
        setTimeout(() => { if (peer.disconnected && !peer.destroyed) peer.reconnect(); }, 3000);
      }
    });
  }
  arrancar();

  return {
    get codigo() { return codigo; },
    enviar(msg, solo) { for (const c of solo ? [solo] : conexiones) if (c.open) c.send(msg); },
    alRecibir(fn) { recibir = fn; },
    alCambiar(fn) { cambiar = fn; },
    conectados: () => conexiones.size,
  };
}

/**
 * Móvil: se une a la sala y reintenta solo si se corta.
 * @returns {{enviar:(msg)=>void, alRecibir:(fn)=>void, alCambiar:(fn)=>void}}
 */
export function unirse(codigo) {
  let recibir = () => {}, cambiar = () => {};
  let conn = null, peer = null, reintento = null;

  function conectar() {
    clearTimeout(reintento);
    if (!peer || peer.destroyed) {
      peer = new Peer({ debug: 1 });
      peer.on("open", abrirConexion);
      peer.on("error", e => { cambiar(false, e.type); programar(); });
      peer.on("disconnected", () => !peer.destroyed && peer.reconnect());
    } else if (peer.open) abrirConexion();
  }
  function abrirConexion() {
    if (conn) try { conn.close(); } catch {}
    conn = peer.connect(PREFIJO + codigo, { reliable: true });
    conn.on("open", () => { cambiar(true); conn.send({ t: "hola" }); });
    conn.on("data", d => recibir(d));
    conn.on("close", () => { cambiar(false); programar(); });
    conn.on("error", () => { cambiar(false); programar(); });
  }
  function programar() { clearTimeout(reintento); reintento = setTimeout(conectar, 3000); }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !(conn && conn.open)) conectar();
  });
  conectar();
  return {
    enviar(msg) { if (conn && conn.open) conn.send(msg); },
    alRecibir(fn) { recibir = fn; },
    alCambiar(fn) { cambiar = fn; },
  };
}

/** Mantener la pantalla encendida (si el navegador lo permite). */
export async function pantallaEncendida() {
  try {
    if (!("wakeLock" in navigator)) return;
    let lock = await navigator.wakeLock.request("screen");
    document.addEventListener("visibilitychange", async () => {
      if (document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen").catch(() => lock);
    });
  } catch {}
}
