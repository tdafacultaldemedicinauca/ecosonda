// Paquete de contenido: descarga cifrada, descifrado con el código de clase, caché en IndexedDB.
const BD = "ecosonda", ALMACEN = "paquetes", CLAVE = "hofer";

function abrirBD() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(BD, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}
async function bd(modo, fn) {
  const db = await abrirBD();
  return new Promise((ok, mal) => {
    const tx = db.transaction(ALMACEN, modo);
    const r = fn(tx.objectStore(ALMACEN));
    tx.oncomplete = () => ok(r && r.result);
    tx.onerror = () => mal(tx.error);
  });
}

async function derivar(codigo, sal) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(codigo.trim().toLowerCase()), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: sal, iterations: 250000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
}

// Una copia del paquete por cada código de clase válido (el mismo contenido, cifrado con otro código).
const COPIAS = ["contenido/hofer.ecs", "contenido/hofer-2.ecs"];

/** Prueba el código con cada copia del paquete. Lanza Error("codigo") si no vale con ninguna. */
export async function descargar(codigo) {
  for (const url of COPIAS) {
    try { return await descargarDe(codigo, url); }
    catch (e) { if (e.message !== "codigo") throw e; }
  }
  throw new Error("codigo");
}

async function descargarDe(codigo, url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error("No se pudo descargar el paquete (" + r.status + ")");
  const b = new Uint8Array(await r.arrayBuffer());
  if (new TextDecoder().decode(b.slice(0, 4)) !== "ECS1") throw new Error("Paquete no válido");
  const clave = await derivar(codigo, b.slice(4, 20));
  let zip;
  try {
    zip = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(20, 32) }, clave, b.slice(32));
  } catch { throw new Error("codigo"); }
  await bd("readwrite", s => s.put(zip, CLAVE));
  localStorage.setItem("ecosonda.codigo", codigo.trim());
  const v = await versionRemota();
  if (v) localStorage.setItem("ecosonda.version", v);
  return abrirZip(zip);
}

/** Paquete guardado en el navegador, o null. */
export async function guardado() {
  const zip = await bd("readonly", s => s.get(CLAVE));
  return zip ? abrirZip(zip) : null;
}

async function versionRemota() {
  try { const r = await fetch("contenido/version.txt", { cache: "no-cache" }); return r.ok ? (await r.text()).trim() : null; }
  catch { return null; }
}

/**
 * Paquete listo para usar: si hay versión nueva en la web y el código está guardado, la descarga sola.
 * Devuelve null si hay que pedir el código (primera vez, o instalación antigua sin código guardado).
 */
export async function paqueteAlDia() {
  const cod = codigoGuardado();
  if (!cod) return null;
  const v = await versionRemota();
  if (v && v !== localStorage.getItem("ecosonda.version")) {
    try { return await descargar(cod); } catch (e) { console.warn("No se pudo actualizar el paquete", e); }
  }
  return guardado();
}

/** Código de clase con el que se descargó el paquete en este aparato (o null). */
export const codigoGuardado = () => localStorage.getItem("ecosonda.codigo");

export async function borrar() { localStorage.removeItem("ecosonda.codigo"); await bd("readwrite", s => s.delete(CLAVE)); }

async function abrirZip(buf) {
  const zip = await JSZip.loadAsync(buf);
  const datos = JSON.parse(await zip.file("lecciones.json").async("string"));
  const cache = new Map(), urls = new Map();
  return {
    ...datos,
    /** ArrayBuffer de una imagen del paquete */
    async bytes(nombre) {
      if (!cache.has(nombre)) cache.set(nombre, await zip.file(nombre).async("arraybuffer"));
      return cache.get(nombre);
    },
    async url(nombre) {
      if (!urls.has(nombre)) urls.set(nombre, URL.createObjectURL(new Blob([await this.bytes(nombre)], { type: "image/jpeg" })));
      return urls.get(nombre);
    },
  };
}
