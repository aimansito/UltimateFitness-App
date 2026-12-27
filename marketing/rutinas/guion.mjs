// Datos de los dos vídeos de rutina (Empuje y Tirón). Es lo único que hay que tocar.
//
// Los tiempos `ini` son los cortes del vídeo original (segundos): el montaje respeta el ritmo
// original y solo añade encima la portada, las transiciones, los rótulos y el cierre.
// Músculos de la figura: chest, front-deltoids, back-deltoids, triceps, biceps, forearm,
// trapezius, upper-back, lower-back, abs, obliques, quadriceps, hamstring, gluteal, calves.

export const FORMATO = { ancho: 1080, alto: 1920, fps: 30 };

export const MARCA = { web: 'ultimatefitnessuf.com' };

// App local para la captura de la rutina del cierre
export const APP = { url: 'http://localhost:5173', api: 'http://localhost:8000/api', usuario: 'sara@example.com', clave: 'password123' };

/** Segundos que dura el cierre con la captura de la app */
export const CIERRE = 3.6;

export const VIDEOS = {
  empuje: {
    origen: '../empuje/empujeoriginal.mp4',
    titulo: 'Empuje',
    grupos: ['Pecho', 'Hombro', 'Tríceps'],
    duracion: '1 h 20 min',
    portadaFin: 1.5667,
    ejercicios: [
      { ini: 1.5667, nombre: 'Press inclinado', detalle: 'Multipower o banco', series: '4 × 8', zona: 'Pecho superior', musculos: ['chest'], vista: 'anterior', catalogo: 74 },
      { ini: 3.0, nombre: 'Máquina de pecho', series: '3 × 12', zona: 'Pecho medio-alto', musculos: ['chest'], vista: 'anterior', catalogo: 69 },
      { ini: 4.8333, nombre: 'Máquina de pecho', series: '3 × 12', zona: 'Pecho medio-bajo', musculos: ['chest'], vista: 'anterior', catalogo: 69 },
      { ini: 6.6, nombre: 'Aperturas', series: '3 × 12', zona: 'Todo el pecho', musculos: ['chest'], vista: 'anterior', catalogo: 70 },
      { ini: 8.4, nombre: 'Press militar', series: '3 × 12', zona: 'Hombro', musculos: ['front-deltoids'], vista: 'anterior', catalogo: 99 },
      { ini: 10.2333, nombre: 'Laterales', detalle: 'Máquina y polea', series: '3 × 12', zona: 'Hombro lateral', musculos: ['front-deltoids', 'back-deltoids'], vista: 'anterior', catalogo: 102 },
      // Mismo ejercicio en dos clips: el segundo solo cambia la variante
      { ini: 12.0333, nombre: 'Tríceps', detalle: 'Normal', series: '3 × 10', zona: 'Tríceps', musculos: ['triceps'], vista: 'posterior', catalogo: 115 },
      { ini: 13.8, nombre: 'Tríceps', detalle: 'Unilateral', series: '3 × 10', zona: 'Tríceps', musculos: ['triceps'], vista: 'posterior', continua: true },
    ],
  },
  tiron: {
    origen: '../tiron/tironoriginal.mp4',
    titulo: 'Tirón',
    grupos: ['Espalda', 'Bíceps', 'Trapecio'],
    duracion: '50 min',
    portadaFin: 1.7667,
    ejercicios: [
      { ini: 1.7667, nombre: 'Jalón al pecho', series: '3 × 8', zona: 'Dorsales', musculos: ['upper-back'], vista: 'posterior', catalogo: 10 },
      { ini: 4.4, nombre: 'Remo en T', series: '3 × 8', zona: 'Espalda media', musculos: ['upper-back', 'trapezius'], vista: 'posterior', catalogo: 83 },
      { ini: 6.1667, nombre: 'Jalón unilateral', series: '3 × 10', zona: 'Dorsales', musculos: ['upper-back'], vista: 'posterior', catalogo: 77 },
      { ini: 7.8667, nombre: 'Remo en banco', series: '3 × 10', zona: 'Espalda baja y dorsales', musculos: ['lower-back', 'upper-back'], vista: 'posterior', catalogo: 78 },
      { ini: 9.6667, nombre: 'Bíceps con mancuernas', series: '3 × 10', zona: 'Cabeza larga', musculos: ['biceps'], vista: 'anterior', catalogo: 106 },
      { ini: 11.5333, nombre: 'Bíceps en polea', series: '3 × 12', zona: 'Cabeza corta', musculos: ['biceps'], vista: 'anterior', catalogo: 109 },
      { ini: 13.1333, nombre: 'Bíceps en polea', series: '3 × 12', zona: 'Cabeza corta', musculos: ['biceps'], vista: 'anterior', continua: true },
      { ini: 14.6333, nombre: 'Trapecio', series: '3 × 10', zona: 'Trapecio', musculos: ['trapezius'], vista: 'posterior', catalogo: 101 },
    ],
  },
  // Original unido a partir de los 7 clips de marketing/pierna (ver README)
  pierna: {
    origen: '../pierna/piernaoriginal.mp4',
    titulo: 'Pierna',
    grupos: ['Cuádriceps', 'Femoral', 'Glúteo', 'Gemelo'],
    duracion: '1 h 10 min',
    portadaFin: 1.6,
    ejercicios: [
      { ini: 1.6, nombre: 'Sentadilla hack', series: '4 × 8', zona: 'Cuádriceps', musculos: ['quadriceps'], vista: 'anterior', catalogo: 93 },
      { ini: 5.0, nombre: 'Prensa de pierna', series: '3 × 10', zona: 'Cuádriceps y glúteo', musculos: ['quadriceps', 'adductor'], vista: 'anterior', catalogo: 21 },
      { ini: 9.0, nombre: 'Extensión de cuádriceps', series: '3 × 12', zona: 'Cuádriceps', musculos: ['quadriceps'], vista: 'anterior', catalogo: 88 },
      { ini: 11.8, nombre: 'Peso muerto rumano', detalle: 'Con mancuernas', series: '3 × 10', zona: 'Femoral y glúteo', musculos: ['hamstring', 'gluteal'], vista: 'posterior', catalogo: 168 },
      { ini: 16.4, nombre: 'Curl femoral unilateral', detalle: 'De pie', series: '3 × 12', zona: 'Femoral', musculos: ['hamstring'], vista: 'posterior', catalogo: 169 },
      { ini: 20.2, nombre: 'Patada de glúteo', detalle: 'En máquina', series: '3 × 12', zona: 'Glúteo', musculos: ['gluteal'], vista: 'posterior', catalogo: 172 },
      { ini: 23.1, nombre: 'Gemelos en máquina', series: '4 × 15', zona: 'Gemelo', musculos: ['calves'], vista: 'posterior', catalogo: 91 },
    ],
  },
  // Día completo de tren superior para quien entrena una vez a la semana.
  // fullbody-corto.mp4 = fullbody.mp4 con 2 s por ejercicio (ver README)
  fullbody: {
    origen: 'fuentes/fullbody-corto.mp4',
    titulo: 'Fullbody',
    grupos: ['Espalda', 'Pecho', 'Hombro', 'Brazo'],
    duracion: '1 h 30 min',
    portadaFin: 1.6,
    ejercicios: [
      { ini: 1.6, nombre: 'Dominadas', detalle: 'Con peso', series: '5 × 5', zona: 'Dorsales', musculos: ['upper-back', 'biceps'], vista: 'posterior', catalogo: 4 },
      { ini: 3.6, nombre: 'Remo en T', series: '3 × 8', zona: 'Espalda media', musculos: ['upper-back', 'trapezius'], vista: 'posterior', catalogo: 83 },
      { ini: 5.6, nombre: 'Press inclinado', detalle: 'Multipower', series: '4 × 8', zona: 'Pecho superior', musculos: ['chest', 'front-deltoids'], vista: 'anterior', catalogo: 74 },
      { ini: 7.6, nombre: 'Máquina de pecho', series: '4 × 8', zona: 'Pecho', musculos: ['chest'], vista: 'anterior', catalogo: 69 },
      { ini: 9.6, nombre: 'Elevación lateral', detalle: 'Con mancuernas', series: '3 × 12', zona: 'Hombro lateral', musculos: ['front-deltoids', 'back-deltoids'], vista: 'anterior', catalogo: 12 },
      { ini: 11.6, nombre: 'Elevación lateral', detalle: 'En polea', series: '3 × 12', zona: 'Hombro lateral', musculos: ['front-deltoids', 'back-deltoids'], vista: 'anterior', catalogo: 102 },
      { ini: 13.6, nombre: 'Tríceps en polea', series: '4 × 10', zona: 'Tríceps', musculos: ['triceps'], vista: 'posterior', catalogo: 115 },
      { ini: 15.6, nombre: 'Curl martillo', detalle: 'Con mancuernas', series: '3 × 10', zona: 'Bíceps y braquial', musculos: ['biceps', 'forearm'], vista: 'anterior', catalogo: 14 },
      { ini: 17.6, nombre: 'Fondos', detalle: 'En paralelas', series: '4 × 10', zona: 'Tríceps', musculos: ['triceps', 'chest'], vista: 'posterior', catalogo: 67 },
      { ini: 19.6, nombre: 'Curl predicador', series: '3 × 10', zona: 'Bíceps', musculos: ['biceps'], vista: 'anterior', catalogo: 108 },
    ],
  },
  // espalda-corto.mp4 = 1,8 s de pose + 2 s de cada ejercicio del original de 61 s
  // (contenido/para-publicar/videos/copy_9BEF…mp4), con el audio seguido (ver README)
  espalda: {
    origen: 'fuentes/espalda-corto.mp4',
    titulo: 'Espalda',
    grupos: ['Espalda', 'Bíceps'],
    duracion: '1 h 15 min',
    portadaFin: 1.8,
    ejercicios: [
      { ini: 1.8, nombre: 'Jalón al pecho', detalle: '80 kg', series: '3 × 10', zona: 'Dorsales', musculos: ['upper-back'], vista: 'posterior', catalogo: 10 },
      { ini: 3.8, nombre: 'Remo unilateral', detalle: 'En máquina · 90 kg', series: '3 × 8', zona: 'Espalda media', musculos: ['upper-back', 'trapezius'], vista: 'posterior', catalogo: 78 },
      { ini: 5.8, nombre: 'Jalón unilateral', detalle: '40 kg', series: '3 × 12', zona: 'Dorsales', musculos: ['upper-back'], vista: 'posterior', catalogo: 77 },
      { ini: 7.8, nombre: 'Remo con mancuerna', detalle: '36 kg', series: '3 × 10', zona: 'Dorsal y espalda', musculos: ['upper-back', 'back-deltoids'], vista: 'posterior', catalogo: 9 },
      { ini: 9.8, nombre: 'Remo agarre abierto', detalle: 'Polea baja · 70 kg', series: '3 × 12', zona: 'Espalda baja y media', musculos: ['lower-back', 'upper-back'], vista: 'posterior', catalogo: 79 },
      { ini: 11.8, nombre: 'Pullover en polea', detalle: '30 kg', series: '3 × 12', zona: 'Dorsales', musculos: ['upper-back'], vista: 'posterior', catalogo: 73 },
      { ini: 13.8, nombre: 'Curl de bíceps', detalle: '20 kg por brazo · y martillo', series: '3 × 20', zona: 'Bíceps', musculos: ['biceps', 'forearm'], vista: 'anterior', catalogo: 5 },
    ],
  },
};

