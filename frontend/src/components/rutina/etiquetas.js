// Textos, clasificación y formatos compartidos por las vistas de rutinas (catálogo, detalle y semana).
import { normalizar } from '../dieta/etiquetas';
import { normalizarGrupo } from '../common/MuscleMap';

export { normalizar };

export const OBJETIVOS_RUTINA = {
  musculo: 'Ganar músculo',
  grasa: 'Perder grasa',
  fuerza: 'Ganar fuerza',
  general: 'Salud y forma',
};

export const LUGARES_RUTINA = {
  gym: 'Gimnasio',
  mancuernas: 'Con mancuernas',
  casa: 'En casa',
  aire_libre: 'Al aire libre',
};

export const NIVELES_RUTINA = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
};

export const COLOR_NIVEL = {
  principiante: 'border-green-500/30 bg-green-500/10 text-green-400',
  intermedio: 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400',
  avanzado: 'border-red-500/30 bg-red-500/10 text-red-400',
};

/**
 * Dónde se hace y para qué sirve una rutina, a partir de su nombre, su descripción y su tipo.
 * Las oficiales se llaman "Ganar músculo con mancuernas · Fullbody 3 días" y su descripción empieza
 * por el lugar ("En el gimnasio...", "En casa sin material..."); las demás se deducen por palabras.
 */
export function clasificarRutina({ nombre, descripcion, tipo }) {
  const n = normalizar(nombre);
  const texto = `${n} ${normalizar(descripcion)}`;

  let lugar = 'gym';
  if (/en el gimnasio/.test(texto)) lugar = 'gym';
  else if (/mancuerna/.test(texto)) lugar = 'mancuernas';
  else if (/running|correr|carrera|\b5 ?k\b/.test(texto)) lugar = 'aire_libre';
  else if (/en casa|sin material|peso corporal|calistenia/.test(texto) || tipo === 'casa') lugar = 'casa';

  let objetivo = 'general';
  if (/^ganar fuerza|\b5\s*[x×]\s*5\b/.test(n)) objetivo = 'fuerza';
  else if (/perder grasa|quema grasa|\bhiit\b|definicion/.test(n)) objetivo = 'grasa';
  else if (/movilidad|running|correr|\b5 ?k\b|estiramiento/.test(n)) objetivo = 'general';
  else if (/musculo|hipertrofia|volumen|gluteo|pierna|torso|espalda|pecho|hombro|brazo|biceps|triceps|empuje|tiron|push|pull|fullbody|full body|weider/.test(n)) objetivo = 'musculo';

  return { lugar, objetivo };
}

// Zonas del cuerpo en las que se agrupan los grupos musculares de los ejercicios.
// [id (también vale para MuscleMap), nombre, color de fondo]
export const ZONAS = [
  ['piernas', 'Piernas', 'bg-emerald-400'],
  ['gluteos', 'Glúteos', 'bg-pink-400'],
  ['pecho', 'Pecho', 'bg-red-400'],
  ['espalda', 'Espalda', 'bg-blue-400'],
  ['hombros', 'Hombros', 'bg-orange-400'],
  ['brazos', 'Brazos', 'bg-purple-400'],
  ['core', 'Core', 'bg-yellow-300'],
  ['cardio', 'Cardio', 'bg-cyan-400'],
  ['fullbody', 'Cuerpo completo', 'bg-gray-300'],
];

const ZONA_DE_GRUPO = {
  pecho: 'pecho',
  espalda: 'espalda',
  hombros: 'hombros', hombro: 'hombros',
  biceps: 'brazos', triceps: 'brazos', brazos: 'brazos', agarre: 'brazos', antebrazo: 'brazos',
  piernas: 'piernas', pierna: 'piernas', cuadriceps: 'piernas', isquios: 'piernas', gemelos: 'piernas', cadera: 'piernas',
  gluteos: 'gluteos', gluteo: 'gluteos',
  core: 'core', abdomen: 'core', abdominales: 'core',
  cardio: 'cardio',
  fullbody: 'fullbody',
};

export const zonaDeGrupo = (grupo) => ZONA_DE_GRUPO[normalizarGrupo(grupo)] || 'fullbody';

/** {grupo: series} → [{id, nombre, color, series, pct}] de la zona con más series a la que menos */
export function zonasDe(grupos = {}) {
  const series = {};
  Object.entries(grupos || {}).forEach(([grupo, n]) => {
    const z = zonaDeGrupo(grupo);
    series[z] = (series[z] || 0) + (Number(n) || 0);
  });
  const total = Object.values(series).reduce((a, b) => a + b, 0);
  return ZONAS.filter(([id]) => series[id] > 0)
    .map(([id, nombre, color]) => ({ id, nombre, color, series: series[id], pct: total ? (series[id] / total) * 100 : 0 }))
    .sort((a, b) => b.series - a.series);
}

/** Resumen de una rutina propia (la lista de Mis entrenamientos trae sus días completos) */
export function resumenDeDias(dias = []) {
  const ejercicios = new Set();
  const grupos = {};
  let series = 0;
  let conEjercicios = 0;
  dias.forEach((d) => {
    if (d.esDescanso || !d.ejercicios?.length) return;
    conEjercicios += 1;
    d.ejercicios.forEach((x) => {
      const s = Number(x.series) || 0;
      ejercicios.add(x.ejercicio?.id ?? x.id);
      series += s;
      const g = String(x.ejercicio?.grupoMuscular || 'otros').toLowerCase();
      grupos[g] = (grupos[g] || 0) + s;
    });
  });
  return { dias: conEjercicios, ejercicios: ejercicios.size, series, grupos };
}

export const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// Día de hoy con 1 = lunes … 7 = domingo (getDay(): 0 = domingo)
export const hoyNumero = () => ((new Date().getDay() + 6) % 7) + 1;

/** "4 × 8", "3 × 30 s", "12 min" */
export function dosis(ej) {
  const series = Number(ej.series) || 0;
  const reps = Number(ej.repeticiones) || 0;
  if (ej.unidad === 'min') return `${reps} min`;
  if (ej.unidad === 's') return `${series} × ${reps} s`;
  return `${series} × ${reps}`;
}

/** 90 → "1:30 min", 45 → "45 s" */
export function formatoDescanso(segundos) {
  const s = Number(segundos) || 0;
  if (!s) return null;
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}:${String(r).padStart(2, '0')} min` : `${m} min`;
}

export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
