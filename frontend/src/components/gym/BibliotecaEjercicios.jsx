// ============================================
// BIBLIOTECA DE EJERCICIOS - Vista compartida por /gym y /workout
// Se ve entera sin cuenta: la técnica de cada ejercicio también. `intro` va antes de la biblioteca
// (en /gym y /workout, el catálogo de rutinas).
// ============================================
import { useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Sparkles, Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCatalogo } from '../../services/datosPublicos';
import SEO from '../common/SEO';
import PageHeader from '../common/PageHeader';
import MuscleMap, { normalizarGrupo } from '../common/MuscleMap';
import Reveal from '../common/Reveal';
import AvisoPlanGratis from '../common/AvisoPlanGratis';
import TarjetaEjercicio from './TarjetaEjercicio';
import ModalEjercicio from './ModalEjercicio';
import BarraFiltros from './BarraFiltros';

const GRUPOS_MUSCULARES = [
  { id: 'TODOS', nombre: 'Todos' },
  { id: 'pecho', nombre: 'Pecho' },
  { id: 'espalda', nombre: 'Espalda' },
  { id: 'piernas', nombre: 'Piernas' },
  { id: 'hombros', nombre: 'Hombros' },
  { id: 'biceps', nombre: 'Bíceps' },
  { id: 'triceps', nombre: 'Tríceps' },
  { id: 'core', nombre: 'Core' },
  { id: 'gluteos', nombre: 'Glúteos' },
];

