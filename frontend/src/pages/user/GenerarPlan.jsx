// ============================================
// PLAN AUTOMÁTICO (gratis) - Con los datos físicos, el entreno y la alimentación de la persona,
// el servidor prueba muchas combinaciones y entrega la dieta y la rutina que mejor encajan
// (POST /custom/plan/generar). Con ?bienvenida=1 se muestra como regalo tras registrarse.
// ============================================
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowRight, CalendarDays, Check, CheckCircle2, Clock, Dumbbell, Gift, Home, RotateCcw, Sparkles, Target, Utensils,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SEO from '../../components/common/SEO';
import PantallaCarga from '../../components/common/PantallaCarga';
import { formatoKcal } from '../../components/dieta/etiquetas';

// Situación laboral: cuánto se mueve en su día sin contar el entreno
const TRABAJOS = [
  ['sentado', 'Sentado', 'Oficina, estudios, conducir'],
  ['de_pie', 'De pie', 'Tienda, hostelería, docencia'],
  ['fisico', 'Físico', 'Obra, almacén, reparto, campo'],
  ['en_casa', 'En casa', 'Teletrabajo, hogar o sin empleo'],
];
const PASOS = [
  ['pocos', 'Menos de 5.000'],
  ['normal', '5.000 - 8.000'],
  ['bastantes', '8.000 - 12.000'],
  ['muchos', 'Más de 12.000'],
];
const OBJETIVOS = [
  ['perdida_peso', 'Perder grasa'],
  ['ganancia_muscular', 'Ganar músculo'],
  ['mantenimiento', 'Mantener mi peso'],
  ['cuidar_alimentacion', 'Tonificar y comer mejor'],
  ['rendimiento', 'Mejorar mi rendimiento'],
];
const NIVELES = [
  ['principiante', 'Principiante', 'Empiezo o llevo menos de 6 meses'],
  ['intermedio', 'Intermedio', 'Entreno con regularidad'],
  ['avanzado', 'Avanzado', 'Más de 2 años entrenando en serio'],
];
const LUGARES = [
  ['gym', 'Gimnasio', 'Máquinas y pesos libres', Dumbbell],
  ['mancuernas', 'Casa con mancuernas', 'Un par de mancuernas', Dumbbell],
  ['casa', 'Casa sin material', 'Solo tu cuerpo', Home],
];
const MINUTOS = [30, 45, 60, 75, 90];
const ENFOQUES = [
  ['equilibrado', 'Todo por igual'],
  ['tren_superior', 'Pecho, espalda y brazos'],
  ['pierna_gluteo', 'Pierna y glúteo'],
];
const MOLESTIAS = [
  ['rodilla', 'Rodilla'],
  ['hombro', 'Hombro'],
  ['espalda_baja', 'Zona lumbar'],
];
const ALIMENTACION = [
  ['omnivora', 'Como de todo'],
  ['sin_cerdo', 'Sin cerdo'],
  ['pescetariana', 'Pescetariana'],
  ['vegetariana', 'Vegetariana'],
  ['vegana', 'Vegana'],
];
const INTOLERANCIAS = [
  ['lactosa', 'Lactosa'],
  ['gluten', 'Gluten'],
  ['frutos_secos', 'Frutos secos'],
  ['marisco', 'Marisco'],
  ['huevo', 'Huevo'],
];
const COMIDAS = [
  ['', 'Según mis calorías'],
  [3, '3'],
  [4, '4'],
  [5, '5'],
];
const MENSAJES_CARGA = [
  { desde: 0, texto: 'Calculando tus calorías y macros...' },
  { desde: 1200, texto: 'Probando combinaciones de platos para tu semana...' },
  { desde: 2600, texto: 'Comparando repartos de entrenamiento...' },
  { desde: 4000, texto: 'Ajustando los ejercicios a tu tiempo y tu material...' },
  { desde: 9000, texto: 'El servidor se está despertando. Puede tardar hasta un minuto, no cierres la página.' },
];

// Desde el resultado, «Volver» en la rutina o la dieta lleva al inicio, que es donde queda guardado el plan
const DESDE_PLAN = { volver: { to: '/', texto: 'Volver al inicio' } };

