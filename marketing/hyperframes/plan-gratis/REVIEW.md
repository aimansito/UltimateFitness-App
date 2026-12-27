# REVIEW · plan-gratis

## Decisiones
- Historia única (la pidió la persona): gancho «¿Quieres rutina y dieta gratis? / Hechas para ti, sin pagar un entrenador» -> 4 pasos con la app real -> cierre con enlace en la bio.
- Todo lo que sale en pantalla es la app de verdad, grabada en un móvil de 390x844 @3x con `marketing/contenido/lib/grabar-plan.mjs` (cuenta de prueba de Sara; el plan de prueba se borró después). El punto blanco es el «mostrar toques» del móvil.
- Solo se promete lo que hace la app: plan automático gratis (kcal, macros, dieta de 7 días, rutina por días), «Usar este» para otro reparto, «Sustituir» un ejercicio por otro del mismo grupo, entrenador inteligente que dice cuándo subir peso y la gráfica «Tu evolución». No se dice «IA» ni se promete cambiar platos de la dieta.
- Arreglo en la app para poder grabarlo: el CORS del backend no permitía PATCH (sustituir ejercicio fallaba en el navegador). Añadido PATCH en `backend/config/packages/nelmio_cors.yaml`.

## Voz (27-12-2026)
- La voz la generó la persona en ElevenLabs (Lucio Belasco) con el guion del vídeo; transcrita con faster-whisper para sacar el tiempo de cada frase.
- Venía a -22.6 LUFS con pico -3.2: +5 dB y limitador a 0.8 -> `assets/audio/voz.wav` a -17.8 LUFS, pico -1.8 (igual que la comparativa). `data-volume` 1.
- Tramos reajustados a la voz: los textos de cada paso entran con su frase y las grabaciones se partieron en clips con su propia velocidad para que cada pantalla salga cuando la voz la nombra.

## Medido / visto
- `hyperframes check`: ok, sin avisos (el «line_unread» de «O cambia el ejercicio…» se arregló alargándolo a 2.25 s).
- Fotogramas revisados con voz: 0.5, 3.2, 8.6, 11.6, 13.8, 16.3, 18.6, 20.6, 22.6, 27.9, 30.2, 32.5, 34.6, 37, 39, 41.7, 44.2, 45.65. Gancho legible en el cuadro 0 (miniatura), textos dentro de la zona segura, cada subtítulo coincide con lo que pasa en el móvil.

## Sonido
- Voz en off (arriba). Sin música en el archivo: al publicar se añade un sonido en tendencia desde TikTok/Instagram, bajo para no tapar la voz.

## Lo más flojo
- Paso 3: «Cambiado por Flexiones» se ve solo ~0.4 s antes del paso 4; la voz no deja más hueco.
- Paso 1: el tramo objetivo/entreno va a 2.84x porque la voz lo cuenta en 3 s.

## Avisos que se quedan
- Ninguno (solo «info» del punch-in, que saca el móvil del lienzo a propósito).
