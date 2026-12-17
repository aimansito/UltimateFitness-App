// ============================================
// SEMANA DE UNA DIETA - Pestañas de lunes a domingo; cada día con sus comidas, cada comida con sus
// platos y cada plato con sus ingredientes (gramos y macros) y su receta. Los totales llegan
// calculados del servidor (GET /custom/dietas/:id/semana), desde los ingredientes de cada plato.
// ============================================
import { useState } from 'react';
import { Apple, ChevronDown, Clock, Coffee, Dumbbell, Flame, Moon, Sunrise, UtensilsCrossed } from 'lucide-react';
import {
  DIAS_CORTOS, DIFICULTADES, MACROS, diaDeHoy, formatoDecimal, formatoGramos, formatoKcal, pasosReceta, porcentajesMacros,
} from './etiquetas';

const ICONOS_COMIDA = {
  desayuno: Sunrise,
  media_manana: Coffee,
  almuerzo: UtensilsCrossed,
  merienda: Apple,
  post_entreno: Dumbbell,
  cena: Moon,
};

/** Barra con la parte de las calorías que viene de cada macro */
export function BarraMacros({ totales, className = '' }) {
  const pct = porcentajesMacros(totales);
  return (
    <div className={`flex h-2 overflow-hidden rounded-full bg-gray-800 ${className}`} aria-hidden="true">
      {MACROS.map(([clave, , , , fondo], i) => (
        <span key={clave} className={fondo} style={{ width: `${pct[i]}%` }} />
      ))}
    </div>
  );
}

