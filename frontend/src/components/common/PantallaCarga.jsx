import { useEffect, useState } from "react";

/**
 * Pantalla de espera a pantalla completa mientras se inicia sesión.
 * El servidor gratuito tarda en arrancar en frío: los mensajes cambian con el tiempo
 * para que no parezca que la página se ha quedado colgada.
 */
const MENSAJES = [
  { desde: 0, texto: "Iniciando sesión..." },
  { desde: 3500, texto: "Conectando con el servidor..." },
  { desde: 9000, texto: "El servidor se está despertando. Puede tardar hasta un minuto, no cierres la página." },
  { desde: 30000, texto: "Ya casi está. Gracias por la paciencia." },
];

function PantallaCarga({ visible, titulo = "Accediendo a tu cuenta", mensajes = MENSAJES }) {
  const [transcurrido, setTranscurrido] = useState(0);

  useEffect(() => {
    if (!visible) return undefined;
    const inicio = Date.now();
    setTranscurrido(0);
    const id = setInterval(() => setTranscurrido(Date.now() - inicio), 500);
    return () => clearInterval(id);
  }, [visible]);

  if (!visible) return null;
  const mensaje = [...mensajes].reverse().find((m) => transcurrido >= m.desde)?.texto;

  return (
    <div
      className="uf-carga fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-uf-darker/95 px-6 text-center backdrop-blur-sm"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="relative h-32 w-32">
        <span className="uf-carga-anillo absolute inset-0 rounded-full" aria-hidden="true" />
        <span className="uf-carga-anillo uf-carga-anillo--lento absolute inset-3 rounded-full" aria-hidden="true" />
        <img src="/logos/logo-small.png" alt="" className="uf-carga-logo absolute inset-0 m-auto h-14 w-14 object-contain" />
      </div>
      <p className="mt-8 font-anton text-2xl uppercase tracking-wide text-white">{titulo}</p>
      <p className="mt-3 min-h-[3rem] max-w-sm text-sm text-gray-400">{mensaje}</p>
      <div className="mt-4 h-1 w-56 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        <div className="uf-carga-barra h-full w-1/3 rounded-full bg-uf-gold" />
      </div>
    </div>
  );
}

export default PantallaCarga;
