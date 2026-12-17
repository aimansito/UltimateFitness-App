// ============================================
// Progreso de fuerza: series, repeticiones y peso por ejercicio
// ============================================
import api from './api';

const datos = (promesa) => promesa.then((r) => r.data);

const progresoService = {
  resumen: () => datos(api.get('/progreso/resumen')),
  rutinas: () => datos(api.get('/progreso/rutinas')),
  rutina: (entrenamientoId) => datos(api.get('/progreso/rutina/' + entrenamientoId)),
  // plan (opcional): { series, repeticiones } de la rutina, para afinar la sugerencia
  historial: (ejercicioId, plan) =>
    datos(api.get(`/progreso/ejercicio/${ejercicioId}`, { params: plan?.series && plan?.repeticiones ? { series: plan.series, repeticiones: plan.repeticiones } : {} })),
  // series: [{ repeticiones, peso }] · fecha 'YYYY-MM-DD' (por defecto hoy)
  guardar: ({ ejercicioId, entrenamientoId, fecha, series, plan }) =>
    datos(api.post('/progreso/registros', { ejercicioId, entrenamientoId, fecha, series, plan })),
  borrarSesion: (ejercicioId, fecha) => datos(api.delete(`/progreso/ejercicio/${ejercicioId}/${fecha}`)),
};

export default progresoService;
