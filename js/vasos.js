// Vasos de cada figura para el Doppler color simulado.
// Coordenadas en fracciones del DIBUJO del Hofer (0-1). Cada vaso con «linea» lleva su eje en el SENTIDO DEL FLUJO
// (de donde viene la sangre a donde va). Los cortados de través llevan «punto» y «perp» (+1 rojo / −1 azul):
// el flujo atraviesa el plano y su color depende de la inclinación de la sonda; se supone la habitual.
// En los cortes sagitales del Hofer lo craneal queda a la izquierda: la aorta fluye hacia la derecha, la cava hacia la izquierda.
// Marcado a mano sobre los dibujos el 09-12-2026.
export const VASOS = {
  "img/19-2_eco.jpg": [
    { cod: 15, tipo: "a", linea: [[0.2, 0.98], [0.35, 0.9], [0.5, 0.78], [0.62, 0.68], [0.8, 0.55], [0.97, 0.45]] },
    { cod: 32, tipo: "a", linea: [[0.54, 0.68], [0.565, 0.6], [0.58, 0.51]] },
    { cod: 17, tipo: "a", linea: [[0.64, 0.6], [0.72, 0.47], [0.82, 0.34]] },
    { cod: 23, tipo: "v", linea: [[0.76, 0.34], [0.69, 0.43], [0.62, 0.52]] },
    { cod: 25, tipo: "v", punto: [0.8, 0.5], perp: -1 },
    { cod: 11, tipo: "v", punto: [0.295, 0.37], perp: 1 },
    { cod: 10, tipo: "v", punto: [0.29, 0.47], perp: -1 },
  ],
  "img/19-3_eco.jpg": [
    { cod: 16, tipo: "v", linea: [[0.98, 0.48], [0.75, 0.62], [0.5, 0.79], [0.25, 0.72], [0.04, 0.58]] },
    { cod: 10, tipo: "v", linea: [[0.39, 0.37], [0.3, 0.45], [0.2, 0.56]] },
    { cod: 11, tipo: "v", punto: [0.5, 0.41], perp: 1 },
    { cod: 11, tipo: "v", punto: [0.69, 0.5], perp: 1 },
    { cod: 11, tipo: "v", punto: [0.68, 0.31], perp: 1 },
    { cod: 18, tipo: "a", punto: [0.67, 0.43], perp: 1 },
    { cod: 24, tipo: "a", punto: [0.74, 0.63], perp: 1 },
  ],
  "img/20-2_eco.jpg": [
    { cod: 21, tipo: "a", linea: [[0.15, 0.29], [0.4, 0.31], [0.6, 0.3], [0.8, 0.24], [0.97, 0.2]] },
    { cod: 22, tipo: "v", linea: [[0.97, 0.38], [0.75, 0.43], [0.5, 0.43], [0.25, 0.39], [0.08, 0.32]] },
    { cod: 22, tipo: "v", linea: [[0.62, 0.77], [0.5, 0.65], [0.36, 0.5]] },
    { cod: 21, tipo: "a", punto: [0.62, 0.6], perp: 1 },
  ],
  "img/20-3_eco.jpg": [
    { cod: 22, tipo: "v", punto: [0.55, 0.67], perp: -1 },
    { cod: 21, tipo: "a", punto: [0.72, 0.73], perp: 1 },
  ],
  "img/21-2_eco.jpg": [
    { cod: 15, tipo: "a", linea: [[0.2, 0.64], [0.35, 0.62], [0.5, 0.57], [0.65, 0.53], [0.8, 0.48]] },
  ],
  "img/21-3_eco.jpg": [
    { cod: 15, tipo: "a", punto: [0.5, 0.66], perp: 1 },
  ],
  "img/22-1_eco.jpg": [
    { cod: 15, tipo: "a", linea: [[0.22, 0.67], [0.4, 0.64], [0.6, 0.6], [0.77, 0.57]] },
  ],
  "img/22-3_eco.jpg": [
    { cod: 21, tipo: "a", linea: [[0.59, 0.6], [0.66, 0.48], [0.74, 0.37], [0.83, 0.26]] },
  ],
  "img/23-1_eco.jpg": [
    { cod: 15, tipo: "a", linea: [[0.15, 0.63], [0.3, 0.53], [0.45, 0.47], [0.65, 0.4], [0.86, 0.33]] },
  ],
  "img/23-2_eco.jpg": [
    { cod: 16, tipo: "v", linea: [[0.9, 0.38], [0.75, 0.43], [0.6, 0.5], [0.4, 0.57], [0.2, 0.6], [0.03, 0.6]] },
    { cod: 10, tipo: "v", linea: [[0.69, 0.24], [0.55, 0.3], [0.4, 0.3], [0.36, 0.37]] },
    { cod: 10, tipo: "v", linea: [[0.96, 0.69], [0.88, 0.65], [0.79, 0.62]] },
  ],
  "img/23-3_eco.jpg": [
    { cod: 21, tipo: "a", linea: [[0.08, 0.22], [0.3, 0.27], [0.5, 0.27], [0.7, 0.21], [0.9, 0.15]] },
    { cod: 22, tipo: "v", linea: [[0.9, 0.28], [0.72, 0.32], [0.56, 0.38]] },
    { cod: 22, tipo: "v", linea: [[0.4, 0.4], [0.22, 0.36], [0.04, 0.3]] },
    { cod: 22, tipo: "v", linea: [[0.23, 0.53], [0.21, 0.45], [0.18, 0.38]] },
  ],
};
