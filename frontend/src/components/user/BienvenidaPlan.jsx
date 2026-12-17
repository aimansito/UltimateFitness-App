// ============================================
// BIENVENIDA - La primera vez que alguien entra sin plan, le ofrece su rutina y su dieta
// gratis (plan automático). Si dice «Ahora no», no se vuelve a mostrar en este navegador.
// ============================================
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dumbbell, Gift, TrendingUp, Utensils, X } from 'lucide-react';
import api from '../../services/api';

const clave = (id) => `uf_bienvenida_plan_${id}`;

function BienvenidaPlan({ usuarioId }) {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!usuarioId || localStorage.getItem(clave(usuarioId))) return undefined;
    let vigente = true;
    api
      .get('/custom/plan/estado')
      .then((r) => {
        if (!vigente) return;
        if (r.data?.tienePlan) localStorage.setItem(clave(usuarioId), 'hecho');
        else setVisible(true);
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  useEffect(() => {
    if (!visible) return undefined;
    const esc = (e) => e.key === 'Escape' && cerrar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const cerrar = () => {
    localStorage.setItem(clave(usuarioId), 'descartado');
    setVisible(false);
  };
  const empezar = () => {
    localStorage.setItem(clave(usuarioId), 'aceptado');
    navigate('/mi-plan-automatico?bienvenida=1');
  };

  if (!visible) return null;

  const puntos = [
    [Dumbbell, 'Una rutina para tus días, tu tiempo y tu material'],
    [Utensils, '7 días de comidas con tus calorías y lo que comes'],
    [TrendingUp, 'Se ajusta según lo que vayas registrando'],
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-bienvenida" onClick={cerrar}>
      <div className="uf-card relative w-full max-w-lg rounded-b-none p-6 sm:rounded-b-[1.25rem] sm:p-8" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={cerrar} aria-label="Cerrar" className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-uf-line text-gray-400 hover:border-uf-gold hover:text-white">
          <X className="h-4 w-4" />
        </button>
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-uf-gold text-black">
          <Gift className="h-7 w-7" aria-hidden="true" />
        </span>
        <p className="mt-5 font-audiowide text-[11px] uppercase tracking-[0.25em] text-uf-gold">Regalo de bienvenida</p>
        <h2 id="titulo-bienvenida" className="mt-1 font-anton text-4xl uppercase leading-tight text-white">
          Tu rutina y tu dieta, <span className="text-uf-gold">gratis</span>
        </h2>
        <p className="mt-3 text-gray-400">Responde unas preguntas (1 minuto) y te preparamos el plan que mejor encaja contigo.</p>
        <ul className="mt-5 space-y-3">
          {puntos.map((punto) => {
            const Icono = punto[0];
            return (
              <li key={punto[1]} className="flex items-center gap-3 text-sm text-gray-200">
                <Icono className="h-5 w-5 shrink-0 text-uf-gold" aria-hidden="true" />
                {punto[1]}
              </li>
            );
          })}
        </ul>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={empezar} className="uf-btn uf-btn-primary flex-1 !py-3.5">
            Crear mi plan gratis
          </button>
          <button type="button" onClick={cerrar} className="uf-btn uf-btn-ghost flex-1 !py-3.5">
            Ahora no
          </button>
        </div>
      </div>
    </div>
  );
}

export default BienvenidaPlan;