const campo = 'w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white focus:border-uf-gold focus:outline-none';

function Opcion({ activa, onClick, children, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={`rounded-xl border px-4 py-3 text-left transition ${activa ? 'border-uf-gold bg-uf-gold/10 text-white' : 'border-gray-700 bg-gray-900 text-gray-300 hover:border-gray-500'} ${className}`}
    >
      {children}
    </button>
  );
}

/** Botón de selección múltiple (molestias, intolerancias) */
function Chip({ activa, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition ${activa ? 'border-uf-gold bg-uf-gold text-black' : 'border-gray-700 bg-gray-900 text-gray-300 hover:border-gray-500'}`}
    >
      {activa && <Check className="h-4 w-4" aria-hidden="true" />}
      {children}
    </button>
  );
}

function Pregunta({ children, falta = false }) {
  return (
    <span className={`mt-5 block text-sm first:mt-0 ${falta ? 'font-semibold text-red-300' : 'text-gray-400'}`}>
      {children}
      {falta && <span className="ml-2 text-xs font-normal text-red-400">Elige una opción</span>}
    </span>
  );
}

// Lo que hace falta para crear el plan, en el orden del formulario (para avisar de lo que falta y llevar hasta ello)
const OBLIGATORIOS = [
  ['peso', 'tu peso'],
  ['altura', 'tu altura'],
  ['edad', 'tu edad'],
  ['sexo', 'tu sexo'],
  ['trabajo', 'cómo es tu día a día'],
  ['objetivo', 'tu objetivo'],
];
const unir = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0]);

const numeros = (d) => ({
  ...d,
  peso: parseFloat(String(d.peso).replace(',', '.')),
  altura: parseInt(d.altura, 10),
  edad: parseInt(d.edad, 10),
  comidas: d.comidas === '' ? null : Number(d.comidas),
  grasa: String(d.grasa).trim() === '' ? null : parseFloat(String(d.grasa).replace(',', '.')),
});

function GenerarPlan() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const bienvenida = params.get('bienvenida') === '1';
  const [datos, setDatos] = useState(() => ({
    peso: user?.peso_actual ? String(parseFloat(user.peso_actual)) : '',
    altura: user?.altura ? String(user.altura) : '',
    edad: user?.edad ? String(user.edad) : '',
    sexo: user?.sexo === 'femenino' ? 'femenino' : user?.sexo === 'masculino' ? 'masculino' : '',
    trabajo: '',
    pasos: 'normal',
    grasa: '',
    objetivo: OBJETIVOS.some(([v]) => v === user?.objetivo) ? user.objetivo : '',
    dias: 3,
    nivel: 'principiante',
    lugar: 'gym',
    minutos: 60,
    enfoque: 'equilibrado',
    molestias: [],
    alimentacion: 'omnivora',
    intolerancias: [],
    comidas: '',
    guardar_perfil: true,
  }));
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState(null);
  // Si ya tiene un plan, se le avisa de que el nuevo pasará a ser el de su inicio
  const [yaTienePlan, setYaTienePlan] = useState(false);

  useEffect(() => {
    let vigente = true;
    api
      .get('/custom/plan/estado')
      .then((r) => vigente && setYaTienePlan(Boolean(r.data?.tienePlan)))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);
  // Tras pulsar el botón con algo sin rellenar, se marca en rojo lo que falta (y se desmarca al rellenarlo)
  const [marcarFaltan, setMarcarFaltan] = useState(false);
  const faltan = OBLIGATORIOS.filter(([clave]) => !String(datos[clave]).trim());
  const falta = (clave) => marcarFaltan && faltan.some(([k]) => k === clave);
  const avisoFaltan = marcarFaltan && faltan.length > 0 ? `Te falta indicar ${unir(faltan.map(([, texto]) => texto))}. Te lo marcamos en rojo.` : '';

  const cambiar = (clave, valor) => setDatos((d) => ({ ...d, [clave]: valor }));
  const alternar = (clave, valor) =>
    setDatos((d) => ({ ...d, [clave]: d[clave].includes(valor) ? d[clave].filter((v) => v !== valor) : [...d[clave], valor] }));

  const generar = async (e) => {
    e.preventDefault();
    setError('');
    if (faltan.length > 0) {
      setMarcarFaltan(true);
      const primero = document.getElementById(`campo-${faltan[0][0]}`);
      primero?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (primero && ['INPUT', 'SELECT'].includes(primero.tagName)) primero.focus({ preventScroll: true });
      return;
    }
    setCargando(true);
    try {
      const enviados = numeros(datos);
      const r = await api.post('/custom/plan/generar', enviados);
      setPlan(r.data);
      setYaTienePlan(true);
      if (user?.id) localStorage.setItem(`uf_bienvenida_plan_${user.id}`, 'hecho');
      // Lo que el servidor ha guardado en su perfil, también en la sesión (calculadora, mis datos…)
      if (enviados.guardar_perfil && user) {
        updateUser({
          ...user,
          peso_actual: String(enviados.peso),
          altura: enviados.altura,
          edad: enviados.edad,
          sexo: enviados.sexo,
          objetivo: enviados.objetivo,
          calorias_diarias: r.data.necesidades?.calorias ?? user.calorias_diarias,
        });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const msg = err.response?.data?.error || 'No se pudo crear tu plan. Inténtalo de nuevo.';
      setError(msg);
      toast.error(msg);
    } finally {
      setCargando(false);
    }
  };

  // Cambiar la rutina por otro de los repartos que también encajan (sustituye a la anterior)
  const cambiarReparto = async (clave) => {
    setCargando(true);
    try {
      const r = await api.post('/custom/plan/rutina', { ...numeros(datos), reparto: clave, reemplazar: plan.rutina.id });
      setPlan((p) => ({ ...p, rutina: r.data.rutina }));
      toast.success('Rutina cambiada');
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo cambiar la rutina');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-uf-darker py-10 sm:py-12">
      <SEO title="Mi plan automático" description="Crea gratis tu dieta y tu rutina según tus datos." noindex />
      <PantallaCarga visible={cargando} titulo={plan ? 'Cambiando tu rutina' : 'Creando tu plan'} mensajes={MENSAJES_CARGA} />

      <div className="container mx-auto max-w-4xl px-4">
        {bienvenida && !plan ? (
          <p className="inline-flex items-center gap-2 rounded-full border border-uf-gold/50 bg-uf-gold/10 px-4 py-1.5 font-audiowide text-[11px] uppercase tracking-[0.2em] text-uf-gold">
            <Gift className="h-4 w-4" aria-hidden="true" /> Regalo de bienvenida
          </p>
        ) : (
          <p className="font-audiowide text-xs sm:text-sm uppercase tracking-[0.3em] text-uf-gold">Plan automático gratis</p>
        )}
        <h1 className="mt-2 font-anton text-4xl sm:text-5xl uppercase text-white">
          {plan ? (
            <>Tu plan está <span className="text-uf-gold">listo</span></>
          ) : bienvenida ? (
            <>Tu rutina y tu dieta, <span className="text-uf-gold">gratis</span></>
          ) : (
            <>Tu dieta y tu rutina <span className="text-uf-gold">a tu medida</span></>
          )}
        </h1>

        {plan ? (
          <Resultado plan={plan} onOtro={() => setPlan(null)} onReparto={cambiarReparto} />
        ) : (
          <form onSubmit={generar} className="mt-8 space-y-6">
            {yaTienePlan && (
              <div className="flex flex-col gap-3 rounded-xl border border-uf-gold/40 bg-uf-gold/10 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-gray-200">
                  Ya tienes un plan guardado en tu inicio. Si creas otro, el nuevo pasará a ser tu plan; el anterior seguirá en Mis rutinas y Mis dietas.
                </p>
                <Link to="/" className="uf-btn uf-btn-ghost shrink-0 !py-2.5">
                  <Home className="h-4 w-4" aria-hidden="true" /> Ver mi plan
                </Link>
              </div>
            )}
            <p className="text-gray-400 text-base sm:text-lg">
              {bienvenida && 'Te damos la bienvenida a Ultimate Fitness. '}
              Cuéntanos cómo eres, cómo entrenas y cómo comes. Con tus respuestas comparamos varios repartos de entrenamiento y
              varias semanas de comida y te damos los que mejor encajan contigo. Después puedes cambiar lo que quieras.
            </p>

            <section className="uf-card p-5 sm:p-6">
              <h2 className="font-anton text-2xl uppercase text-white mb-4">1 · Tus datos</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="block"><span className="text-sm text-gray-400">Peso (kg)</span>
                  <input id="campo-peso" className={`${campo} mt-1 ${falta('peso') ? '!border-red-500' : ''}`} aria-invalid={falta('peso')} inputMode="decimal" value={datos.peso} onChange={(e) => cambiar('peso', e.target.value)} placeholder="70" /></label>
                <label className="block"><span className="text-sm text-gray-400">Altura (cm)</span>
                  <input id="campo-altura" className={`${campo} mt-1 ${falta('altura') ? '!border-red-500' : ''}`} aria-invalid={falta('altura')} inputMode="numeric" value={datos.altura} onChange={(e) => cambiar('altura', e.target.value)} placeholder="175" /></label>
                <label className="block"><span className="text-sm text-gray-400">Edad</span>
                  <input id="campo-edad" className={`${campo} mt-1 ${falta('edad') ? '!border-red-500' : ''}`} aria-invalid={falta('edad')} inputMode="numeric" value={datos.edad} onChange={(e) => cambiar('edad', e.target.value)} placeholder="25" /></label>
                <label className="block"><span className="text-sm text-gray-400">Sexo</span>
                  <select id="campo-sexo" className={`${campo} mt-1 ${falta('sexo') ? '!border-red-500' : ''}`} aria-invalid={falta('sexo')} value={datos.sexo} onChange={(e) => cambiar('sexo', e.target.value)}>
                    <option value="">Elige</option><option value="masculino">Hombre</option><option value="femenino">Mujer</option>
                  </select></label>
                <label className="block"><span className="text-sm text-gray-400">% de grasa <span className="text-gray-600">(opcional)</span></span>
                  <input className={`${campo} mt-1`} inputMode="decimal" value={datos.grasa} onChange={(e) => cambiar('grasa', e.target.value)} placeholder="Si lo sabes" /></label>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                El % de grasa lo da una báscula de bioimpedancia o una medición con plicómetro. Si no lo sabes, lo estimamos con tu IMC, tu edad y tu sexo.
              </p>

              <Pregunta falta={falta('trabajo')}>¿Cómo es tu trabajo o tu día a día?</Pregunta>
              <div id="campo-trabajo" className={`mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl ${falta('trabajo') ? 'ring-2 ring-red-500/70 ring-offset-4 ring-offset-uf-card' : ''}`}>
                {TRABAJOS.map(([v, t, d]) => (
                  <Opcion key={v} activa={datos.trabajo === v} onClick={() => cambiar('trabajo', v)}>
                    <span className="block font-semibold">{t}</span><span className="block text-xs text-gray-400 mt-0.5">{d}</span>
                  </Opcion>
                ))}
              </div>

              <Pregunta>¿Cuántos pasos das al día sin contar el entreno?</Pregunta>
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PASOS.map(([v, t]) => (
                  <Opcion key={v} activa={datos.pasos === v} onClick={() => cambiar('pasos', v)} className="text-center text-sm font-semibold">{t}</Opcion>
                ))}
              </div>
              <Pregunta falta={falta('objetivo')}>Tu objetivo</Pregunta>
              <div id="campo-objetivo" className={`mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl ${falta('objetivo') ? 'ring-2 ring-red-500/70 ring-offset-4 ring-offset-uf-card' : ''}`}>
                {OBJETIVOS.map(([v, t]) => (
                  <Opcion key={v} activa={datos.objetivo === v} onClick={() => cambiar('objetivo', v)} className="font-semibold">{t}</Opcion>
                ))}
              </div>
            </section>

            <section className="uf-card p-5 sm:p-6">
              <h2 className="font-anton text-2xl uppercase text-white mb-4">2 · Tu entreno</h2>
              <Pregunta>¿Cuántos días a la semana puedes entrenar?</Pregunta>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {[2, 3, 4, 5, 6].map((n) => (
                  <Opcion key={n} activa={datos.dias === n} onClick={() => cambiar('dias', n)} className="text-center font-anton text-2xl">{n}</Opcion>
                ))}
              </div>

              <Pregunta>¿Cuánto tiempo tienes por sesión?</Pregunta>
              <div className="mt-2 grid grid-cols-5 gap-2">
                {MINUTOS.map((m) => (
                  <Opcion key={m} activa={datos.minutos === m} onClick={() => cambiar('minutos', m)} className="!px-1 text-center">
                    <span className="block font-anton text-xl">{m}</span><span className="block text-[10px] uppercase text-gray-400">min</span>
                  </Opcion>
                ))}
              </div>

              <Pregunta>Tu experiencia</Pregunta>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {NIVELES.map(([v, t, d]) => (
                  <Opcion key={v} activa={datos.nivel === v} onClick={() => cambiar('nivel', v)}>
                    <span className="block font-semibold">{t}</span><span className="block text-xs text-gray-400 mt-0.5">{d}</span>
                  </Opcion>
                ))}
              </div>

              <Pregunta>¿Dónde entrenas?</Pregunta>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {LUGARES.map((lugar) => {
                  const [v, t, d] = lugar;
                  const Icono = lugar[3];
                  return (
                    <Opcion key={v} activa={datos.lugar === v} onClick={() => cambiar('lugar', v)} className="flex items-center gap-3">
                      <Icono className="w-6 h-6 text-uf-gold shrink-0" aria-hidden="true" />
                      <span><span className="block font-semibold">{t}</span><span className="block text-xs text-gray-400">{d}</span></span>
                    </Opcion>
                  );
                })}
              </div>

              <Pregunta>¿Qué quieres priorizar?</Pregunta>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {ENFOQUES.map(([v, t]) => (
                  <Opcion key={v} activa={datos.enfoque === v} onClick={() => cambiar('enfoque', v)} className="font-semibold">{t}</Opcion>
                ))}
              </div>

              <Pregunta>¿Tienes molestias en alguna zona? (opcional)</Pregunta>
              <div className="mt-2 flex flex-wrap gap-2">
                {MOLESTIAS.map(([v, t]) => (
                  <Chip key={v} activa={datos.molestias.includes(v)} onClick={() => alternar('molestias', v)}>{t}</Chip>
                ))}
              </div>
              {datos.molestias.length > 0 && (
                <p className="mt-2 text-xs text-gray-500">Evitaremos los ejercicios que más cargan esa zona. Si es una lesión, consulta antes con un profesional.</p>
              )}
            </section>

            <section className="uf-card p-5 sm:p-6">
              <h2 className="font-anton text-2xl uppercase text-white mb-4">3 · Tu alimentación</h2>
              <Pregunta>¿Cómo comes?</Pregunta>
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2">
                {ALIMENTACION.map(([v, t], i) => (
                  <Opcion
                    key={v}
                    activa={datos.alimentacion === v}
                    onClick={() => cambiar('alimentacion', v)}
                    className={`text-center font-semibold ${i === ALIMENTACION.length - 1 ? 'col-span-2 sm:col-span-1' : ''}`}
                  >
                    {t}
                  </Opcion>
                ))}
              </div>

              <Pregunta>¿Algo que no tomas? (opcional)</Pregunta>
              <div className="mt-2 flex flex-wrap gap-2">
                {INTOLERANCIAS.map(([v, t]) => (
                  <Chip key={v} activa={datos.intolerancias.includes(v)} onClick={() => alternar('intolerancias', v)}>Sin {t.toLowerCase()}</Chip>
                ))}
              </div>

              <Pregunta>¿Cuántas comidas haces al día?</Pregunta>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {COMIDAS.map(([v, t]) => (
                  <Opcion key={t} activa={datos.comidas === v} onClick={() => cambiar('comidas', v)} className={`text-center ${v === '' ? 'text-xs font-semibold' : 'font-anton text-2xl'}`}>{t}</Opcion>
                ))}
              </div>
            </section>

            <label className="flex items-start gap-3 text-sm text-gray-400">
              <input type="checkbox" className="mt-1 accent-uf-gold" checked={datos.guardar_perfil} onChange={(e) => cambiar('guardar_perfil', e.target.checked)} />
              <span>Guardar estos datos en mi perfil para no tener que volver a escribirlos. Son datos de salud: solo los usamos para tus planes y puedes borrarlos cuando quieras desde tu cuenta.</span>
            </label>

            {(avisoFaltan || error) && (
              <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-red-300" role="alert">{avisoFaltan || error}</p>
            )}

            <button type="submit" disabled={cargando} className="uf-btn uf-btn-primary w-full sm:w-auto !px-8 !py-4 inline-flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5" aria-hidden="true" /> {bienvenida ? 'Crear mi plan gratis' : 'Generar mi plan'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function Encaje({ valor, texto }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-700 bg-gray-900 px-4 py-3">
      <span className="font-anton text-2xl text-uf-gold">{valor}%</span>
      <span className="text-xs leading-snug text-gray-400">{texto}</span>
    </div>
  );
}

const kcal = formatoKcal;

function Dato({ valor, unidad, titulo, detalle }) {
  return (
    <div className="rounded-xl border border-gray-700 bg-gray-900 p-4">
      <p className="text-[11px] font-bold uppercase tracking-widest text-gray-500">{titulo}</p>
      <p className="mt-1 font-anton text-3xl text-white">
        {valor}
        {unidad && <span className="ml-1 text-base text-gray-400">{unidad}</span>}
      </p>
      {detalle && <p className="mt-0.5 text-xs text-gray-400">{detalle}</p>}
    </div>
  );
}

/** IMC, grasa corporal y de dónde salen sus calorías: basal + día a día + entreno ± ajuste del objetivo */
function CuerpoYGasto({ n }) {
  const { gasto: g, cuerpo: c } = n;
  const partes = [
    ['Metabolismo basal', g.basal, 'bg-uf-gold', 'Lo que gasta tu cuerpo en reposo'],
    ['Día a día', g.diaADia, 'bg-blue-400', 'Tu trabajo, tus pasos y moverte por casa'],
    ['Entreno', g.entreno, 'bg-red-400', 'Tus sesiones repartidas en la semana'],
  ].filter(([, v]) => v > 0);
  const total = partes.reduce((a, [, v]) => a + v, 0) || 1;
  const ajuste = g.ajuste;

  return (
    <section className="uf-card p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <Activity className="w-7 h-7 text-uf-gold shrink-0" aria-hidden="true" />
        <h2 className="font-anton text-2xl uppercase text-white min-w-0">Tu cuerpo y tu gasto</h2>
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Dato titulo="IMC" valor={String(c.imc).replace('.', ',')} detalle={c.imcCategoria} />
        <Dato
          titulo={c.grasaEstimada ? 'Grasa estimada' : 'Grasa corporal'}
          valor={String(c.grasa).replace('.', ',')}
          unidad="%"
          detalle={`${String(c.masaMagra).replace('.', ',')} kg de masa magra`}
        />
        <div className="col-span-2 sm:col-span-1">
          <Dato titulo="Gastas al día" valor={kcal(n.mantenimiento)} unidad="kcal" detalle="Para mantener tu peso" />
        </div>
      </div>

      <div className="mt-5">
        <div className="flex h-3 overflow-hidden rounded-full bg-gray-800" aria-hidden="true">
          {partes.map(([t, v, color]) => (
            <div key={t} className={color} style={{ width: `${(v / total) * 100}%` }} />
          ))}
        </div>
        <ul className="mt-4 space-y-2">
          {partes.map(([t, v, color, d]) => (
            <li key={t} className="flex items-center gap-3 text-sm">
              <span className={`h-3 w-3 shrink-0 rounded-full ${color}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="font-semibold text-white">{t}</span>
                <span className="block text-xs text-gray-500">{d}</span>
              </span>
              <span className="font-anton text-lg tabular-nums text-white">{kcal(v)} kcal</span>
            </li>
          ))}
          <li className="flex items-center gap-3 border-t border-gray-800 pt-2 text-sm">
            <span className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="font-semibold text-white">Ajuste por tu objetivo</span>
              <span className="block text-xs text-gray-500">
                {ajuste < 0 ? 'Un déficit moderado para perder grasa sin perder músculo' : ajuste > 0 ? 'Un superávit pequeño para ganar músculo' : 'Comes lo que gastas'}
              </span>
            </span>
            <span className={`font-anton text-lg tabular-nums ${ajuste < 0 ? 'text-blue-300' : ajuste > 0 ? 'text-green-400' : 'text-gray-400'}`}>
              {ajuste > 0 ? '+' : ajuste < 0 ? '−' : ''}{kcal(Math.abs(ajuste))} kcal
            </span>
          </li>
          <li className="flex items-center gap-3 text-sm">
            <span className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 font-bold uppercase tracking-wider text-uf-gold">Tu objetivo diario</span>
            <span className="font-anton text-2xl tabular-nums text-uf-gold">{kcal(n.calorias)} kcal</span>
          </li>
        </ul>
        <p className="mt-3 text-xs text-gray-500">
          Metabolismo basal con la fórmula {g.formula}{g.formula === 'Katch-McArdle' ? ', que usa tu % de grasa' : ''}.
        </p>
      </div>
    </section>
  );
}

