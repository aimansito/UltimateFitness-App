// Bloque "Recomendadas" de los catálogos de dietas y rutinas: los planes principales, antes de
// los filtros, para que sea lo primero que se ve. En móvil se desliza de lado; en pantallas
// grandes es una rejilla. Si hay más de `maximo`, un botón enseña el resto.
import { useId, useState } from 'react';
import { Award, ChevronDown, ChevronUp } from 'lucide-react';

export function EtiquetaRecomendada() {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-uf-gold">
      <Award className="h-3.5 w-3.5" aria-hidden="true" /> Recomendada
    </span>
  );
}

export default function BloqueDestacados({ titulo, texto, items, render, maximo = 6, className = 'mb-10' }) {
  const id = useId();
  const [todos, setTodos] = useState(false);
  if (!items.length) return null;
  const visibles = todos ? items : items.slice(0, maximo);

  return (
    <section className={className} aria-labelledby={id}>
      <div className="mb-4">
        <h3 id={id} className="inline-flex items-center gap-2 font-anton text-2xl uppercase text-white">
          <Award className="h-6 w-6 text-uf-gold" aria-hidden="true" />
          {titulo}
        </h3>
        {texto && <p className="mt-1 text-sm text-uf-muted">{texto}</p>}
      </div>

      <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:scroll-px-0 sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
        {visibles.map((item) => (
          <div key={item.id} className="w-[85%] shrink-0 snap-start sm:w-auto">
            {render(item)}
          </div>
        ))}
      </div>

      {items.length > maximo && (
        <div className="mt-5 text-center">
          <button type="button" onClick={() => setTodos((t) => !t)} className="uf-btn uf-btn-ghost inline-flex">
            {todos ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            {todos ? 'Ver menos' : `Ver las ${items.length} recomendadas`}
          </button>
        </div>
      )}
    </section>
  );
}
