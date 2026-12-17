// ============================================
// ENTRENADOR INTELIGENTE - Qué hacer en la próxima sesión de un ejercicio
// (la calcula el backend a partir de las últimas series registradas)
// ============================================
import { ChevronsUp, Flag, History, Repeat, RotateCcw, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { objetivoTexto } from './formato';

const ICONOS = {
  subir: TrendingUp,
  reps: ChevronsUp,
  mantener: Repeat,
  bajar: TrendingDown,
  volver: RotateCcw,
  empezar: Flag,
};


/** Línea compacta para las tarjetas de progreso de la rutina */
export function ObjetivoProximo({ sugerencia }) {
  const Icono = ICONOS[sugerencia.accion] || Sparkles;
  const destaca = sugerencia.accion === 'subir' || sugerencia.accion === 'reps';
  return (
    <div className="mt-3 flex items-center gap-2 rounded-xl border border-uf-gold/30 bg-uf-gold/[0.07] px-3 py-2" title={sugerencia.motivo}>
      <Icono className={`h-5 w-5 shrink-0 ${destaca ? 'text-uf-gold' : 'text-gray-300'}`} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[10px] font-bold uppercase tracking-wider text-uf-muted">
          Próxima sesión · <span className={destaca ? 'text-uf-gold' : 'text-gray-300'}>{sugerencia.titulo}</span>
        </p>
        <p className="truncate text-sm font-bold text-white">{objetivoTexto(sugerencia)}</p>
      </div>
    </div>
  );
}

/** Tarjeta completa dentro del registro de series */
function SugerenciaProxima({ sugerencia, onAplicar, onUltima }) {
  const Icono = ICONOS[sugerencia.accion] || Sparkles;
  return (
    <div className="rounded-2xl border border-uf-gold/50 bg-gradient-to-br from-uf-gold/15 to-transparent p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-uf-gold text-black">
          <Icono className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-uf-gold">
            <Sparkles className="h-3 w-3" />
            Entrenador inteligente · {sugerencia.titulo}
          </span>
          {sugerencia.accion !== 'empezar' && <p className="mt-0.5 font-anton text-2xl uppercase leading-tight text-white">{objetivoTexto(sugerencia)}</p>}
          <p className="mt-1 text-sm text-gray-300">{sugerencia.motivo}</p>
        </div>
      </div>
      {(onAplicar || onUltima) && (
        <div className="mt-3 flex flex-wrap gap-2 pl-14">
          {onAplicar && (
            <button type="button" onClick={onAplicar} className="rounded-full bg-uf-gold px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-black hover:brightness-110">
              Usar sugerencia
            </button>
          )}
          {onUltima && (
            <button type="button" onClick={onUltima} className="inline-flex items-center gap-1 rounded-full border border-uf-line px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-300 hover:border-uf-gold hover:text-white">
              <History className="h-3.5 w-3.5" />
              Como la última vez
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default SugerenciaProxima;
