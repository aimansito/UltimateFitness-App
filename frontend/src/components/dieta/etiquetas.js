// Textos y formatos compartidos por las vistas de dietas (catálogo, detalle y semana).

export const OBJETIVOS_DIETA = {
  perder_peso: 'Pérdida de grasa',
  definicion: 'Definición',
  mantenimiento: 'Mantenimiento',
  ganar_masa: 'Volumen',
  rendimiento: 'Rendimiento',
};

export const ESTILOS_DIETA = {
  omnivora: 'Omnívora',
  pescetariana: 'Pescetariana',
  vegetariana: 'Vegetariana',
  vegana: 'Vegana',
  sin_lactosa: 'Sin lactosa',
  sin_gluten: 'Sin gluten',
};

// Rangos de calorías diarias para filtrar el catálogo
export const RANGOS_KCAL = [
  { id: 'todas', nombre: 'Todas', min: 0, max: Infinity },
  { id: 'baja', nombre: 'Menos de 1.800', min: 0, max: 1800 },
  { id: 'media', nombre: '1.800 - 2.400', min: 1800, max: 2400 },
  { id: 'alta', nombre: '2.400 - 3.000', min: 2400, max: 3000 },
  { id: 'muy_alta', nombre: 'Más de 3.000', min: 3000, max: Infinity },
];

// [clave, nombre, letra, color de texto, color de fondo]
export const MACROS = [
  ['proteinas', 'Proteína', 'P', 'text-red-400', 'bg-red-400'],
  ['carbohidratos', 'Carbohidratos', 'C', 'text-blue-400', 'bg-blue-400'],
  ['grasas', 'Grasas', 'G', 'text-yellow-400', 'bg-yellow-400'],
];

export const DIFICULTADES = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

export const DIAS_CORTOS = {
  lunes: 'Lun', martes: 'Mar', miercoles: 'Mié', jueves: 'Jue', viernes: 'Vie', sabado: 'Sáb', domingo: 'Dom',
};

// Día de hoy con la clave que usa el servidor (getDay(): 0 = domingo)
export const diaDeHoy = () => ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'][new Date().getDay()];

// Miles con punto también en números de 4 cifras ("2.317"), igual en todos los navegadores
export const formatoKcal = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const formatoGramos = (n) => `${Math.round(Number(n) || 0)} g`;
// Un decimal con coma ("3,5"): macros de cada ingrediente, que es como se suman en los totales
export const formatoDecimal = (n) => (Math.round((Number(n) || 0) * 10) / 10).toFixed(1).replace('.', ',');

// Parte de las calorías que viene de cada macro (proteína y carbohidratos 4 kcal/g, grasa 9 kcal/g)
export const porcentajesMacros = (t) => {
  const kcal = [Number(t.proteinas) * 4, Number(t.carbohidratos) * 4, Number(t.grasas) * 9].map((v) => v || 0);
  const suma = kcal.reduce((a, b) => a + b, 0);
  return kcal.map((v) => (suma ? Math.round((v / suma) * 100) : 0));
};

// Pasos de una receta guardada como "1. ...\n2. ..."
export const pasosReceta = (texto) =>
  String(texto || '')
    .split('\n')
    .map((p) => p.replace(/^\s*\d+\s*[.)-]\s*/, '').trim())
    .filter(Boolean);

// Minúsculas y sin tildes, para buscar
export const normalizar = (texto) =>
  String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
