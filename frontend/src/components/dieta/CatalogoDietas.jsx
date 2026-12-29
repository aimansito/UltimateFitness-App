// ============================================
// CATÁLOGO DE DIETAS - Filtros por objetivo, estilo de alimentación, calorías y texto,
// y tarjetas con las calorías y los macros medios de cada dieta.
// ============================================
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Search, Star, User, Users, X } from 'lucide-react';
import { BarraMacros, LineaMacros } from './SemanaDieta';
import BloqueDestacados, { EtiquetaRecomendada } from '../common/BloqueDestacados';
import { ESTILOS_DIETA, OBJETIVOS_DIETA, RANGOS_KCAL, formatoKcal, normalizar } from './etiquetas';

const POR_PAGINA = 12;
const ORDEN_OBJETIVOS = Object.keys(OBJETIVOS_DIETA);

const OPCIONES_OBJETIVO = [['todas', 'Todos'], ...Object.entries(OBJETIVOS_DIETA)];
const OPCIONES_ESTILO = [['todas', 'Todos'], ...Object.entries(ESTILOS_DIETA)];
const OPCIONES_KCAL = RANGOS_KCAL.map((r) => [r.id, r.nombre]);

const totalesDe = (d) => ({
  calorias: d.calorias_totales,
  proteinas: d.proteinas_totales,
  carbohidratos: d.carbohidratos_totales,
  grasas: d.grasas_totales,
});

