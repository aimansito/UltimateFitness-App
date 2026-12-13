# Vídeos con Remotion + Three.js (11 a 15)

Tercera tanda de vídeos de resolución de problemas. Se montan con **Remotion** (vídeo hecho con
React, fotograma a fotograma) y **Three.js** (`@remotion/three`) para los objetos 3D: mancuerna,
batido, cápsula, báscula, plato y la moneda con el logo del cierre.

El resultado va al mismo sitio que el resto: `../contenido/para-publicar/videos/<id>/`.

```bash
npm install
node preparar.mjs                     # voz + datos + render de todos
node preparar.mjs 13-creatina         # solo uno
node preparar.mjs --datos             # solo voz y tiempos (para el estudio)
npm run estudio                       # previsualizar y retocar en el navegador
node fotogramas.mjs 14-no-pierdo-grasa:2,15,30   # hoja de fotogramas en build/
```

- Textos y planos: `guion.mjs`. Escenas: `src/escenas.jsx`. 3D: `src/tres.jsx`. Composición: `src/Video.jsx`.
- Voz: la de ElevenLabs va en `fuentes/<id>.mp3` (una frase por línea de `guion.txt`); sin ella se usa la
  voz de Windows. La alineación de frases y subtítulos es la misma que en `../contenido` (`lib/tiempo.mjs`).
- El metraje de fondo se reutiliza de `../contenido/build/fondo-*.mp4`.
- Licencia de Remotion: gratis para particulares y empresas de hasta 3 personas.

## Ritmo rápido y clips propios

- `ritmo: 'rapido'` en un vídeo: voz más rápida, subtítulos de 1-2 palabras, golpe de zoom + destello + temblor en cada corte y whoosh (sonidos generados en `build/sfx-*.wav`). Pensado para 15-20 s.
- `fondo: 'propio'` usa `../contenido/build/fondo-propio.mp4`, un montaje de cortes de 0,8 s de `rutinas/fullbody.mp4` y `pierna/piernaoriginal.mp4` (1080×1920, sin audio). `fondoOpacidad` sube la visibilidad del metraje (por defecto 0.55).
- Capturas de crear plato y perfil: `node ../contenido/lib/capturas-funciones.mjs` (necesita Vite en 5173 y la API en 8000).
- El cierre (`cta`) acepta `titulo: ['línea 1', 'línea 2']` en lugar de «Pruébala gratis».
