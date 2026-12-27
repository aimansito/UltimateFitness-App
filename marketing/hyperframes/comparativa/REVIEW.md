# REVIEW: comparativa

Render: `renders/comparativa.mp4`. Formato 1080×1920, 30 fps, 31,8 s, 15 MB, con la voz de ElevenLabs. Copia en `contenido/para-publicar/videos/comparativa/video.mp4`, junto a `descripcion.txt`.

## Decisiones creativas

- Estilo tomado de `para-publicar/videos/videopadel.mp4`:
  - muñecos 3D sin cara y cámara alta;
  - dos personajes comparados;
  - datos medidos dentro de la escena: el rastro en el suelo y los números junto al muñeco;
  - subtítulos cortos arriba, con la palabra clave en color;
  - barras finales que comparan lo medido.
- Marca propia, sin nada de la referencia:
  - suelo negro con la línea central dorada;
  - pared con el logo UF y vallas "ULTIMATE FITNESS".
- Los dos muñecos: el blanco ("SIN PLAN") y el dorado ("CON LA APP"). Las tarjetas que salen son capturas reales:
  - la rutina del día ("Torso A");
  - la sugerencia "Sube peso" de 62,5 a 65 kg.
- El ejercicio es press de banca, para que coincida con la captura real de "Sube peso".

## Voz y sincronía

- La voz es `assets/audio/voz.mp3`, de ElevenLabs (voz "Lucio Belasco"). Dura 30,6 s y suena con `data-volume` 1,26.
- Los tiempos de cada frase salen de la voz, transcrita con faster-whisper con marcas por palabra.
- La escena 3D se diseñó con otros tiempos. `RITMO` en `assets/escena.js` traduce el segundo del vídeo al segundo de la animación, así cada momento cae con su frase:
  - el reloj llega a 12 min con "doce minutos";
  - la tarjeta de la rutina sale con "abres tu rutina";
  - la semana 4 cambia con "cada semana" y la semana 8 con "cinco kilos más";
  - la tarjeta "Sube peso" sale con "te dice cuándo subir".
- Las repeticiones del press van a tiempo real (`tReal`), así el ritmo es constante.
- Los subtítulos empiezan con cada frase de la voz (`compositions/subtitulos.html`). El cierre muestra cada línea cuando la voz la dice.

## Qué se ha comprobado

- `check`: ok, sin errores.
- Snapshots revisados en cada frase y en los cortes. El render se revisó con una hoja de un fotograma por segundo.
- Audio medido, no escuchado:
  - -17,8 LUFS integrados y pico real de -1 dBTP, sin saturación;
  - la voz empieza en el segundo 0 y acaba a los 30,3 s;
  - el vídeo se mantiene en el cierre hasta los 31,8 s.

## Plano más flojo

- El momento del móvil: el dorado está de espaldas y no se le ve el móvil en la mano. La tarjeta real lo explica.
- La tarjeta "Sube peso" baja hasta y≈1335 durante 1,4 s, por debajo de la zona segura (1248).

## Avisos que se dejan a propósito

- `canvas_content_at_edge`: la escena 3D ocupa todo el encuadre a propósito.
- `nested_structure_needs_subcomposition`: las etiquetas de los muñecos están en la raíz para que `assets/escena.js` las coloque.
- `outside_safe_zone` del "?" a 5,3 s: está junto al muñeco, en el borde derecho de la zona segura de TikTok, durante la panorámica.

## Para editar

- Tiempos de la escena y de la cámara: `RITMO`, `T` y `CAM` en `assets/escena.js`.
- Frases: `compositions/subtitulos.html`.
- Barras: `compositions/barras.html`.
