// ============================================
// CATÁLOGO DE RUTINAS - Filtros por objetivo, lugar, días por semana, nivel y texto, y tarjetas
// con los días, los minutos por sesión y cómo se reparte el trabajo entre las zonas del cuerpo.
// ============================================
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Clock, Search, Star, User, Users, X } from 'lucide-react';
import {
  COLOR_NIVEL, LUGARES_RUTINA, NIVELES_RUTINA, OBJETIVOS_RUTINA, clasificarRutina, normalizar, plural, zonasDe,
} from './etiquetas';
import BloqueDestacados, { EtiquetaRecomendada } from '../common/BloqueDestacados';

const POR_PAGINA = 12;
const ORDEN_OBJETIVOS = Object.keys(OBJETIVOS_RUTINA);
const ORDEN_LUGARES = Object.keys(LUGARES_RUTINA);
const ORDEN_NIVELES = Object.keys(NIVELES_RUTINA);
const posicion = (lista, v) => (lista.includes(v) ? lista.indexOf(v) : lista.length);

function Filtro({ etiqueta, opciones, valor, onCambio }) {
  if (opciones.length <= 2) return null; // "Todos" y una sola opción: no hay nada que elegir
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

export function AutorRutina({ autor, chip = false }) {
  if (autor?.tipo === 'oficial') {
    return chip ? (
      <span className="uf-chip border-uf-gold/40 bg-uf-gold/10 text-uf-gold">
        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Ultimate Fitness
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-uf-gold">
        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Ultimate Fitness
      </span>
    );
  }
  const Icono = autor?.tipo === 'entrenador' || autor?.tipo === 'propia' ? User : Users;
  const texto = {
    entrenador: autor?.nombre ? `Entrenador · ${autor.nombre}` : 'Entrenador',
    propia: 'Tu rutina',
  }[autor?.tipo] || 'Comunidad';
  return chip ? (
    <span className="uf-chip">
      <Icono className="h-3.5 w-3.5" aria-hidden="true" /> {texto}
    </span>
  ) : (
    <span className="inline-flex min-w-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-gray-400">
      <Icono className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{texto}</span>
    </span>
  );
}

/** Barra con la parte de las series de la semana que va a cada zona del cuerpo */
export function BarraZonas({ grupos, className = '' }) {
  const zonas = zonasDe(grupos);
  if (!zonas.length) return null;
  return (
    <div className={`flex h-2 gap-px overflow-hidden rounded-full bg-gray-800 ${className}`} aria-hidden="true">
      {zonas.map((z) => (
        <span key={z.id} className={z.color} style={{ width: `${z.pct}%` }} />
      ))}
    </div>
  );
}

/** Las zonas con más trabajo, con su color y su porcentaje */
export function LeyendaZonas({ grupos, maximo = 3, className = '' }) {
  const zonas = zonasDe(grupos).slice(0, maximo);
  if (!zonas.length) return null;
  return (
    <p className={`flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-400 ${className}`}>
      {zonas.map((z) => (
        <span key={z.id} className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${z.color}`} aria-hidden="true" />
          {z.nombre} <span className="tabular-nums text-gray-500">{Math.round(z.pct)} %</span>
        </span>
      ))}
    </p>
  );
}

export function TarjetaRutina({ rutina, to, state }) {
  const { lugar, objetivo } = rutina.clase || clasificarRutina(rutina);
  const dias = Number(rutina.dias) || 0;
  return (
    <Link to={to} state={state} className={`uf-card uf-card-hover group flex h-full flex-col p-5 ${rutina.destacada ? 'border-uf-gold/50' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        {rutina.destacada ? <EtiquetaRecomendada /> : <AutorRutina autor={rutina.autor} />}
        <span className="uf-chip shrink-0">{LUGARES_RUTINA[lugar]}</span>
      </div>
      <h3 className="mt-3 font-anton text-xl uppercase leading-tight text-white transition-colors group-hover:text-uf-gold">
        {rutina.nombre}
      </h3>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold uppercase tracking-wider text-gray-500">
        <span>{OBJETIVOS_RUTINA[objetivo]}</span>
        {rutina.nivel && (
          <span className={`rounded-full border px-2 py-0.5 text-[10px] ${COLOR_NIVEL[rutina.nivel] || 'border-uf-line text-gray-400'}`}>
            {NIVELES_RUTINA[rutina.nivel] || rutina.nivel}
          </span>
        )}
      </p>

      <div className="mt-4 flex-1">
        {dias > 0 ? (
          <>
            <p className="flex flex-wrap items-end gap-x-4 gap-y-1">
              <span>
                <span className="font-anton text-3xl text-uf-gold tabular-nums">{dias}</span>
                <span className="ml-1.5 text-xs text-gray-500">{dias === 1 ? 'día' : 'días'} por semana</span>
              </span>
              {rutina.duracion ? (
                <span className="inline-flex items-center gap-1 pb-1 text-xs text-gray-400">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {rutina.duracion} min por sesión
                </span>
              ) : null}
            </p>
            <BarraZonas grupos={rutina.grupos} className="mt-3" />
            <LeyendaZonas grupos={rutina.grupos} className="mt-2" />
          </>
        ) : (
          <p className="text-sm text-gray-500">Todavía no tiene ejercicios.</p>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-uf-line pt-3 text-xs text-gray-500">
        <span>
          {dias > 0
            ? `${plural(Number(rutina.ejercicios) || 0, 'ejercicio', 'ejercicios')} · ${Number(rutina.series) || 0} series a la semana`
            : 'Sin ejercicios'}
        </span>
        {rutina.totalValoraciones > 0 && (
          <span className="inline-flex items-center gap-1" aria-label={`Valoración ${Number(rutina.valoracionPromedio).toFixed(1)} de 5`}>
            <Star className="h-3.5 w-3.5 fill-uf-gold text-uf-gold" aria-hidden="true" />
            {Number(rutina.valoracionPromedio).toFixed(1)}
          </span>
        )}
        <ArrowRight className="h-4 w-4 shrink-0 transition-all group-hover:translate-x-1 group-hover:text-uf-gold" aria-hidden="true" />
      </div>
    </Link>
  );
}

// Opciones de un filtro: "Todos" y solo los valores que hay en el catálogo, en su orden
const opcionesDe = (rutinas, campo, etiquetas) => {
  const hay = new Set(rutinas.map((r) => r[campo]));
  return [['todos', 'Todos'], ...Object.entries(etiquetas).filter(([id]) => hay.has(id))];
};

/**
 * aviso: algo que enseñar entre las recomendadas y el resto del catálogo (p. ej. la invitación a registrarse)
 * lugaresRecomendados: de qué lugares son las recomendadas de arriba (por defecto, el lugar inicial o todos)
 */
export default function CatalogoRutinas({
  rutinas, cargando = false, error = null, onReintentar, enlace, estadoEnlace, lugarInicial = 'todos', aviso = null, lugaresRecomendados = null,
}) {
  const [objetivo, setObjetivo] = useState('todos');
  const [lugar, setLugar] = useState(lugarInicial);
  const [dias, setDias] = useState('todos');
  const [nivel, setNivel] = useState('todos');
  const [texto, setTexto] = useState('');
  const [visibles, setVisibles] = useState(POR_PAGINA);

  const clasificadas = useMemo(
    () => rutinas.map((r) => {
      const clase = clasificarRutina(r);
      return { ...r, clase, lugar: clase.lugar, objetivo: clase.objetivo, diasTexto: String(Math.min(Number(r.dias) || 0, 6)) };
    }),
    [rutinas]
  );

  const opciones = useMemo(() => {
    const listaDias = [...new Set(clasificadas.map((r) => r.diasTexto))].filter((d) => d !== '0').sort();
    return {
      objetivo: opcionesDe(clasificadas, 'objetivo', OBJETIVOS_RUTINA),
      lugar: opcionesDe(clasificadas, 'lugar', LUGARES_RUTINA),
      dias: [['todos', 'Todos'], ...listaDias.map((d) => [d, d === '6' ? '6 o más' : `${d} días`])],
      nivel: opcionesDe(clasificadas, 'nivel', NIVELES_RUTINA),
    };
  }, [clasificadas]);

  const filtradas = useMemo(() => {
    const q = normalizar(texto.trim());
    return clasificadas
      .filter((r) => (objetivo === 'todos' || r.objetivo === objetivo)
        && (lugar === 'todos' || r.lugar === lugar)
        && (dias === 'todos' || r.diasTexto === dias)
        && (nivel === 'todos' || r.nivel === nivel)
        && (!q || normalizar(`${r.nombre} ${r.descripcion || ''}`).includes(q)))
      // Primero las recomendadas; luego agrupadas por objetivo y lugar y, dentro, de menos a más días
      // y de principiante a avanzado
      .sort((a, b) => (b.destacada ? 1 : 0) - (a.destacada ? 1 : 0)
        || posicion(ORDEN_OBJETIVOS, a.objetivo) - posicion(ORDEN_OBJETIVOS, b.objetivo)
        || posicion(ORDEN_LUGARES, a.lugar) - posicion(ORDEN_LUGARES, b.lugar)
        || (Number(a.dias) || 0) - (Number(b.dias) || 0)
        || posicion(ORDEN_NIVELES, a.nivel) - posicion(ORDEN_NIVELES, b.nivel)
        || a.nombre.localeCompare(b.nombre, 'es'));
  }, [clasificadas, objetivo, lugar, dias, nivel, texto]);

  const hayFiltros = objetivo !== 'todos' || lugar !== 'todos' || dias !== 'todos' || nivel !== 'todos' || texto.trim() !== '';
  // Las recomendadas de los lugares de la página (en /workout, casa y aire libre) van arriba del todo,
  // por lugar; mientras no se toquen los filtros no se repiten en la lista de abajo
  const destacadas = useMemo(() => {
    const lugares = lugaresRecomendados || (lugarInicial === 'todos' ? null : [lugarInicial]);
    return clasificadas
      .filter((r) => r.destacada && (!lugares || lugares.includes(r.lugar)))
      .sort((a, b) => posicion(ORDEN_LUGARES, a.lugar) - posicion(ORDEN_LUGARES, b.lugar));
  }, [clasificadas, lugarInicial, lugaresRecomendados]);
  const conDestacadas = !cargando && !error && destacadas.length > 0;
  const comoAlEntrar = objetivo === 'todos' && lugar === lugarInicial && dias === 'todos' && nivel === 'todos' && texto.trim() === '';
  const lista = conDestacadas && comoAlEntrar ? filtradas.filter((r) => !destacadas.includes(r)) : filtradas;
  const recuento = `${lista.length} ${lista.length === 1 ? 'rutina' : 'rutinas'}${conDestacadas && comoAlEntrar ? ' más' : ''}`;
  // Al cambiar un filtro se vuelve a la primera página de resultados
  const filtrar = (cambiar) => (valor) => {
    cambiar(valor);
    setVisibles(POR_PAGINA);
  };
  const quitarFiltros = () => {
    setObjetivo('todos');
    setLugar('todos');
    setDias('todos');
    setNivel('todos');
    setTexto('');
    setVisibles(POR_PAGINA);
  };

  return (
    <div>
      {conDestacadas && (
        <BloqueDestacados
          titulo="Recomendadas"
          texto="Las rutinas principales del catálogo, para empezar por aquí. Si buscas algo más concreto, filtra abajo."
          items={destacadas}
          render={(r) => <TarjetaRutina rutina={r} to={enlace(r.id)} state={estadoEnlace} />}
        />
      )}

      {aviso}

      {conDestacadas && <h3 className="mb-4 font-anton text-2xl uppercase text-white">Todo el catálogo</h3>}

      <div className="uf-card space-y-5 p-4 sm:p-6">
        <label className="relative block">
          <span className="sr-only">Buscar rutinas</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          <input
            type="search"
            value={texto}
            onChange={(e) => filtrar(setTexto)(e.target.value)}
            placeholder="Buscar por nombre: fullbody, torso, glúteo..."
            className="w-full rounded-full border border-gray-700 bg-gray-900 py-3 pl-11 pr-4 text-sm text-white placeholder:text-gray-500 focus:border-uf-gold focus:outline-none"
          />
        </label>
        <Filtro etiqueta="Objetivo" opciones={opciones.objetivo} valor={objetivo} onCambio={filtrar(setObjetivo)} />
        <Filtro etiqueta="Dónde entrenas" opciones={opciones.lugar} valor={lugar} onCambio={filtrar(setLugar)} />
        <Filtro etiqueta="Días por semana" opciones={opciones.dias} valor={dias} onCambio={filtrar(setDias)} />
        <Filtro etiqueta="Nivel" opciones={opciones.nivel} valor={nivel} onCambio={filtrar(setNivel)} />
      </div>

      <div className="mt-6 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-400" aria-live="polite">
          {cargando ? 'Cargando rutinas...' : recuento}
        </p>
        {hayFiltros && (
          <button type="button" onClick={quitarFiltros} className="inline-flex items-center gap-1.5 text-sm font-semibold text-uf-gold hover:text-white">
            <X className="h-4 w-4" aria-hidden="true" /> Quitar filtros
          </button>
        )}
      </div>

      {cargando ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Cargando rutinas">
          {[0, 1, 2].map((i) => (
            <div key={i} className="uf-card h-64 animate-pulse bg-white/[0.02]" />
          ))}
        </div>
      ) : error ? (
        <div className="uf-card py-14 text-center">
          <p className="text-gray-400">No se pudieron cargar las rutinas. El servidor puede tardar unos segundos en despertar.</p>
          {onReintentar && (
            <button type="button" onClick={onReintentar} className="uf-btn uf-btn-primary mt-5 inline-flex">Reintentar</button>
          )}
        </div>
      ) : lista.length === 0 ? (
        <div className="uf-card py-14 text-center">
          <p className="text-gray-400">No hay rutinas con estos filtros.</p>
          {hayFiltros && (
            <button type="button" onClick={quitarFiltros} className="uf-btn uf-btn-ghost mt-5 inline-flex">Quitar filtros</button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lista.slice(0, visibles).map((r) => (
              <TarjetaRutina key={r.id} rutina={r} to={enlace(r.id)} state={estadoEnlace} />
            ))}
          </div>
          {lista.length > visibles && (
            <div className="mt-8 text-center">
              <button type="button" onClick={() => setVisibles((v) => v + POR_PAGINA)} className="uf-btn uf-btn-ghost inline-flex">
                Ver más rutinas ({lista.length - visibles})
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