function BibliotecaEjercicios({ seo, eyebrow, title, highlight, subtitle, ejerciciosMuestra, intro = null }) {
  const { accesoCompleto, verTodo: isPremium, isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const grupoInicial = GRUPOS_MUSCULARES.find((g) => g.id === normalizarGrupo(searchParams.get('grupo')))?.id || 'TODOS';

  // Al momento con la última copia guardada; se actualiza cuando responde el servidor
  const { datos: catalogo, cargando, error: errorCarga, recargar: cargarEjercicios } = useCatalogo('ejercicios');
  // Sin conexión con la API y sin copia: se enseña la muestra para que la página no quede vacía
  const usarMuestra = errorCarga && !isAuthenticated && ejerciciosMuestra?.length > 0;
  const ejercicios = usarMuestra ? ejerciciosMuestra : catalogo;
  const error = usarMuestra ? null : errorCarga;
  const [ejercicioSeleccionado, setEjercicioSeleccionado] = useState(null);
  const [musculoSeleccionado, setMusculoSeleccionado] = useState(grupoInicial);
  const [nivelSeleccionado, setNivelSeleccionado] = useState('');

  const ejerciciosFiltrados = useMemo(
    () =>
      ejercicios.filter((ej) => {
        const coincideGrupo =
          musculoSeleccionado === 'TODOS' || normalizarGrupo(ej.grupoMuscular) === musculoSeleccionado;
        const coincideNivel =
          !nivelSeleccionado || ej.nivelDificultad?.toLowerCase() === nivelSeleccionado;
        return coincideGrupo && coincideNivel;
      }),
    [ejercicios, musculoSeleccionado, nivelSeleccionado]
  );

  const grupoActivo = GRUPOS_MUSCULARES.find((g) => g.id === musculoSeleccionado);

  return (
    <div className="min-h-screen bg-uf-darker">
      <SEO {...seo} />

      <PageHeader eyebrow={eyebrow} title={title} highlight={highlight} subtitle={subtitle} />

      <div className="container mx-auto px-4 py-10 sm:py-12">
        {/* Con catálogo de rutinas delante, la invitación va dentro, después de las recomendadas */}
        {!intro && (
          <AvisoPlanGratis
            titulo="¿Prefieres una rutina hecha para ti?"
            texto="Regístrate gratis y te preparamos tu rutina y tu dieta con tus días, tu nivel, dónde entrenas y tu objetivo."
          />
        )}

        {intro}

        {intro && (
          <div className="mb-6 mt-16">
            <span className="uf-eyebrow">Biblioteca</span>
            <h2 className="mt-3 font-anton text-3xl uppercase text-white md:text-4xl">
              Todos los <span className="uf-text-gold">ejercicios</span>
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-uf-muted">
              Por grupo muscular y nivel, con la zona trabajada marcada. Toca uno para ver cómo se hace.
            </p>
          </div>
        )}

        {isAuthenticated && !accesoCompleto && (
          <div className="uf-card mx-auto mb-10 flex max-w-4xl flex-col items-center gap-4 border-uf-gold/40 p-5 text-center sm:flex-row sm:text-left">
            <Sparkles className="h-6 w-6 shrink-0 text-uf-gold" />
            <p className="flex-1 text-sm text-gray-300">
              Hazte Premium (gratis durante el lanzamiento) para acceder a los videos HD.
            </p>
            <Link to="/upgrade-premium" className="uf-btn uf-btn-primary !px-5 !py-3">Pasar a Premium</Link>
          </div>
        )}

        {!cargando && !error && (
          <BarraFiltros
            gruposMusculares={GRUPOS_MUSCULARES}
            musculoSeleccionado={musculoSeleccionado}
            setMusculoSeleccionado={setMusculoSeleccionado}
            nivelSeleccionado={nivelSeleccionado}
            setNivelSeleccionado={setNivelSeleccionado}
          />
        )}

        {/* Cabecera del grupo seleccionado */}
        {!cargando && !error && musculoSeleccionado !== 'TODOS' && (
          <div className="uf-card mb-8 flex items-center gap-6 overflow-hidden p-6">
            <MuscleMap grupo={musculoSeleccionado} vista="ambas" className="h-36 w-40 shrink-0 sm:h-44 sm:w-52" />
            <div>
              <span className="uf-eyebrow">Zona trabajada</span>
              <h2 className="mt-2 font-anton text-4xl uppercase text-white sm:text-5xl">{grupoActivo?.nombre}</h2>
              <p className="mt-2 text-sm text-uf-muted">
                {ejerciciosFiltrados.length} {ejerciciosFiltrados.length === 1 ? 'ejercicio' : 'ejercicios'}
                {nivelSeleccionado ? ` de nivel ${nivelSeleccionado}` : ''}
              </p>
            </div>
          </div>
        )}

        {cargando && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Cargando ejercicios">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="uf-card h-36 animate-pulse bg-white/[0.02]" />
            ))}
          </div>
        )}

        {error && (
          <div className="py-20 text-center">
            <p className="mb-2 text-xl text-red-400">No se pudieron cargar los ejercicios</p>
            <p className="mb-4 text-sm text-uf-muted">El servidor puede tardar unos segundos en despertar.</p>
            <button type="button" onClick={cargarEjercicios} className="uf-btn uf-btn-primary">Reintentar</button>
          </div>
        )}

        {!cargando && !error && ejerciciosFiltrados.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {ejerciciosFiltrados.map((ejercicio) => (
              <TarjetaEjercicio
                key={ejercicio.id}
                ejercicio={ejercicio}
                isPremium={isPremium}
                onClick={() => setEjercicioSeleccionado(ejercicio)}
              />
            ))}
          </div>
        )}

        {!cargando && !error && ejerciciosFiltrados.length === 0 && (
          <div className="uf-card py-16 text-center">
            <p className="text-lg text-uf-muted">No hay ejercicios con estos filtros</p>
          </div>
        )}

        {/* Llamada a crear rutina (solo visitantes) */}
        {!isAuthenticated && !cargando && (
          <section className="mt-24">
            <Reveal>
              <div className="relative isolate overflow-hidden rounded-[1.5rem] border border-uf-gold/50 bg-uf-card px-6 py-12 text-center">
                <div className="uf-glow -z-10 left-1/2 top-0 h-56 w-[30rem] -translate-x-1/2" aria-hidden="true" />
                <h3 className="font-anton text-3xl uppercase text-white md:text-4xl">¿Quieres tu propia rutina a medida?</h3>
                <p className="mx-auto mt-3 max-w-xl text-gray-300">
                  Regístrate gratis y crea tu rutina personalizada con nuestra biblioteca completa de ejercicios.
                </p>
                <Link to="/register" className="uf-btn uf-btn-primary mt-7">
                  <Zap className="h-4 w-4" />
                  Crear mi rutina
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>
          </section>
        )}
      </div>

      {ejercicioSeleccionado && (
        <ModalEjercicio
          ejercicio={ejercicioSeleccionado}
          onClose={() => setEjercicioSeleccionado(null)}
          isPremium={isPremium}
        />
      )}
    </div>
  );
}

export default BibliotecaEjercicios;
