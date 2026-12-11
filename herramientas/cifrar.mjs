// Cifra paquetes/hofer.zip → contenido/hofer.ecs con el código de clase.
// Uso: node cifrar.mjs "<código de clase>" [archivo de salida, por defecto hofer.ecs]
// Cada código de clase tiene su copia: hofer.ecs (el primero) y hofer-2.ecs («tdamedicinauca», 11-12-2026).
// Al cambiar el paquete hay que volver a cifrar TODAS las copias, cada una con su código.
// Formato: "ECS1" | sal (16) | iv (12) | AES-GCM(zip). Clave: PBKDF2-SHA256, 250000 iteraciones.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { webcrypto as crypto } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const codigo = process.argv[2];
const nombre = process.argv[3] || "hofer.ecs";
if (!codigo) { console.error("Falta el código de clase"); process.exit(1); }

export async function derivar(codigo, sal) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(codigo.trim().toLowerCase()), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: sal, iterations: 250000, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

const zip = await readFile(path.join(raiz, "paquetes", "hofer.zip"));
const sal = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const clave = await derivar(codigo, sal);
const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, clave, zip));
const salida = new Uint8Array(4 + 16 + 12 + cifrado.length);
salida.set(new TextEncoder().encode("ECS1"), 0); salida.set(sal, 4); salida.set(iv, 20); salida.set(cifrado, 32);
await mkdir(path.join(raiz, "contenido"), { recursive: true });
await writeFile(path.join(raiz, "contenido", nombre), salida);
await writeFile(path.join(raiz, "contenido", "version.txt"), new Date().toISOString() + "\n");
// comprobación: descifrar de nuevo
const clave2 = await derivar(codigo, sal);
const vuelta = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, clave2, cifrado));
console.log("contenido/" + nombre, Math.round(salida.length / 1024), "KB; verificación:", vuelta.length === zip.length ? "OK" : "FALLO");
