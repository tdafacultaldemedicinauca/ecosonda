// Torso esquemático al estilo de los pictogramas del Hofer, visto de frente
// (la derecha del paciente queda a la IZQUIERDA del dibujo).
// Referencias del viewBox 0 0 200 320:
//   pico del reborde costal (xifoides) (100,70) · ombligo «×» (100,170) · unión de la «Y» inguinal (100,246)
//   flancos a x = 20 y x = 180.
// sonda = { p1:[x,y], p2:[x,y], marca:"p1"|"p2"|null }  (extremos medidos sobre el pictograma del libro)
export function torsoSVG(sonda, picto) {
  let s = "";
  if (sonda && sonda.p1) {
    const [x1, y1] = sonda.p1, [x2, y2] = sonda.p2;
    const ang = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
    const largo = Math.hypot(x2 - x1, y2 - y1);
    const marca = sonda.marca === "p1" ? 0 : sonda.marca === "p2" ? largo : null;
    s = `<g transform="translate(${x1} ${y1}) rotate(${ang})">
        <rect x="-3" y="-6" width="${largo + 6}" height="12" rx="3" fill="#ffb020" stroke="#fff" stroke-width="1.5"/>
        ${marca !== null ? `<rect x="${marca - 6}" y="-11" width="12" height="22" rx="2" fill="#e5004f" stroke="#fff" stroke-width="1"/>` : ""}
      </g>`;
  } else {
    s = `<text x="100" y="312" text-anchor="middle" font-size="11" fill="#9aa">posición: ver pictograma de la eco</text>`;
  }
  const libro = picto
    ? `<figure class="picto-libro"><img src="${picto}" alt="Pictograma original del libro"><figcaption>pictograma del libro</figcaption></figure>`
    : "";
  return `<div class="torso-caja"><svg viewBox="0 0 200 320" class="torso" aria-label="Posición de la sonda">
    <g fill="none" stroke="#7fd" stroke-width="3.2" stroke-linecap="round">
      <path d="M20 32 C14 70 24 110 30 150 C34 185 26 230 18 300"/>
      <path d="M180 32 C186 70 176 110 170 150 C166 185 174 230 182 300"/>
      <path d="M34 108 C55 98 80 74 96 68 L100 74 L104 68 C120 74 145 98 166 108"/>
      <path d="M92 162 L108 178 M108 162 L92 178"/>
      <path d="M64 222 C80 226 94 236 100 246 C106 236 120 226 136 222 M100 246 L100 298"/>
    </g>
    <text x="8" y="200" font-size="10" fill="#9aa" transform="rotate(-90 8 200)">DCHA. PACIENTE</text>
    <text x="194" y="120" font-size="10" fill="#9aa" transform="rotate(90 194 120)">IZDA. PACIENTE</text>
    ${s}
  </svg>${libro}</div>`;
}
