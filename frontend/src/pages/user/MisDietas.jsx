// ============================================
// MIS DIETAS - Las dietas del usuario (creadas, asignadas por su entrenador) y el catálogo público
// ============================================
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Globe, Plus, Sparkles, User, Utensils } from 'lucide-react';
import { ENTRENADORES } from '../../config/funciones';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import CatalogoDietas, { TarjetaDieta } from '../../components/dieta/CatalogoDietas';

const PESTANAS = [
  ...(ENTRENADORES ? [{ id: 'asignadas', nombre: 'De mi entrenador', icono: User }] : []),
  { id: 'creadas', nombre: 'Mis dietas', icono: Utensils },
  { id: 'publicas', nombre: 'Catálogo', icono: Globe },
];

function Vacio({ titulo, texto, children }) {
  return (
    <div className="uf-card px-6 py-14 text-center">
      <Utensils className="mx-auto h-10 w-10 text-gray-600" aria-hidden="true" />
      <h3 className="mt-4 font-anton text-2xl uppercase text-white">{titulo}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-gray-400">{texto}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

function Rejilla({ dietas, autor }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {dietas.map((d) => (
        <TarjetaDieta key={d.id} dieta={{ ...d, autor: autor(d) }} to={`/mis-dietas/${d.id}`} />
      ))}
    </div>
  );
}

function MisDietas() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [asignadas, setAsignadas] = useState([]);
  const [creadas, setCreadas] = useState([]);
  const [publicas, setPublicas] = useState([]);
  const [cargandoMias, setCargandoMias] = useState(true);
  const [cargandoPublicas, setCargandoPublicas] = useState(true);

  // La pestaña vive en la URL (?tab=...), así funcionan los enlaces del menú
  const pedida = searchParams.get('tab');
  const tab = PESTANAS.some((p) => p.id === pedida) ? pedida : 'creadas';
  const cambiarTab = (id) => setSearchParams(id === 'creadas' ? {} : { tab: id }, { replace: true });

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    api.get(`/usuario/mis-dietas/${userId}`)
      .then((r) => {
        setAsignadas(r.data?.dietasAsignadas || []);
        setCreadas(r.data?.dietasCreadas || []);
      })
      .catch(() => {})
      .finally(() => setCargandoMias(false));
    api.get('/custom/dietas/publicas')
      .then((r) => setPublicas(r.data?.dietas || []))
      .catch(() => {})
      .finally(() => setCargandoPublicas(false));
  }, [userId]);

  const cuenta = { asignadas: asignadas.length, creadas: creadas.length, publicas: publicas.length };

  return (
    <div className="min-h-screen bg-uf-darker">
      <div className="container mx-auto px-4 py-10 sm:py-12">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="uf-eyebrow">Nutrición</span>
            <h1 className="mt-3 font-anton text-4xl uppercase text-white md:text-5xl">
              Mis <span className="uf-text-gold">dietas</span>
            </h1>
            <p className="mt-2 max-w-xl text-sm text-gray-400">
              Cada dieta con sus 7 días, sus platos y los gramos de cada alimento, con las calorías y los macros ya sumados.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/mi-plan-automatico" className="uf-btn uf-btn-primary inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4" aria-hidden="true" /> Plan a tu medida
            </Link>
            <Link to="/crear-dieta" className="uf-btn uf-btn-ghost inline-flex items-center gap-2">
              <Plus className="h-4 w-4" aria-hidden="true" /> Crear dieta
            </Link>
          </div>
        </header>

        <div className="mt-8 flex gap-2 overflow-x-auto border-b border-uf-line" role="tablist" aria-label="Tipos de dietas">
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
            <CatalogoDietas dietas={publicas} cargando={cargandoPublicas} enlace={(id) => `/mis-dietas/${id}`} />
          ) : cargandoMias ? (
            <div className="flex justify-center py-20" role="status">
              <div className="h-14 w-14 animate-spin rounded-full border-b-4 border-t-4 border-uf-gold" />
              <span className="sr-only">Cargando dietas</span>
            </div>
          ) : tab === 'asignadas' ? (
            asignadas.length ? (
              <Rejilla
                dietas={asignadas}
                autor={(d) => ({ tipo: 'entrenador', nombre: [d.entrenador_nombre, d.entrenador_apellidos].filter(Boolean).join(' ') })}
              />
            ) : (
              <Vacio titulo="Sin dietas de tu entrenador" texto="Cuando tu entrenador te asigne una dieta aparecerá aquí." />
            )
          ) : creadas.length ? (
            <Rejilla dietas={creadas} autor={() => ({ tipo: 'propia' })} />
          ) : (
            <Vacio
              titulo="Aún no tienes dietas"
              texto="Pide tu plan a tu medida con tu peso, tu altura y tu día a día, copia una del catálogo o crea la tuya desde cero."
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

export default MisDietas;