function Filtro({ etiqueta, opciones, valor, onCambio }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-gray-500">{etiqueta}</p>
      {/* En móvil, una fila que se desliza; en pantallas grandes, varias filas */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label={etiqueta}>
        {opciones.map(([id, nombre]) => (
          <button
            key={id}
            type="button"
            onClick={() => onCambio(id)}
            aria-pressed={valor === id}
            className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
              valor === id
                ? 'border-uf-gold bg-uf-gold text-black'
                : 'border-uf-line bg-white/[0.03] text-gray-400 hover:border-uf-gold/60 hover:text-white'
            }`}
          >
            {nombre}
          </button>
        ))}
      </div>
    </div>
  );
}

function Autor({ autor }) {
  if (autor?.tipo === 'oficial') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-uf-gold">
        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Ultimate Fitness
      </span>
    );
  }
  const Icono = autor?.tipo === 'comunidad' || !autor?.tipo ? Users : User;
  const texto = {
    entrenador: autor?.nombre || 'Entrenador',
    propia: 'Tu dieta',
  }[autor?.tipo] || 'Comunidad';
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
      <Icono className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{texto}</span>
    </span>
  );
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export function TarjetaDieta({ dieta, to }) {
  const totales = totalesDe(dieta);
  const platos = Number(dieta.platos) || 0;
  const dias = Number(dieta.dias) || 0;
  return (
    <Link to={to} className={`uf-card uf-card-hover group flex h-full flex-col p-5 ${dieta.destacada ? 'border-uf-gold/50' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        {dieta.destacada ? <EtiquetaRecomendada /> : <Autor autor={dieta.autor} />}
        <span className="uf-chip shrink-0">{ESTILOS_DIETA[dieta.estilo] || 'Omnívora'}</span>
      </div>
      <h3 className="mt-3 font-anton text-xl uppercase leading-tight text-white transition-colors group-hover:text-uf-gold">
        {dieta.nombre}
      </h3>
      {dieta.objetivo && (
        <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-gray-500">{OBJETIVOS_DIETA[dieta.objetivo]}</p>
      )}

      <div className="mt-4 flex-1">
        {platos > 0 ? (
          <>
            <p>
              <span className="font-anton text-3xl text-uf-gold tabular-nums">{formatoKcal(totales.calorias)}</span>
              <span className="ml-1.5 text-xs text-gray-500">kcal al día</span>
            </p>
            <LineaMacros totales={totales} sinCalorias className="mt-1.5" />
            <BarraMacros totales={totales} className="mt-3" />
          </>
        ) : (
          <p className="text-sm text-gray-500">Todavía no tiene platos.</p>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-uf-line pt-3 text-xs text-gray-500">
        <span>{platos > 0 ? `${plural(dias, 'día', 'días')} · ${plural(platos, 'plato', 'platos')}` : 'Sin platos'}</span>
        {dieta.totalValoraciones > 0 && (
          <span className="inline-flex items-center gap-1" aria-label={`Valoración ${Number(dieta.valoracionPromedio).toFixed(1)} de 5`}>
            <Star className="h-3.5 w-3.5 fill-uf-gold text-uf-gold" aria-hidden="true" />
            {Number(dieta.valoracionPromedio).toFixed(1)}
          </span>
        )}
        <ArrowRight className="h-4 w-4 shrink-0 transition-all group-hover:translate-x-1 group-hover:text-uf-gold" aria-hidden="true" />
      </div>
    </Link>
  );
}

/** aviso: algo que enseñar entre las recomendadas y el resto del catálogo (p. ej. la invitación a registrarse) */
export default function CatalogoDietas({ dietas, cargando = false, enlace, aviso = null }) {
  const [objetivo, setObjetivo] = useState('todas');
  const [estilo, setEstilo] = useState('todas');
  const [rango, setRango] = useState('todas');
  const [texto, setTexto] = useState('');
  const [visibles, setVisibles] = useState(POR_PAGINA);

  const filtradas = useMemo(() => {
    const r = RANGOS_KCAL.find((x) => x.id === rango) || RANGOS_KCAL[0];
    const q = normalizar(texto.trim());
    const posicion = (o) => (ORDEN_OBJETIVOS.includes(o) ? ORDEN_OBJETIVOS.indexOf(o) : ORDEN_OBJETIVOS.length);
    return dietas
      .filter((d) => {
        const kcal = Number(d.calorias_totales) || 0;
        return (objetivo === 'todas' || d.objetivo === objetivo)
          && (estilo === 'todas' || d.estilo === estilo)
          && kcal >= r.min && kcal < r.max
          && (!q || normalizar(`${d.nombre} ${d.descripcion || ''}`).includes(q));
      })
      // Primero las recomendadas; luego agrupadas por objetivo y, dentro, de menos a más calorías
      .sort((a, b) => (b.destacada ? 1 : 0) - (a.destacada ? 1 : 0)
        || posicion(a.objetivo) - posicion(b.objetivo)
        || (Number(a.calorias_totales) || 0) - (Number(b.calorias_totales) || 0)
        || a.nombre.localeCompare(b.nombre, 'es'));
  }, [dietas, objetivo, estilo, rango, texto]);

  const hayFiltros = objetivo !== 'todas' || estilo !== 'todas' || rango !== 'todas' || texto.trim() !== '';
  // Las recomendadas van arriba del todo; sin filtros no se repiten en la lista de abajo
  const destacadas = useMemo(() => dietas.filter((d) => d.destacada), [dietas]);
  const conDestacadas = !cargando && destacadas.length > 0;
  const lista = conDestacadas && !hayFiltros ? filtradas.filter((d) => !d.destacada) : filtradas;
  const recuento = `${lista.length} ${lista.length === 1 ? 'dieta' : 'dietas'}${conDestacadas && !hayFiltros ? ' más' : ''}`;
  // Al cambiar un filtro se vuelve a la primera página de resultados
  const filtrar = (cambiar) => (valor) => {
    cambiar(valor);
    setVisibles(POR_PAGINA);
  };
  const quitarFiltros = () => {
    setObjetivo('todas');
    setEstilo('todas');
    setRango('todas');
    setTexto('');
    setVisibles(POR_PAGINA);
  };

  return (
    <div>
      {conDestacadas && (
        <BloqueDestacados
          titulo="Recomendadas"
          texto="Las dietas principales del catálogo, para empezar por aquí. Si buscas algo más concreto, filtra abajo."
          items={destacadas}
          render={(d) => <TarjetaDieta dieta={d} to={enlace(d.id)} />}
        />
      )}

      {aviso}

      {conDestacadas && <h3 className="mb-4 font-anton text-2xl uppercase text-white">Todo el catálogo</h3>}

      <div className="uf-card space-y-5 p-4 sm:p-6">
        <label className="relative block">
          <span className="sr-only">Buscar dietas</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          <input
            type="search"
            value={texto}
            onChange={(e) => filtrar(setTexto)(e.target.value)}
            placeholder="Buscar por nombre: vegana, volumen, 2.000..."
            className="w-full rounded-full border border-gray-700 bg-gray-900 py-3 pl-11 pr-4 text-sm text-white placeholder:text-gray-500 focus:border-uf-gold focus:outline-none"
          />
        </label>
        <Filtro etiqueta="Objetivo" opciones={OPCIONES_OBJETIVO} valor={objetivo} onCambio={filtrar(setObjetivo)} />
        <Filtro etiqueta="Alimentación" opciones={OPCIONES_ESTILO} valor={estilo} onCambio={filtrar(setEstilo)} />
        <Filtro etiqueta="Calorías al día" opciones={OPCIONES_KCAL} valor={rango} onCambio={filtrar(setRango)} />
      </div>

      <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-400" aria-live="polite">
          {cargando ? 'Cargando dietas...' : recuento}
        </p>
        {hayFiltros && (
          <button type="button" onClick={quitarFiltros} className="inline-flex items-center gap-1.5 text-sm font-semibold text-uf-gold hover:text-white">
            <X className="h-4 w-4" aria-hidden="true" /> Quitar filtros
          </button>
        )}
      </div>

      {cargando ? (
        <div className="flex justify-center py-20" role="status">
          <div className="h-14 w-14 animate-spin rounded-full border-b-4 border-t-4 border-uf-gold" />
          <span className="sr-only">Cargando dietas</span>
        </div>
      ) : lista.length === 0 ? (
        <div className="uf-card py-14 text-center">
          <p className="text-gray-400">No hay dietas con estos filtros.</p>
          {hayFiltros && (
            <button type="button" onClick={quitarFiltros} className="uf-btn uf-btn-ghost mt-5 inline-flex">Quitar filtros</button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lista.slice(0, visibles).map((d) => (
              <TarjetaDieta key={d.id} dieta={d} to={enlace(d.id)} />
            ))}
          </div>
          {lista.length > visibles && (
            <div className="mt-8 text-center">
              <button type="button" onClick={() => setVisibles((v) => v + POR_PAGINA)} className="uf-btn uf-btn-ghost inline-flex">
                Ver más dietas ({lista.length - visibles})
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