function Resultado({ plan, onOtro, onReparto }) {
  const { necesidades: n, dieta, rutina } = plan;
  const macros = [['Proteína', n.proteinas, 'text-red-400'], ['Carbohidratos', n.carbohidratos, 'text-blue-400'], ['Grasas', n.grasas, 'text-uf-gold']];

  return (
    <div className="mt-8 space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-green-500/40 bg-green-500/10 p-5 sm:flex-row sm:items-center sm:justify-between" role="status">
        <p className="flex items-start gap-3 text-gray-200">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-green-400" aria-hidden="true" />
          <span>
            <strong className="block text-white">Guardado en tu inicio</strong>
            Cada día verás ahí lo que te toca entrenar y comer. También lo tienes en Mis rutinas y Mis dietas.
          </span>
        </p>
        <Link to="/" className="uf-btn uf-btn-primary shrink-0">
          <Home className="h-4 w-4" aria-hidden="true" /> Ir a mi inicio
        </Link>
      </div>

      {n.gasto && n.cuerpo && <CuerpoYGasto n={n} />}

      <section className="uf-card p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <Utensils className="w-7 h-7 text-green-400 shrink-0" aria-hidden="true" />
          <h2 className="font-anton text-2xl uppercase text-white min-w-0">Tu dieta · {n.objetivo}</h2>
        </div>
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-uf-gold/40 bg-uf-gold/10 p-4 text-center">
            <p className="font-anton text-3xl text-uf-gold">{kcal(n.calorias)}</p>
            <p className="text-xs uppercase tracking-wider text-gray-400">kcal al día</p>
          </div>
          {macros.map(([t, v, c]) => (
            <div key={t} className="rounded-xl border border-gray-700 bg-gray-900 p-4 text-center">
              <p className={`font-anton text-3xl ${c}`}>{v} g</p>
              <p className="text-xs uppercase tracking-wider text-gray-400">{t}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Encaje valor={dieta.ajusteCalorias} texto={`de ajuste a tus calorías. Elegida entre ${dieta.semanasProbadas} semanas posibles.`} />
          <div className="flex items-center gap-3 rounded-xl border border-gray-700 bg-gray-900 px-4 py-3">
            <span className="font-anton text-2xl text-white">{dieta.platosDisponibles}</span>
            <span className="text-xs leading-snug text-gray-400">platos encajan con tu forma de comer · {dieta.comidas} comidas al día</span>
          </div>
        </div>
        <p className="mt-4 text-gray-400">
          De media, tus 7 días suman {kcal(dieta.caloriasMedia)} kcal y {dieta.proteinasMedia} g de proteína al día.
        </p>
        {dieta.aviso && (
          <p className="mt-3 flex gap-2 rounded-lg border border-uf-gold/30 bg-uf-gold/5 px-4 py-3 text-sm text-gray-300">
            <AlertTriangle className="w-5 h-5 text-uf-gold shrink-0" aria-hidden="true" />{dieta.aviso}
          </p>
        )}
        <Link to={`/mis-dietas/${dieta.id}`} state={DESDE_PLAN} className="uf-btn uf-btn-primary mt-5 inline-flex items-center gap-2">
          Ver mi dieta <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </section>

      <section className="uf-card p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <Dumbbell className="w-7 h-7 text-blue-400 shrink-0" aria-hidden="true" />
          <h2 className="font-anton text-2xl uppercase text-white min-w-0">{rutina.nombre.replace('Mi rutina · ', 'Tu rutina · ')}</h2>
        </div>
        <p className="mt-2 flex items-center gap-2 text-gray-400"><Clock className="w-4 h-4" aria-hidden="true" /> Unos {rutina.duracion} minutos por sesión</p>

        {rutina.motivos?.length > 0 && (
          <div className="mt-4 rounded-xl border border-uf-gold/30 bg-uf-gold/[0.07] p-4">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-uf-gold">
              <Target className="h-4 w-4" aria-hidden="true" /> Por qué este reparto
            </p>
            <ul className="mt-2 space-y-1.5">
              {rutina.motivos.map((m) => (
                <li key={m} className="flex gap-2 text-sm text-gray-300">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-uf-gold" aria-hidden="true" />{m}
                </li>
              ))}
            </ul>
          </div>
        )}

        <ul className="mt-4 space-y-2">
          {rutina.dias.map((d) => (
            <li key={d.dia} className={`rounded-xl border px-4 py-3 ${d.descanso ? 'border-gray-800 bg-gray-900/40' : 'border-gray-700 bg-gray-900'}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <CalendarDays className={`w-4 h-4 ${d.descanso ? 'text-gray-600' : 'text-uf-gold'}`} aria-hidden="true" />
                <span className="w-24 font-semibold text-white">{d.dia}</span>
                <span className={d.descanso ? 'text-gray-500' : 'font-anton uppercase tracking-wide text-uf-gold'}>{d.concepto}</span>
              </div>
              {!d.descanso && (
                <p className="mt-2 text-sm leading-relaxed text-gray-400">{d.ejercicios.join(' · ')}</p>
              )}
            </li>
          ))}
        </ul>

        {rutina.alternativas?.length > 0 && (
          <div className="mt-5">
            <p className="text-sm text-gray-400">Otros repartos que también encajan contigo:</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {rutina.alternativas.map((a) => (
                <li key={a.clave} className="flex items-center gap-3 rounded-xl border border-gray-700 bg-gray-900 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-white">{a.nombre}</span>
                    <span className="block text-xs text-gray-500">{a.encaje}% de encaje</span>
                  </span>
                  <button type="button" onClick={() => onReparto(a.clave)} className="shrink-0 rounded-full border border-uf-gold/50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-uf-gold hover:bg-uf-gold hover:text-black">
                    Usar este
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 flex items-start gap-3 rounded-xl border border-uf-gold/30 bg-uf-gold/[0.07] p-4">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-uf-gold" aria-hidden="true" />
          <p className="text-sm text-gray-300">
            <strong className="text-white">Tu rutina se ajusta contigo.</strong> Registra el peso y las repeticiones de cada ejercicio
            y en la siguiente sesión te diremos si toca subir peso, repetir o descargar.
          </p>
        </div>
        <Link to={`/mis-entrenamientos/${rutina.id}`} state={DESDE_PLAN} className="uf-btn uf-btn-primary mt-5 inline-flex items-center gap-2">
          Ver mi rutina <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </section>

      <p className="text-sm text-gray-500">
        Es un plan orientativo calculado con tus datos; no sustituye el consejo de un médico o nutricionista.
        Si tienes alguna lesión o problema de salud, consúltalo antes de empezar.
      </p>
      <button type="button" onClick={onOtro} className="uf-btn uf-btn-ghost inline-flex items-center gap-2">
        <RotateCcw className="w-4 h-4" aria-hidden="true" /> Generar otro plan
      </button>
    </div>
  );
}

export default GenerarPlan;