/** Calorías y macros en una línea */
export function LineaMacros({ totales, className = '', sinCalorias = false }) {
  return (
    <span className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums ${className}`}>
      {!sinCalorias && (
        <span className="inline-flex items-center gap-1 font-bold text-uf-gold">
          <Flame className="h-3.5 w-3.5" aria-hidden="true" />{formatoKcal(totales.calorias)} kcal
        </span>
      )}
      {MACROS.map(([clave, nombre, letra, color]) => (
        <span key={clave} className={color}>
          <span aria-hidden="true">{letra}</span><span className="sr-only">{nombre}</span> {formatoGramos(totales[clave])}
        </span>
      ))}
    </span>
  );
}

/** Calorías grandes y los tres macros con su gramaje y su porcentaje de las calorías */
export function ResumenMacros({ totales, etiqueta }) {
  const pct = porcentajesMacros(totales);
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <p>
          <span className="block text-[11px] font-bold uppercase tracking-widest text-gray-500">{etiqueta}</span>
          <span className="font-anton text-4xl text-uf-gold tabular-nums">{formatoKcal(totales.calorias)}</span>
          <span className="ml-1.5 text-sm text-gray-400">kcal</span>
        </p>
        <dl className="grid grid-cols-3 gap-4 text-center sm:gap-6">
          {MACROS.map(([clave, nombre, , color], i) => (
            <div key={clave}>
              <dt className="text-[11px] uppercase tracking-wider text-gray-500">{nombre}</dt>
              <dd className={`font-anton text-2xl tabular-nums ${color}`}>{formatoGramos(totales[clave])}</dd>
              <dd className="text-[11px] text-gray-500">{pct[i]} % kcal</dd>
            </div>
          ))}
        </dl>
      </div>
      <BarraMacros totales={totales} className="mt-4" />
    </div>
  );
}

function Plato({ plato }) {
  const [abierto, setAbierto] = useState(false);
  const pasos = pasosReceta(plato.instrucciones);
  const idDetalle = `plato-${plato.dietaPlatoId ?? plato.id}`;

  return (
    <li className="rounded-xl border border-gray-800 bg-gray-900/70">
      <button
        type="button"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
        aria-controls={idDetalle}
        className="flex w-full items-start gap-3 rounded-xl p-4 text-left transition hover:bg-white/[0.02]"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug text-white">{plato.nombre}</span>
          {plato.notas && <span className="mt-1 block text-xs text-uf-gold/80">{plato.notas}</span>}
          <LineaMacros totales={plato.totales} className="mt-2" />
        </span>
        <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-gray-500">
          <span className="hidden sm:inline">{abierto ? 'Ocultar' : 'Ingredientes'}</span>
          <ChevronDown className={`h-5 w-5 transition-transform ${abierto ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>

      {abierto && (
        <div id={idDetalle} className="border-t border-gray-800 px-4 pb-4 pt-3">
          {plato.descripcion && <p className="text-sm text-gray-400">{plato.descripcion}</p>}
          {(plato.tiempo || plato.dificultad) && (
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
              {plato.tiempo ? (
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{plato.tiempo} min</span>
              ) : null}
              {plato.dificultad && <span>Dificultad: {(DIFICULTADES[plato.dificultad] || plato.dificultad).toLowerCase()}</span>}
            </p>
          )}

          {plato.ingredientes?.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[18rem] text-left text-xs tabular-nums">
                <caption className="sr-only">Ingredientes de {plato.nombre}</caption>
                <thead>
                  <tr className="border-b border-gray-800 text-[10px] uppercase tracking-wider text-gray-500">
                    <th scope="col" className="py-1.5 pr-2 font-semibold">Ingrediente</th>
                    <th scope="col" className="px-1 py-1.5 text-right font-semibold">Gramos</th>
                    <th scope="col" className="px-1 py-1.5 text-right font-semibold">kcal</th>
                    {MACROS.map(([clave, nombre, letra]) => (
                      <th key={clave} scope="col" className="px-1 py-1.5 text-right font-semibold">
                        <span aria-hidden="true">{letra}</span><span className="sr-only">{nombre}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {plato.ingredientes.map((ing, i) => (
                    <tr key={`${ing.id}-${i}`} className="border-b border-gray-800/60">
                      <th scope="row" className="py-1.5 pr-2 font-normal text-gray-200">{ing.nombre}</th>
                      <td className="px-1 py-1.5 text-right text-white">{Math.round(ing.gramos)}</td>
                      <td className="px-1 py-1.5 text-right text-uf-gold">{formatoKcal(ing.calorias)}</td>
                      {MACROS.map(([clave, , , color]) => (
                        <td key={clave} className={`px-1 py-1.5 text-right ${color}`}>{formatoDecimal(ing[clave])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-bold">
                    <th scope="row" className="pt-2 pr-2 text-gray-400">Total</th>
                    <td className="px-1 pt-2 text-right text-white">
                      {Math.round(plato.ingredientes.reduce((s, ing) => s + Number(ing.gramos || 0), 0))}
                    </td>
                    <td className="px-1 pt-2 text-right text-uf-gold">{formatoKcal(plato.totales.calorias)}</td>
                    {MACROS.map(([clave, , , color]) => (
                      <td key={clave} className={`px-1 pt-2 text-right ${color}`}>{formatoDecimal(plato.totales[clave])}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
              <p className="mt-1 text-[10px] text-gray-600">Macros en gramos. Pesos del alimento en crudo, salvo los indicados como cocidos.</p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">Este plato no tiene ingredientes detallados.</p>
          )}

          {pasos.length > 0 && (
            <>
              <h4 className="mt-4 text-[11px] font-bold uppercase tracking-widest text-gray-500">Preparación</h4>
              <ol className="mt-2 space-y-1.5 text-sm text-gray-300">
                {pasos.map((paso, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-uf-gold/15 text-[11px] font-bold text-uf-gold">{i + 1}</span>
                    <span>{paso}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export default function SemanaDieta({ semana }) {
  const dias = semana?.dias || [];
  const conPlatos = dias.filter((d) => d.comidas.length > 0);
  // Se abre en el día de hoy si tiene platos; si no, en el primero que tenga
  const inicial = conPlatos.find((d) => d.dia === diaDeHoy())?.dia || conPlatos[0]?.dia || 'lunes';
  const [elegido, setElegido] = useState(null);
  const activo = elegido || inicial;
  const dia = dias.find((d) => d.dia === activo);

  if (!dias.length) return null;

  return (
    <section aria-label="Semana de la dieta">
      <div role="tablist" aria-label="Días de la semana" className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {dias.map((d) => {
          const sel = d.dia === activo;
          const vacio = d.comidas.length === 0;
          return (
            <button
              key={d.dia}
              type="button"
              role="tab"
              id={`tab-${d.dia}`}
              aria-selected={sel}
              aria-controls="panel-dia"
              aria-label={`${d.nombre}: ${vacio ? 'sin platos' : `${formatoKcal(d.totales.calorias)} kcal`}`}
              onClick={() => setElegido(d.dia)}
              className={`rounded-xl border px-0.5 py-2.5 text-center transition sm:py-3 ${
                sel
                  ? 'border-uf-gold bg-uf-gold text-black shadow-lg shadow-uf-gold/20'
                  : vacio
                    ? 'border-gray-800 bg-gray-900/40 text-gray-600'
                    : 'border-gray-700 bg-gray-900 text-gray-300 hover:border-gray-500'
              }`}
            >
              <span className="block font-anton text-base uppercase leading-none sm:text-lg">
                <span className="sm:hidden">{DIAS_CORTOS[d.dia]}</span>
                <span className="hidden sm:inline">{d.nombre}</span>
              </span>
              <span className={`mt-1 block text-[10px] tabular-nums sm:text-xs ${sel ? 'text-black/70' : 'text-gray-500'}`}>
                {vacio ? '-' : formatoKcal(d.totales.calorias)}
              </span>
            </button>
          );
        })}
      </div>

      <div id="panel-dia" role="tabpanel" aria-labelledby={`tab-${activo}`} className="mt-5">
        {!dia || dia.comidas.length === 0 ? (
          <div className="uf-card p-8 text-center">
            <p className="text-gray-400">Este día no tiene platos.</p>
          </div>
        ) : (
          <>
            <div className="uf-card p-5 sm:p-6">
              <ResumenMacros totales={dia.totales} etiqueta={`Total del ${dia.nombre.toLowerCase()}`} />
              <p className="mt-3 text-xs text-gray-500">
                {dia.comidas.length} comidas · {dia.comidas.reduce((n, c) => n + c.platos.length, 0)} platos
              </p>
            </div>

            <div className="mt-4 space-y-4">
              {dia.comidas.map((comida) => {
                const Icono = ICONOS_COMIDA[comida.tipo] || UtensilsCrossed;
                return (
                  <section key={comida.tipo} className="uf-card p-4 sm:p-5" aria-labelledby={`comida-${comida.tipo}`}>
                    <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-uf-gold/30 bg-uf-gold/10 text-uf-gold">
                        <Icono className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <h3 id={`comida-${comida.tipo}`} className="font-anton text-xl uppercase text-white">{comida.nombre}</h3>
                      <LineaMacros totales={comida.totales} className="w-full sm:ml-auto sm:w-auto" />
                    </header>
                    <ul className="mt-3 space-y-2">
                      {comida.platos.map((plato) => (
                        <Plato key={plato.dietaPlatoId ?? plato.id} plato={plato} />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
