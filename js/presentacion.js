// Presentación al abrir la app: logo de la Facultad, bienvenida a la asignatura y profesorado.
// Se muestra una vez por sesión; se quita tocando la pantalla o sola al cabo de unos segundos.

export const PROFESORADO = [   // elegidos por Santi (09-12-2026)
  "José Arturo Prada Oliveira",
  "Alfredo Luis Díaz Gómez",
  "José Carlos García Ortiz",
];

// Santi pidió el 09-12-2026 no mostrar los nombres «por el momento»: poner true para que vuelvan
export const MOSTRAR_PROFESORADO = false;

export function presentacion({ segundos = 9, breve = false } = {}) {
  if (sessionStorage.getItem("ecosonda.presentada")) return;
  sessionStorage.setItem("ecosonda.presentada", "1");
  const el = document.createElement("div");
  el.className = "presentacion" + (breve ? " breve" : "");
  el.innerHTML = `
    <div class="pres-tarjeta">
      <img class="pres-logo" src="img/facmed-blanco.png" alt="Universidad de Cádiz · Facultad de Medicina">
      <div class="pres-asig">Técnicas de Diagnóstico Anatómicas · Grado en Medicina</div>
      <div class="pres-app"><img src="img/icono-app.png" alt=""><div><h1 class="pres-titulo">Eco <span>uca</span></h1><div class="pres-sub">Simulador de ecografía</div></div></div>
      <p class="pres-bienvenida"><b>Bienvenido/a a Técnicas de Diagnóstico Anatómicas (T.D.A.)</b>,
        asignatura del Grado en Medicina de la Universidad de Cádiz.<br>
        En Eco uca el móvil hace de sonda y la tablet de ecógrafo: coloca la sonda como indica la guía,
        ajusta la ganancia y la profundidad, y aprende a reconocer cada corte.</p>
      ${breve || !MOSTRAR_PROFESORADO ? "" : `<div class="pres-prof">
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
