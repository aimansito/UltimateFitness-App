# SPEC · «Rutina y dieta gratis» (tutorial de la app en el móvil)

GOAL:    quien no puede pagarse un entrenador ve en 45 s que la app le hace rutina y dieta gratis a su medida, que puede cambiarla a su gusto y que le dice cuándo subir peso; acaba yendo al enlace de la bio.
OUTPUT:  HyperFrames, 1080 x 1920, 30 fps, vertical para TikTok / Reels / Shorts.
TIME:    45.9 s x 30 = 1377 cuadros. Voz en off de ElevenLabs (Lucio Belasco, 44.51 s) en assets/audio/voz.wav, +5 dB y limitador: -17.8 LUFS, pico -1.8 dBFS. Sin música (se añade un sonido en tendencia al publicar, bajo).
LOOK:    suelo #0a0a0a (el de la app y los posts de la marca) con una mancha dorada al 9 % detrás del móvil; tinta #ffffff; acento #CC941A solo en la palabra clave de cada frase y en la etiqueta del paso.
         Titulares Anton 96-120 px, mayúsculas, interlineado 0.98, alineados a la izquierda en x=120. Etiqueta Audiowide 30 px, tracking 0.3 em, dorado.
         Subtítulo Inter 700 42 px, #e8e8e8, máx. 768 px de ancho (zona segura 120-888).
         Medio: la UI real de la app grabada en un móvil (pantalla 572 x 1288 con barra de estado e isla), cuerpo de móvil grafito con borde de 2 px #3a3a3a y sombra 0 40 120 negra al 80 %.
OBJECTS: un móvil reconocible (cuerpo, bisel de 14 px, isla, hora 9:41, batería) con la grabación real de la app dentro; el logo UF de la marca solo en el cierre.
MOTION:  entradas expo.out 0.18-0.5 s; salidas power2.in 0.15 s (blur 8 px y fundido); punch-in del móvil power2.inOut 0.45 s a escala 1.10-1.14 desde arriba; palabras del gancho cada 0.07 s con blur 6 -> 0.
SHOTS:   (todo alineado con la voz: cada texto entra 0.1 s antes de decirse; cada tramo de grabación cae en la frase que lo nombra, con las marcas de assets/grabaciones/*.marcas.json)
  0.00-4.90  gancho: «¿QUIERES RUTINA Y DIETA GRATIS?» ya en pantalla en el cuadro 0 (miniatura); móvil con el plan generado (dieta 2.788 kcal). 2.05 s: «Hechas para ti, / SIN PAGAR UN ENTRENADOR».
  4.90-14.60 paso 1 «Cuéntale cómo eres»: datos a 1.94x, objetivo/entreno/alimentación a 2.84x; subtítulos peso/altura/edad (7.78) -> objetivo, días y tiempo (10.1) -> cómo comes (13.1).
  14.60-23.80 paso 2 «Genera tu plan»: toque en Generar a 1.18x («Toca Generar» 15.82); plan listo a las 17.1, punch-in en calorías 17.2-20.95; dieta 19.8; rutina 21.55.
  23.80-32.75 paso 3 «Cámbialo a tu gusto»: otro reparto a 1.14x (aviso «Rutina cambiada»); 28.7 sustituir un ejercicio a 2.47x, elige a las 31.0, «Cambiado por Flexiones» 32.34.
  32.75-40.15 paso 4 «Apunta y mejora»: registrar series a 1.32x; 36.0 entrenador inteligente «Toca subir a 65 kg» (punch-in 35.95-37.75) a 1.91x; gráfica «Tu evolución» 38.0. Salida del móvil 39.79.
  40.15-45.90 cierre: logo UF, «TU RUTINA Y TU DIETA» palabra a palabra con la voz (40.25), «GRATIS, A TU MEDIDA» 41.35, botón «Enlace en la bio» 43.3, @ultimatefitness.utf 43.6; 1.4 s de cola tras la voz.
BANNED:  la palabra «IA»; prometer lo que la app no hace (no hay cambio de platos en la dieta); el nombre «Strava»; glow, partículas, degradados morados; todo centrado; todo entrando con fundido y subida; texto que se mueve mientras se lee; el logo en una esquina; «click rings» decorativos (el punto de toque es el de «mostrar toques» del móvil, parte de la grabación).
QA:      0.0 (miniatura con gancho legible), 2.6, 6.5, 10.5, 16.5, 19.5, 25.4, 31.8, 36.8, 39.5, 42.5; cada texto dentro de la zona segura; cada frase el tiempo de lectura (0.5 s + 0.3 s por palabra).
