// Presentación al abrir la app: logo de la Facultad, bienvenida a la asignatura y profesorado.
// Se muestra una vez por sesión; se quita tocando la pantalla o sola al cabo de unos segundos.

const PROFESORADO = [   // ficha oficial 2026-27, asignaturas.uca.es/2026-27/20105065
  "José Arturo Prada Oliveira",
  "Antonio Ribelles García",
  "José Carlos García Ortiz",
  "Alfredo Luis Díaz Gómez",
  "María Cristina García Villar",
  "María de la Paz Gómez Molinero",
  "Macarena Sánchez-Carpintero de la Vega",
];

export function presentacion({ segundos = 9, breve = false } = {}) {
  if (sessionStorage.getItem("ecosonda.presentada")) return;
  sessionStorage.setItem("ecosonda.presentada", "1");
  const el = document.createElement("div");
  el.className = "presentacion" + (breve ? " breve" : "");
  el.innerHTML = `
    <div class="pres-tarjeta">
      <img class="pres-logo" src="img/facmed.png" alt="Universidad de Cádiz · Facultad de Medicina">
      <div class="pres-asig">Técnicas de Diagnóstico Anatómicas · Grado en Medicina</div>
      <h1 class="pres-titulo">Eco<span>Sonda</span></h1>
      <p class="pres-bienvenida"><b>Bienvenido/a a Técnicas de Diagnóstico Anatómicas (T.D.A.)</b>,
        asignatura del Grado en Medicina de la Universidad de Cádiz.<br>
        En EcoSonda el móvil hace de sonda y la tablet de ecógrafo: coloca la sonda como indica la guía,
        ajusta la ganancia y la profundidad, y aprende a reconocer cada corte.</p>
      ${breve ? "" : `<div class="pres-prof">
        <div class="pres-et">Profesorado</div>
        <ul>${PROFESORADO.map(n => `<li>${n}</li>`).join("")}</ul>
      </div>`}
      <div class="pres-pie">Toca para empezar</div>
    </div>`;
  document.body.appendChild(el);
  let fuera = false;
  const cerrar = () => {
    if (fuera) return; fuera = true;
    el.classList.add("fuera");
    setTimeout(() => el.remove(), 600);
  };
  el.addEventListener("pointerup", cerrar);
  setTimeout(cerrar, segundos * 1000);
}
