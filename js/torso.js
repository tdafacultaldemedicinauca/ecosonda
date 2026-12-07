// Torso esquemático (visto de frente: la derecha del paciente queda a la izquierda) con la sonda.
// Coordenadas del viewBox 0 0 200 300: xifoides (100,70), ombligo (100,170), pubis (100,262).
export function torsoSVG(sonda) {
  const s = sonda
    ? `<g transform="translate(${sonda.x} ${sonda.y}) rotate(${sonda.angulo})">
         <rect x="-7" y="-26" width="14" height="52" rx="4" fill="#ffb020" stroke="#fff" stroke-width="1.5"/>
         <circle cx="0" cy="-20" r="3.2" fill="#e5004f"/>
       </g>`
    : `<text x="100" y="292" text-anchor="middle" font-size="11" fill="#9aa">posición: ver pictograma de la eco</text>`;
  return `<svg viewBox="0 0 200 300" class="torso" aria-label="Posición de la sonda">
    <path d="M40 20 C60 40 80 30 100 55 C120 30 140 40 160 20" fill="none" stroke="#7fd" stroke-width="3"/>
    <path d="M38 40 C30 110 48 160 44 200 C40 240 50 270 56 290" fill="none" stroke="#7fd" stroke-width="3"/>
    <path d="M162 40 C170 110 152 160 156 200 C160 240 150 270 144 290" fill="none" stroke="#7fd" stroke-width="3"/>
    <path d="M70 100 C85 120 115 120 130 100" fill="none" stroke="#7fd" stroke-width="1.5" opacity=".5"/>
    <path d="M100 55 L100 75" stroke="#7fd" stroke-width="2" opacity=".6"/>
    <path d="M94 164 L106 176 M106 164 L94 176" stroke="#7fd" stroke-width="3"/>
    <path d="M70 232 L100 262 L130 232 M100 262 L100 290" fill="none" stroke="#7fd" stroke-width="3"/>
    <text x="16" y="150" font-size="10" fill="#9aa" transform="rotate(-90 16 150)">DERECHA</text>
    <text x="188" y="150" font-size="10" fill="#9aa" transform="rotate(90 188 150)">IZQUIERDA</text>
    ${s}
  </svg>`;
}