// Subtítulos de la voz: cada línea es un bloque en pantalla; [palabra, segundo en que se dice].
// El último número de cada línea es cuándo desaparece el bloque.
const VOZ_ESPALDA = [
  [['¿Qué', 0.0], ['pasa', 0.64], ['chavales?', 0.9], 1.38],
  [['Aquí', 1.38], ['una', 1.5], ['rutina', 1.76], ['seria', 2.22], 2.48],
  [['de', 2.48], ['espalda', 2.74], 3.3],
  [['Comenzamos', 3.34], ['con', 3.78], ['un', 3.94], ['jalón', 4.16], 4.26],
  [['al', 4.26], ['pecho', 4.48], ['en', 4.76], ['máquina', 4.92], 5.08],
  [['ya', 5.08], ['que', 5.32], ['la', 5.52], ['de', 5.62], ['polea', 5.76], 6.04],
  [['estaba', 6.04], ['usada', 6.2], 6.95],
  [['pues', 7.02], ['nada', 7.24], 7.9],
  [['Pasamos', 8.46], ['al', 8.68], ['remo', 8.88], ['unilateral', 9.14], 9.58],
  [['en', 9.58], ['máquina', 9.8], 10.24],
  [['trabajando', 10.24], ['el', 10.9], ['dorsal', 11.12], 11.72],
  [['y', 11.72], ['la', 12.0], ['densidad', 12.1], 13.0],
  [['Pasamos', 13.52], ['a', 13.86], ['un', 14.0], ['jalón', 14.12], 14.46],
  [['unilateral', 14.46], ['en', 14.9], ['polea', 15.18], 15.6],
  [['trabajando', 15.6], ['el', 16.04], ['dorsal', 16.16], 16.78],
  [['apretando', 16.78], ['abajo', 17.18], 18.1],
  [['Pasamos', 18.95], ['a', 19.45], ['remo', 19.59], 19.77],
  [['con', 19.77], ['mancuerna', 19.99], 20.53],
  [['trabajando', 20.53], ['espalda', 21.01], ['baja', 21.29], 22.31],
  [['y', 22.31], ['dorsales', 22.45], 23.1],
  [['Remo', 24.21], ['agarre', 24.51], ['abierto', 24.89], 25.59],
  [['en', 25.59], ['polea', 26.49], ['baja', 26.73], 27.73],
  [['trabajando', 27.73], ['la', 28.19], ['zona', 28.25], ['baja', 28.39], 28.67],
  [['y', 28.67], ['los', 28.79], ['dorsales', 28.93], ['también', 29.15], 29.9],
  [['Para', 30.27], ['finalizar', 30.87], 31.41],
  [['lo', 31.41], ['que', 31.67], ['es', 31.89], 32.23],
  [['un', 32.23], ['pullover', 32.41], 33.5],
  [['así', 33.73], ['para', 33.87], ['finalizar', 34.07], 34.69],
  [['y', 34.69], ['luego', 34.97], ['un', 35.13], ['curl', 35.37], 35.53],
  [['de', 35.53], ['bíceps', 35.75], 36.27],
  [['con', 36.27], ['cabeza', 36.39], ['corta', 36.65], 37.05],
  [['y', 37.05], ['luego', 37.15], ['la', 37.29], ['cabeza', 37.45], ['larga', 37.75], 38.6],
  [['En', 39.71], ['este', 39.73], ['caso', 39.81], 40.07],
  [['es', 40.07], ['solo', 40.19], ['pump', 40.33], 40.85],
  [['así', 40.85], ['que', 40.97], ['lo', 41.15], ['que', 41.25], ['hay', 41.41], 41.65],
  [['dale', 41.65], ['chavales', 41.95], 42.43],
  [['nos', 42.43], ['vemos', 42.53], 43.3],
].map((b) => {
  const palabras = b.slice(0, -1).map(([w, a]) => ({ w, a }));
  palabras.forEach((w, i) => { w.b = palabras[i + 1]?.a ?? b[b.length - 1]; });
  return { a: palabras[0].a, b: b[b.length - 1], palabras };
});

// Mismo entreno con la voz grabada (4 audios de WhatsApp seguidos): cada clip dura lo que se habla
// de ese ejercicio. espalda-voz.mp4 y espalda-voz.m4a se montan con montar-voz-espalda.sh
VIDEOS.espaldaVoz = {
  ...VIDEOS.espalda,
  origen: 'fuentes/espalda-voz.mp4',
  audio: 'fuentes/espalda-voz.m4a',
  portadaFin: 2.97,
  subtitulos: VOZ_ESPALDA,
  ejercicios: VIDEOS.espalda.ejercicios.map((e, i) => ({ ...e, ini: [2.97, 8.24, 13.4, 18.25, 24.3, 29.6, 34.6][i] })),
};
