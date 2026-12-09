# EcoSonda · mandos del ecógrafo y presentación (09-12-2026)

## Por qué
Santi quiere que la tablet se parezca a un ecógrafo de verdad (referencia de estilo: maqueta de Gemini en ~/Downloads/Gemini_Generated_Image.jpeg) y poder **simular ganancia y profundidad**. Al abrir la app, presentación con el logo de la Facultad de Medicina (UCA), bienvenida a la asignatura T.D.A. y profesorado.

## Decidido (aprobado por Santi el 09-12)
- Solo mandos que funcionan con imágenes fijas del Hofer: Ganancia, Profundidad, Foco, Zoom, TGC (8 franjas), Congelar, Medir (calibradores, mm). Nada de Color/PW/4D/volumen.
- La maqueta de Gemini no se usa como imagen: se copia el estilo con HTML/CSS.
- El móvil (sonda) muestra la eco con los mismos ajustes.

## Calls de Claude
- Profundidad nativa de las ecos del Hofer: **10 cm** a toda la altura (medido en la fig. 19-2b, 37,5 px/cm; el resto no trae escala legible y tiene el mismo formato).
- Motor en `js/motor.js` compartido por tablet y móvil (canvas 700×560): niveles automáticos del escaneo (fondo a negro), ganancia y TGC multiplicativas en dB, foco = mezcla nítida/borrosa según distancia al foco, por debajo de 10 cm moteado sintético que se atenúa, granulado en vivo (~20 fps) que se para al congelar.
- El dibujo sigue la misma geometría que la eco para que «Superponer» siga cuadrando.
- Ajustes persistentes entre pasos (localStorage) y botón «Reiniciar».
- Presentación en `js/presentacion.js`: una vez por sesión, se quita tocando o a los ~6 s; también en el móvil, más corta.
- Profesorado: ficha oficial 2026-27 (asignaturas.uca.es/2026-27/20105065).
