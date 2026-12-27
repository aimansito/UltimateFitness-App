// ============================================
// SEMANA DE UNA RUTINA - Pestañas con cada día (o "Día 1, Día 2..." si la rutina no va por días de la
// semana); cada día con sus ejercicios en orden, sus series y repeticiones, el descanso y las notas.
// Los datos llegan del servidor (GET /custom/rutinas/:id/semana). Tocar un ejercicio abre su técnica.
// ============================================
import { useState } from 'react';
import { ChevronRight, Moon, Timer } from 'lucide-react';
import { DIAS_CORTOS, ZONAS, dosis, formatoDescanso, hoyNumero, plural, zonaDeGrupo } from './etiquetas';

const ZONA = Object.fromEntries(ZONAS.map(([id, nombre, color]) => [id, { nombre, color }]));

// Las notas que solo repiten la unidad ("40 segundos por serie") ya se ven en la dosis
const notaUtil = (notas) => (notas && !/^\d+\s+(segundos|minutos)\s+por\s+serie$/i.test(notas.trim()) ? notas : null);

function Ejercicio({ ej, numero, onAbrir }) {
  const zona = ZONA[zonaDeGrupo(ej.grupo)];
  const descanso = formatoDescanso(ej.descanso);
  const nota = notaUtil(ej.notas);
  return (
    <li>
      <button
        type="button"
        onClick={() => onAbrir?.(ej)}
        className="group flex w-full items-start gap-3 rounded-xl border border-gray-800 bg-gray-900/70 p-4 text-left transition hover:border-uf-gold/50 hover:bg-white/[0.02]"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-uf-line font-anton text-sm text-gray-400 tabular-nums">
          {numero}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug text-white group-hover:text-uf-gold">{ej.nombre}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
            {zona && (
              <span className="inline-flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${zona.color}`} aria-hidden="true" />
                {zona.nombre}
              </span>
            )}
            {descanso && (
              <span className="inline-flex items-center gap-1">
                <Timer className="h-3.5 w-3.5" aria-hidden="true" /> Descanso {descanso}
              </span>
            )}
          </span>
          {nota && <span className="mt-1 block text-xs text-uf-gold/80">{nota}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <span className="font-anton text-xl text-uf-gold tabular-nums">{dosis(ej)}</span>
          <ChevronRight className="h-4 w-4 text-gray-600 transition group-hover:translate-x-0.5 group-hover:text-uf-gold" aria-hidden="true" />
        </span>
      </button>
    </li>
  );
}

export default function SemanaRutina({ semana, onEjercicio }) {
  const dias = semana?.dias || [];
  const porDiaSemana = dias.length === 7 && dias.every((d, i) => d.dia === i + 1);
  const entrenos = dias.filter((d) => !d.descanso && d.ejercicios.length);
  const hoy = porDiaSemana ? dias[hoyNumero() - 1] : null;
  const [elegido, setElegido] = useState(() => {
    const inicial = hoy && !hoy.descanso && hoy.ejercicios.length ? hoy : entrenos[0] || dias[0];
    return inicial ? dias.indexOf(inicial) : 0;
  });

  if (!dias.length) {
    return <div className="uf-card py-12 text-center text-gray-400">Esta rutina todavía no tiene ejercicios.</div>;
  }

  const dia = dias[elegido] || dias[0];
  const idPanel = 'panel-dia-rutina';

  return (
    <div>
      <div
        className={`grid gap-2 ${porDiaSemana ? 'grid-cols-7' : 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-7'}`}
        role="tablist"
        aria-label="Días de la rutina"
      >
        {dias.map((d, i) => {
          const activo = i === elegido;
          const descansa = d.descanso || !d.ejercicios.length;
          const esHoy = porDiaSemana && d.dia === hoyNumero();
          return (
            <button
              key={`${d.dia}-${i}`}
              type="button"
              role="tab"
              aria-selected={activo}
              aria-controls={idPanel}
              onClick={() => setElegido(i)}
              className={`flex min-w-0 flex-col items-center rounded-xl border px-1 py-2.5 text-center transition sm:px-2 ${
                activo
                  ? 'border-uf-gold bg-uf-gold text-black'
                  : descansa
                    ? 'border-uf-line bg-white/[0.02] text-gray-600 hover:text-gray-300'
                    : 'border-uf-line bg-white/[0.04] text-gray-300 hover:border-uf-gold/60'
              }`}
            >
              <span className="text-xs font-bold uppercase tracking-wider">{porDiaSemana ? DIAS_CORTOS[d.dia - 1] : d.nombre}</span>
              <span className={`mt-0.5 hidden w-full truncate text-[10px] sm:block ${activo ? 'text-black/70' : ''}`}>
                {descansa ? 'Descanso' : d.concepto || plural(d.ejercicios.length, 'ejercicio', 'ejercicios')}
              </span>
              {esHoy && <span className={`mt-1 h-1 w-1 rounded-full ${activo ? 'bg-black' : 'bg-uf-gold'}`} aria-label="Hoy" />}
            </button>
          );
        })}
      </div>

      <div id={idPanel} role="tabpanel" className="uf-card mt-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-gray-500">{dia.nombre}</p>
            <h3 className="font-anton text-2xl uppercase text-white sm:text-3xl">
              {dia.descanso || !dia.ejercicios.length ? 'Descanso' : dia.concepto || 'Entreno'}
            </h3>
          </div>
          {!dia.descanso && dia.ejercicios.length > 0 && (
            <p className="text-sm text-gray-400 tabular-nums">
              {plural(dia.ejercicios.length, 'ejercicio', 'ejercicios')} · {dia.series} series
            </p>
          )}
        </div>

        {dia.descanso || !dia.ejercicios.length ? (
          <div className="mt-5 flex items-start gap-4 rounded-xl border border-gray-800 bg-gray-900/70 p-5">
            <Moon className="h-6 w-6 shrink-0 text-uf-gold" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-gray-400">
              Descansar también es entrenar: el músculo se recupera y crece entre sesión y sesión. Si te apetece moverte,
              camina, estira o haz movilidad suave.
            </p>
          </div>
        ) : (
          <ol className="mt-5 space-y-2">
            {dia.ejercicios.map((ej, i) => (
              <Ejercicio key={ej.id ?? `${ej.ejercicioId}-${i}`} ej={ej} numero={i + 1} onAbrir={onEjercicio} />
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
