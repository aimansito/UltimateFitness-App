// ============================================
// SELECTOR DE DIETA PARA UN DÍA DE LA SEMANA
// Permite elegir entre: Mis dietas, Del entrenador y el catálogo público
// ============================================
import { ENTRENADORES } from '../../config/funciones';
import { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Check, Globe, GraduationCap, Search, Star, User, Utensils, X } from 'lucide-react';
import { LineaMacros } from '../dieta/SemanaDieta';
import { OBJETIVOS_DIETA, formatoKcal, normalizar } from '../dieta/etiquetas';

const CATEGORIAS = {
  mis_dietas: { nombre: 'Mis dietas', icon: User, descripcion: 'Las que has creado o te hemos preparado' },
  ...(ENTRENADORES ? { entrenador: { nombre: 'De mi entrenador', icon: GraduationCap, descripcion: 'Recomendadas por tu entrenador' } } : {}),
  publicas: { nombre: 'Catálogo', icon: Globe, descripcion: 'Dietas completas de 7 días' },
};

const DIAS_NOMBRES = {
  lunes: 'Lunes', martes: 'Martes', miercoles: 'Miércoles', jueves: 'Jueves', viernes: 'Viernes', sabado: 'Sábado', domingo: 'Domingo',
};

function SelectorDietaDia({ dia, onSeleccionar, onCerrar }) {
  const { user } = useAuth();
  const [categoriaActiva, setCategoriaActiva] = useState('mis_dietas');
  const [listas, setListas] = useState({});
  const [dietaSeleccionada, setDietaSeleccionada] = useState(null);
  const [texto, setTexto] = useState('');

  const userId = user?.id;
  useEffect(() => {
    if (listas[categoriaActiva]) return undefined;
    let vigente = true;
    const peticion = categoriaActiva === 'publicas' || !userId
      ? api.get('/custom/dietas/publicas').then(({ data }) => data?.dietas || [])
      : api.get(`/usuario/mis-dietas/${userId}`).then(({ data }) => (
        categoriaActiva === 'entrenador'
          ? data?.dietasAsignadas || []
          : [...(data?.dietasCreadas || []), ...(data?.dietasAsignadas || [])]
      ));
    peticion
      .catch(() => [])
      .then((dietas) => {
        if (vigente) setListas((prev) => ({ ...prev, [categoriaActiva]: dietas }));
      });
    return () => {
      vigente = false;
    };
  }, [categoriaActiva, userId, listas]);

  const cargando = !listas[categoriaActiva];
  const dietas = useMemo(() => {
    const q = normalizar(texto.trim());
    return (listas[categoriaActiva] || []).filter((d) => !q || normalizar(`${d.nombre} ${d.descripcion || ''}`).includes(q));
  }, [listas, categoriaActiva, texto]);

  const cambiarCategoria = (clave) => {
    setCategoriaActiva(clave);
    setTexto('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
      <div
        className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-uf-gold/60 bg-uf-darker shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-selector-dieta"
      >
        {/* CABECERA */}
        <div className="flex items-start justify-between gap-4 border-b border-uf-line p-5 sm:p-6">
          <div>
            <span className="uf-eyebrow">Plan semanal</span>
            <h2 id="titulo-selector-dieta" className="mt-2 font-anton text-2xl uppercase text-white sm:text-3xl">
              Dieta para el <span className="uf-text-gold">{DIAS_NOMBRES[dia]?.toLowerCase()}</span>
            </h2>
          </div>
          <button type="button" onClick={onCerrar} className="rounded-full p-2 text-gray-400 transition hover:bg-white/10 hover:text-white" aria-label="Cerrar">
            <X className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* CATEGORÍAS */}
          <div className={`mb-4 grid gap-2 ${Object.keys(CATEGORIAS).length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {Object.entries(CATEGORIAS).map(([clave, cat]) => {
              const activa = categoriaActiva === clave;
              const IconoCat = cat.icon;
              return (
                <button
                  key={clave}
                  type="button"
                  onClick={() => cambiarCategoria(clave)}
                  aria-pressed={activa}
                  className={`rounded-xl border p-3 text-left transition sm:p-4 ${
                    activa ? 'border-uf-gold bg-uf-gold text-black' : 'border-uf-line bg-white/[0.03] text-white hover:border-uf-gold/60'
                  }`}
                >
                  <IconoCat className="h-5 w-5" aria-hidden="true" />
                  <div className="mt-2 text-sm font-bold">{cat.nombre}</div>
                  <div className={`mt-0.5 hidden text-xs sm:block ${activa ? 'text-black/70' : 'text-gray-500'}`}>{cat.descripcion}</div>
                </button>
              );
            })}
          </div>

          <label className="relative mb-4 block">
            <span className="sr-only">Buscar dieta</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <input
              type="search"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Buscar por nombre..."
              className="w-full rounded-full border border-gray-700 bg-gray-900 py-2.5 pl-11 pr-4 text-sm text-white placeholder:text-gray-500 focus:border-uf-gold focus:outline-none"
            />
          </label>

          {/* LISTA DE DIETAS */}
          {cargando ? (
            <div className="py-12 text-center" role="status">
              <div className="mx-auto mb-4 h-14 w-14 animate-spin rounded-full border-b-4 border-t-4 border-uf-gold" />
              <p className="text-gray-400">Cargando dietas...</p>
            </div>
          ) : dietas.length > 0 ? (
            <ul className="space-y-2">
              {dietas.map((dieta) => {
                const elegida = dietaSeleccionada?.id === dieta.id;
                const totales = {
                  proteinas: dieta.proteinas_totales,
                  carbohidratos: dieta.carbohidratos_totales,
                  grasas: dieta.grasas_totales,
                };
                return (
                  <li key={dieta.id}>
                    <button
                      type="button"
                      onClick={() => setDietaSeleccionada(dieta)}
                      aria-pressed={elegida}
                      className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition ${
                        elegida ? 'border-uf-gold bg-uf-gold/[0.08]' : 'border-uf-line bg-white/[0.02] hover:border-gray-600'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                          elegida ? 'border-uf-gold bg-uf-gold text-black' : 'border-gray-600'
                        }`}
                      >
                        {elegida && <Check className="h-4 w-4" aria-hidden="true" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-white">{dieta.nombre}</span>
                        <span className="mt-0.5 block text-xs text-gray-500">
                          {[OBJETIVOS_DIETA[dieta.objetivo], dieta.platos ? `${dieta.platos} platos` : 'Sin platos'].filter(Boolean).join(' · ')}
                          {Number(dieta.totalValoraciones) > 0 && (
                            <span className="ml-2 inline-flex items-center gap-1 text-uf-gold">
                              <Star className="h-3 w-3 fill-uf-gold" aria-hidden="true" />
                              {Number(dieta.valoracionPromedio).toFixed(1)}
                            </span>
                          )}
                        </span>
                        <LineaMacros totales={totales} sinCalorias className="mt-1.5" />
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-anton text-2xl text-uf-gold tabular-nums">{formatoKcal(dieta.calorias_totales)}</span>
                        <span className="text-[11px] text-gray-500">kcal/día</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="py-12 text-center text-gray-500">
              <Utensils className="mx-auto mb-4 h-14 w-14 opacity-40" aria-hidden="true" />
              <p className="mb-2 text-lg text-gray-300">No hay dietas aquí</p>
              <p className="text-sm">
                {texto.trim() && 'Prueba con otra búsqueda.'}
                {!texto.trim() && categoriaActiva === 'mis_dietas' && 'Pide tu plan a tu medida o copia una del catálogo.'}
                {!texto.trim() && categoriaActiva === 'entrenador' && 'Tu entrenador aún no te ha asignado dietas.'}
                {!texto.trim() && categoriaActiva === 'publicas' && 'No hay dietas públicas disponibles.'}
              </p>
            </div>
          )}
        </div>

        {/* BOTONES */}
        <div className="flex gap-3 border-t border-uf-line p-4 sm:p-5">
          <button type="button" onClick={onCerrar} className="uf-btn uf-btn-ghost flex-1 justify-center">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => dietaSeleccionada && onSeleccionar(dietaSeleccionada)}
            disabled={!dietaSeleccionada}
            className="uf-btn uf-btn-primary flex flex-1 items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            Asignar al {DIAS_NOMBRES[dia]?.toLowerCase()}
          </button>
        </div>
      </div>
    </div>
  );
}

export default SelectorDietaDia;
