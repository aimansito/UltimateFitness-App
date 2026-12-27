// ============================================
// MIS ENTRENAMIENTOS - Las rutinas del usuario (creadas, copiadas, su plan a medida, las de su
// entrenador) y el catálogo público. Cada rutina propia abre su seguimiento (/mis-entrenamientos/:id).
// ============================================
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Award, Dumbbell, Globe, Plus, Sparkles, User } from 'lucide-react';
import { ENTRENADORES, PAGOS } from '../../config/funciones';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { useCatalogo } from '../../services/datosPublicos';
import CatalogoRutinas, { TarjetaRutina } from '../../components/rutina/CatalogoRutinas';
import { resumenDeDias } from '../../components/rutina/etiquetas';

const PESTANAS = [
  ...(ENTRENADORES ? [{ id: 'asignados', nombre: 'De mi entrenador', icono: User }] : []),
  { id: 'creados', nombre: 'Mis rutinas', icono: Dumbbell },
  { id: 'publicas', nombre: 'Catálogo', icono: Globe },
];

function Vacio({ titulo, texto, children }) {
  return (
    <div className="uf-card px-6 py-14 text-center">
      <Dumbbell className="mx-auto h-10 w-10 text-gray-600" aria-hidden="true" />
      <h3 className="mt-4 font-anton text-2xl uppercase text-white">{titulo}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-gray-400">{texto}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

// La lista trae cada rutina con sus días completos: de ahí salen los mismos datos que en el catálogo
const comoTarjeta = (e, autor) => ({
  ...e,
  nivel: e.nivelDificultad,
  duracion: e.duracionMinutos,
  ...resumenDeDias(e.dias),
  autor,
});

function Rejilla({ rutinas, autor }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rutinas.map((e) => (
        <TarjetaRutina key={e.id} rutina={comoTarjeta(e, autor(e))} to={`/mis-entrenamientos/${e.id}`} />
      ))}
    </div>
  );
}

function MisEntrenamientos() {
  const { user, accesoCompleto } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [creados, setCreados] = useState([]);
  const [asignados, setAsignados] = useState([]);
  const [cargandoMias, setCargandoMias] = useState(true);
  const { datos: publicas, cargando: cargandoPublicas, error: errorPublicas, recargar } = useCatalogo('rutinas');

  // La pestaña vive en la URL (?tab=...), así se puede volver a ella desde una rutina del catálogo
  const pedida = searchParams.get('tab');
  const tab = PESTANAS.some((p) => p.id === pedida) ? pedida : 'creados';
  const cambiarTab = (id) => setSearchParams(id === 'creados' ? {} : { tab: id }, { replace: true });

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    api.get('/custom/mis-entrenamientos')
      .then((r) => {
        setCreados(r.data?.creados || []);
        setAsignados(r.data?.asignados || []);
      })
      .catch(() => {})
      .finally(() => setCargandoMias(false));
  }, [userId]);

  const cuenta = useMemo(
    () => ({ asignados: asignados.length, creados: creados.length, publicas: publicas.length }),
    [asignados, creados, publicas]
  );

  if (PAGOS && !accesoCompleto) {
    return (
      <div className="min-h-screen bg-uf-darker px-4 py-12">
        <div className="uf-card mx-auto max-w-2xl p-10 text-center">
          <Award className="mx-auto h-16 w-16 text-uf-gold" aria-hidden="true" />
          <h1 className="mt-5 font-anton text-3xl uppercase text-white">Función Premium</h1>
          <p className="mt-3 text-gray-300">Guardar y seguir tus rutinas está incluido en Premium. El catálogo de rutinas se puede ver gratis.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/upgrade-premium" className="uf-btn uf-btn-primary inline-flex">Ver Premium</Link>
            <Link to="/gym" className="uf-btn uf-btn-ghost inline-flex">Ver el catálogo</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-uf-darker">
      <div className="container mx-auto px-4 py-10 sm:py-12">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="uf-eyebrow">Entrenamiento</span>
            <h1 className="mt-3 font-anton text-4xl uppercase text-white md:text-5xl">
              Mis <span className="uf-text-gold">entrenamientos</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-gray-400">
              Cada rutina con su semana, sus ejercicios, sus series y sus descansos. Ábrela para entrenar y apuntar tu progreso.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/mi-plan-automatico" className="uf-btn uf-btn-primary inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> Plan a tu medida
            </Link>
            <Link to="/crear-entrenamiento" className="uf-btn uf-btn-ghost inline-flex items-center gap-2">
              <Plus className="h-4 w-4" aria-hidden="true" /> Crear rutina
            </Link>
          </div>
        </header>

        <div className="mt-8 flex gap-2 overflow-x-auto border-b border-uf-line" role="tablist" aria-label="Tipos de rutinas">
          {PESTANAS.map(({ id, nombre, icono }) => {
            const Icono = icono;
            const activa = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activa}
                onClick={() => cambiarTab(id)}
                className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold uppercase tracking-wider transition ${
                  activa ? 'border-uf-gold text-white' : 'border-transparent text-gray-500 hover:text-gray-300'
                }`}
              >
                <Icono className="h-4 w-4" aria-hidden="true" />
                {nombre}
                <span className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${activa ? 'bg-uf-gold text-black' : 'bg-white/5 text-gray-400'}`}>
                  {cuenta[id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-6" role="tabpanel">
          {tab === 'publicas' ? (
            <CatalogoRutinas
              rutinas={publicas}
              cargando={cargandoPublicas}
              error={errorPublicas}
              onReintentar={recargar}
              enlace={(id) => `/rutina/${id}`}
              estadoEnlace={{ volver: { to: '/mis-entrenamientos?tab=publicas', texto: 'Volver al catálogo' } }}
            />
          ) : cargandoMias ? (
            <div className="flex justify-center py-20" role="status">
              <div className="h-14 w-14 animate-spin rounded-full border-b-4 border-t-4 border-uf-gold" />
              <span className="sr-only">Cargando rutinas</span>
            </div>
          ) : tab === 'asignados' ? (
            asignados.length ? (
              <Rejilla
                rutinas={asignados}
                autor={(e) => ({ tipo: 'entrenador', nombre: [e.creador?.nombre, e.creador?.apellidos].filter(Boolean).join(' ') })}
              />
            ) : (
              <Vacio titulo="Sin rutinas de tu entrenador" texto="Cuando tu entrenador te asigne una rutina aparecerá aquí." />
            )
          ) : creados.length ? (
            <Rejilla rutinas={creados} autor={() => ({ tipo: 'propia' })} />
          ) : (
            <Vacio
              titulo="Aún no tienes rutinas"
              texto="Pide tu plan a tu medida con tus días, tu nivel y dónde entrenas, copia una del catálogo o crea la tuya desde cero."
            >
              <Link to="/mi-plan-automatico" className="uf-btn uf-btn-primary inline-flex">Plan a tu medida</Link>
              <button type="button" onClick={() => cambiarTab('publicas')} className="uf-btn uf-btn-ghost inline-flex">Ver el catálogo</button>
            </Vacio>
          )}
        </div>
      </div>
    </div>
  );
}

export default MisEntrenamientos;
