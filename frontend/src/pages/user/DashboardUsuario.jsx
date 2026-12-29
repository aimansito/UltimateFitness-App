// ============================================
// INICIO DEL USUARIO - Con la sesión iniciada, «/» muestra esto en vez de la portada: sus datos,
// su plan (lo que toca hoy de rutina y de dieta), su semana, la comunidad y accesos a todo lo suyo.
// El plan llega de GET /custom/plan/resumen (el automático más reciente o su última rutina y dieta).
// ============================================
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, Award, Calculator, CalendarDays, ChefHat, ChevronRight, Clock, Dumbbell, Moon, Pencil,
  Play, RotateCcw, Search, Sparkles, Target, TrendingUp, User, Utensils, X, Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import solicitudesService from '../../services/solicitudesService';
import { urlFoto } from '../../services/socialService';
import { EntrenadorCard } from '../../components/user/EntrenadorCard';
import PanelSocial from '../../components/social/PanelSocial';
import BienvenidaPlan from '../../components/user/BienvenidaPlan';
import SEO from '../../components/common/SEO';
import { formatoKcal } from '../../components/dieta/etiquetas';
import { ENTRENADORES, PAGOS } from '../../config/funciones';

const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
const NOMBRES_DIA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const LETRAS_DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const COMIDAS = {
  desayuno: 'Desayuno',
  media_manana: 'Media mañana',
  almuerzo: 'Almuerzo',
  merienda: 'Merienda',
  post_entreno: 'Post-entreno',
  cena: 'Cena',
};
const OBJETIVOS = {
  perdida_peso: 'Perder grasa',
  ganancia_muscular: 'Ganar músculo',
  mantenimiento: 'Mantener mi peso',
  cuidar_alimentacion: 'Tonificar y comer mejor',
  rendimiento: 'Mejorar mi rendimiento',
};
const ACTIVIDADES = {
  sedentario: 'Sedentaria',
  ligero: 'Ligera',
  moderado: 'Moderada',
  intenso: 'Intensa',
  muy_intenso: 'Muy intensa',
};
// Al abrir la rutina o la dieta desde aquí, su botón «Volver» trae de vuelta al inicio
const DESDE_INICIO = { volver: { to: '/', texto: 'Volver al inicio' } };

// 1 = lunes … 7 = domingo, como guarda el servidor los días de la rutina
const diaSemanaHoy = () => ((new Date().getDay() + 6) % 7) + 1;
const coma = (n, decimales = 1) =>
  n === null || n === undefined ? null : String(Math.round(n * 10 ** decimales) / 10 ** decimales).replace('.', ',');

function haceCuanto(fecha) {
  if (!fecha) return null;
  const [a, m, d] = fecha.split('-').map(Number);
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(a, m - 1, d).getTime()) / 86400000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  return `el ${d}/${m}/${a}`;
}

function DashboardUsuario() {
  const { user, accesoCompleto: isPremium } = useAuth();
  const [resumen, setResumen] = useState(null);
  const [error, setError] = useState(false);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let vigente = true;
    api
      .get('/custom/plan/resumen')
      .then((r) => {
        if (!vigente) return;
        setResumen(r.data);
        setError(false);
      })
      .catch(() => vigente && setError(true));
    return () => {
      vigente = false;
    };
  }, [recarga]);

  const perfil = resumen?.perfil;
  const rutina = resumen?.rutina;
  const dieta = resumen?.dieta;
  const tienePlan = Boolean(rutina || dieta);
  const fechaLarga = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const fecha = fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1);
  const foto = urlFoto(perfil?.foto_url);
  const objetivo = OBJETIVOS[perfil?.objetivo ?? user?.objetivo];

  return (
    <div className="relative min-h-screen overflow-hidden bg-uf-darker px-4 py-8 sm:py-12">
      <SEO title="Mi inicio" description="Tu plan, tus datos y tu progreso en Ultimate Fitness." noindex />
      <div className="uf-glow -z-0 right-[5%] top-0 h-[420px] w-[420px]" aria-hidden="true" />
      <BienvenidaPlan usuarioId={user?.id} />

      <div className="relative z-10 mx-auto max-w-7xl space-y-6">
        {/* Saludo */}
        <header className="uf-card relative overflow-hidden p-6 sm:p-8">
          <div className="uf-grid-bg absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              {foto ? (
                <img src={foto} alt="" className="h-16 w-16 shrink-0 rounded-full border-2 border-uf-gold object-cover" />
              ) : (
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-uf-gold font-anton text-3xl uppercase text-black" aria-hidden="true">
                  {(user?.nombre || '?').charAt(0)}
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm text-uf-muted">{fecha}</p>
                <h1 className="truncate font-anton text-4xl uppercase leading-tight text-white sm:text-5xl">
                  Hola, <span className="uf-text-gold">{user?.nombre}</span>
                </h1>
                {objetivo && (
                  <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-gray-300">
                    <Target className="h-4 w-4 text-uf-gold" aria-hidden="true" /> Tu objetivo: <strong className="text-white">{objetivo}</strong>
                  </p>
                )}
              </div>
            </div>
            {resumen && !tienePlan && (
              <Link to="/mi-plan-automatico" className="uf-btn uf-btn-primary shrink-0">
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Crear mi plan gratis
              </Link>
            )}
          </div>
        </header>

        {/* Tu plan */}
        {error ? (
          <div className="uf-card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <p className="text-gray-300">No hemos podido cargar tu plan. Comprueba tu conexión.</p>
            <button type="button" onClick={() => setRecarga((n) => n + 1)} className="uf-btn uf-btn-ghost">
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reintentar
            </button>
          </div>
        ) : !resumen ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-busy="true">
            <div className="uf-card h-80 animate-pulse" />
            <div className="uf-card h-80 animate-pulse" />
          </div>
        ) : !tienePlan ? (
          <BannerPlan />
        ) : (
          <section aria-labelledby="titulo-plan">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <h2 id="titulo-plan" className="font-anton text-2xl uppercase text-white">Tu plan</h2>
              <Link to="/mi-plan-automatico" className="inline-flex items-center gap-1.5 text-sm font-semibold text-uf-gold hover:text-white">
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Rehacer mi plan
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {rutina ? <HoyEntrenas rutina={rutina} /> : <SinParte tipo="rutina" />}
              {dieta ? <HoyComes dieta={dieta} /> : <SinParte tipo="dieta" />}
            </div>
          </section>
        )}

        {/* Tus datos y tu semana */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <TusDatos perfil={perfil} cargando={!resumen && !error} />
          <TuSemana entrenos={resumen?.entrenos} rutina={rutina} cargando={!resumen && !error} />
        </div>

        {ENTRENADORES && isPremium && <BloqueEntrenador />}

        <PanelSocial />

        {/* Accesos */}
        <nav aria-label="Accesos rápidos" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Acceso to="/mis-entrenamientos" icono={Dumbbell} texto="Mis rutinas" />
          <Acceso to="/mis-dietas" icono={Utensils} texto="Mis dietas" />
          <Acceso to="/mis-platos" icono={ChefHat} texto="Mis platos" />
          <Acceso to="/progreso" icono={TrendingUp} texto="Mi progreso" />
          <Acceso to="/calculadora" icono={Calculator} texto="Calculadora" />
          <Acceso to="/perfil/datos" icono={User} texto="Mis datos" />
        </nav>

        {PAGOS && !isPremium && (
          <div className="uf-card relative overflow-hidden border-dashed border-uf-gold p-8 text-center sm:p-10">
            <Award className="mx-auto mb-5 text-uf-gold" size={56} aria-hidden="true" />
            <h2 className="font-anton text-3xl uppercase text-white">Lleva tus resultados al siguiente nivel</h2>
            <p className="mx-auto mb-7 mt-3 max-w-xl text-gray-400">
              Obtén un entrenador personal, planes de dieta a medida y rutinas exclusivas con el Plan Premium.
            </p>
            <Link to="/upgrade-premium" className="uf-btn uf-btn-primary inline-flex">
              <Zap className="h-5 w-5" aria-hidden="true" /> Ver beneficios Premium
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/* =======================================
   PLAN: rutina y dieta de hoy
======================================= */

function HoyEntrenas({ rutina }) {
  const hoy = diaSemanaHoy();
  const porDia = Object.fromEntries(rutina.dias.map((d) => [d.dia_semana, d]));
  const deHoy = porDia[hoy];
  const entrenaHoy = deHoy && !deHoy.descanso;
  const sesiones = rutina.dias.filter((d) => !d.descanso);
  // Siguiente día con entreno a partir de mañana (dando la vuelta a la semana)
  const siguiente = [1, 2, 3, 4, 5, 6, 7]
    .map((n) => porDia[((hoy - 1 + n) % 7) + 1])
    .find((d) => d && !d.descanso);

  return (
    <article className="uf-card flex min-w-0 flex-col p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
          <Dumbbell className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-widest text-uf-muted">Tu rutina</p>
          <h3 className="truncate font-semibold text-white">{rutina.nombre}</h3>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-uf-line bg-black/30 p-5">
        {entrenaHoy ? (
          <>
            <p className="text-xs font-bold uppercase tracking-widest text-uf-gold">Hoy toca</p>
            <p className="mt-1 font-anton text-3xl uppercase text-white">{deHoy.concepto}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-gray-400">
              <span>{deHoy.ejercicios} ejercicios</span>
              {rutina.duracion && (
                <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" /> {rutina.duracion} min</span>
              )}
            </p>
          </>
        ) : (
          <>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-gray-400">
              <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Hoy descansas
            </p>
            {siguiente ? (
              <p className="mt-1 text-gray-300">
                Próximo entreno: <strong className="text-white">{NOMBRES_DIA[siguiente.dia_semana - 1]}</strong> · {siguiente.concepto}
              </p>
            ) : (
              <p className="mt-1 text-gray-300">Tu rutina aún no tiene días con ejercicios.</p>
            )}
          </>
        )}
      </div>

      {/* La semana de la rutina */}
      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Tu semana de entreno">
        {LETRAS_DIA.map((letra, i) => {
          const d = porDia[i + 1];
          const entrena = d && !d.descanso;
          const esHoy = i + 1 === hoy;
          return (
            <li
              key={letra}
              title={`${NOMBRES_DIA[i]}: ${entrena ? d.concepto : 'descanso'}`}
              className={`flex flex-col items-center rounded-lg border py-2 text-xs font-bold ${
                esHoy ? 'border-uf-gold' : 'border-uf-line'
              } ${entrena ? 'bg-uf-gold/10 text-white' : 'bg-transparent text-gray-500'}`}
            >
              <span>{letra}</span>
              <span className={`mt-1 h-1.5 w-1.5 rounded-full ${entrena ? 'bg-uf-gold' : 'bg-gray-700'}`} aria-hidden="true" />
              <span className="sr-only">{entrena ? d.concepto : 'descanso'}</span>
            </li>
          );
        })}
      </ol>

      {sesiones.length > 0 && (
        <ul className="mt-4 divide-y divide-uf-line">
          {sesiones.map((d) => (
            <li key={d.dia_semana} className={`flex items-center gap-3 py-2 text-sm ${d.dia_semana === hoy ? 'text-white' : 'text-gray-300'}`}>
              <span className="w-24 shrink-0 text-xs uppercase tracking-wide text-uf-muted">{NOMBRES_DIA[d.dia_semana - 1]}</span>
              <span className="min-w-0 flex-1 truncate">{d.concepto}</span>
              <span className="shrink-0 text-gray-400">{d.ejercicios} ejercicios</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-col gap-3 pt-5 sm:flex-row">
        <Link to={`/mis-entrenamientos/${rutina.id}`} state={DESDE_INICIO} className="uf-btn uf-btn-primary flex-1">
          {entrenaHoy ? (
            <><Play className="h-4 w-4" aria-hidden="true" /> Empezar el entreno</>
          ) : (
            <>Ver mi rutina <ChevronRight className="h-4 w-4" aria-hidden="true" /></>
          )}
        </Link>
      </div>
    </article>
  );
}

function HoyComes({ dieta }) {
  const hoy = DIAS[diaSemanaHoy() - 1];
  const comidas = dieta.semana?.[hoy] || [];
  const totalHoy = comidas.reduce((s, c) => s + (c.calorias || 0), 0);
  const macros = [
    ['Proteína', dieta.proteinas, 'text-red-400'],
    ['Carbos', dieta.carbohidratos, 'text-blue-400'],
    ['Grasas', dieta.grasas, 'text-uf-gold'],
  ];

  return (
    <article className="uf-card flex min-w-0 flex-col p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-500/15 text-green-300">
          <Utensils className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-widest text-uf-muted">Tu dieta</p>
          <h3 className="truncate font-semibold text-white">{dieta.nombre}</h3>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-4 gap-2 text-center">
        <div className="rounded-xl border border-uf-gold/40 bg-uf-gold/10 px-1 py-2.5">
          <p className="font-anton text-xl text-uf-gold">{dieta.calorias ? formatoKcal(dieta.calorias) : '—'}</p>
          <p className="text-[10px] uppercase tracking-wider text-gray-400">kcal/día</p>
        </div>
        {macros.map(([t, v, color]) => (
          <div key={t} className="rounded-xl border border-uf-line bg-black/30 px-1 py-2.5">
            <p className={`font-anton text-xl ${color}`}>{v !== null && v !== undefined ? `${Math.round(v)} g` : '—'}</p>
            <p className="text-[10px] uppercase tracking-wider text-gray-400">{t}</p>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-widest text-uf-gold">Hoy comes</p>
        {comidas.length === 0 ? (
          <p className="mt-2 text-sm text-gray-400">Tu dieta no tiene platos para hoy.</p>
        ) : (
          <ul className="mt-2 divide-y divide-uf-line">
            {comidas.map((c, i) => (
              <li key={`${c.tipo_comida}-${c.plato_id}-${i}`} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-24 shrink-0 text-xs uppercase tracking-wide text-uf-muted">{COMIDAS[c.tipo_comida] || c.tipo_comida}</span>
                <Link to={`/plato/${c.plato_id}`} className="min-w-0 flex-1 truncate text-gray-200 hover:text-uf-gold">{c.nombre}</Link>
                {c.calorias !== null && <span className="shrink-0 tabular-nums text-gray-400">{formatoKcal(c.calorias)} kcal</span>}
              </li>
            ))}
          </ul>
        )}
        {comidas.length > 0 && (
          <p className="mt-2 text-right text-xs text-uf-muted">Total de hoy: <strong className="text-white">{formatoKcal(totalHoy)} kcal</strong></p>
        )}
      </div>

      <div className="mt-auto pt-5">
        <Link to={`/mis-dietas/${dieta.id}`} state={DESDE_INICIO} className="uf-btn uf-btn-primary w-full">
          Ver mi dieta de la semana <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

/** Tiene dieta pero no rutina (o al revés) */
function SinParte({ tipo }) {
  const rutina = tipo === 'rutina';
  const Icono = rutina ? Dumbbell : Utensils;
  return (
    <article className="uf-card flex flex-col items-center justify-center border-dashed p-8 text-center">
      <Icono className="h-10 w-10 text-gray-600" aria-hidden="true" />
      <h3 className="mt-3 font-anton text-2xl uppercase text-white">Aún no tienes {rutina ? 'rutina' : 'dieta'}</h3>
      <p className="mt-2 max-w-sm text-sm text-gray-400">
        Crea tu plan gratis y te preparamos {rutina ? 'una rutina para tus días y tu material' : 'una dieta de 7 días con tus calorías'}.
      </p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Link to="/mi-plan-automatico" className="uf-btn uf-btn-primary">
          <Sparkles className="h-4 w-4" aria-hidden="true" /> Crear mi plan
        </Link>
        <Link to={rutina ? '/crear-entrenamiento' : '/crear-dieta'} className="uf-btn uf-btn-ghost">
          Hacerla yo
        </Link>
      </div>
    </article>
  );
}

/** Sin plan todavía: lo primero que ve es cómo conseguirlo */
function BannerPlan() {
  return (
    <Link
      to="/mi-plan-automatico"
      className="group relative flex flex-col gap-5 overflow-hidden rounded-[1.25rem] border border-uf-gold/50 bg-gradient-to-r from-uf-gold/15 to-black p-6 transition hover:border-uf-gold sm:flex-row sm:items-center sm:justify-between sm:p-8"
    >
      <div className="flex min-w-0 items-center gap-4">
        <Sparkles className="h-12 w-12 shrink-0 text-uf-gold" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="font-anton text-3xl uppercase text-white">Crea tu plan gratis</h2>
          <p className="mt-1 text-gray-300">
            Responde unas preguntas y te preparamos tu rutina y tu dieta de 7 días. Se quedan guardadas aquí, en tu inicio.
          </p>
        </div>
      </div>
      <span className="uf-btn uf-btn-primary shrink-0">
        Crear mi plan <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </Link>
  );
}

/* =======================================
   DATOS Y SEMANA
======================================= */

function TusDatos({ perfil, cargando }) {
  const datos = [
    ['Peso', coma(perfil?.peso_actual), 'kg'],
    ['Altura', perfil?.altura, 'cm'],
    ['Edad', perfil?.edad, 'años'],
    ['IMC', coma(perfil?.imc), null],
    ['Grasa', coma(perfil?.porcentaje_grasa), '%'],
    ['Calorías', perfil?.calorias_diarias ? formatoKcal(perfil.calorias_diarias) : null, 'kcal/día'],
  ];
  const faltan = !cargando && datos.slice(0, 3).some(([, v]) => v === null || v === undefined);

  return (
    <section className="uf-card min-w-0 p-6 lg:col-span-2" aria-labelledby="titulo-datos">
      <div className="flex items-center justify-between gap-3">
        <h2 id="titulo-datos" className="font-anton text-2xl uppercase text-white">Tus datos</h2>
        <Link to="/perfil/datos" className="inline-flex items-center gap-1.5 text-sm font-semibold text-uf-gold hover:text-white">
          <Pencil className="h-4 w-4" aria-hidden="true" /> Editar
        </Link>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {datos.map(([t, v, unidad]) => (
          <div key={t} className="rounded-xl border border-uf-line bg-black/30 p-3">
            <dt className="text-[11px] font-bold uppercase tracking-widest text-uf-muted">{t}</dt>
            <dd className="mt-1 font-anton text-2xl text-white">
              {cargando ? (
                <span className="block h-7 w-16 animate-pulse rounded bg-white/5" />
              ) : v !== null && v !== undefined ? (
                <>
                  {v}
                  {unidad && <span className="ml-1 font-sans text-xs font-normal text-uf-muted">{unidad}</span>}
                </>
              ) : (
                <span className="text-gray-600">—</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {perfil?.nivel_actividad && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-gray-400">
          <Activity className="h-4 w-4 text-uf-gold" aria-hidden="true" /> Actividad diaria: {ACTIVIDADES[perfil.nivel_actividad] || perfil.nivel_actividad}
        </p>
      )}
      {faltan && (
        <p className="mt-3 text-sm text-gray-400">
          Completa tu peso, tu altura y tu edad para que tus calorías y tu plan sean más exactos.{' '}
          <Link to="/perfil/datos" className="font-semibold text-uf-gold hover:text-white">Completar mis datos</Link>
        </p>
      )}
    </section>
  );
}

function TuSemana({ entrenos, rutina, cargando }) {
  const objetivo = rutina ? rutina.dias.filter((d) => !d.descanso).length : 0;
  const hechos = entrenos?.semana ?? 0;
  const ultimo = haceCuanto(entrenos?.ultimo);

  return (
    <section className="uf-card flex min-w-0 flex-col p-6" aria-labelledby="titulo-semana">
      <h2 id="titulo-semana" className="font-anton text-2xl uppercase text-white">Tu semana</h2>
      {cargando ? (
        <div className="mt-4 h-24 animate-pulse rounded-xl bg-white/5" />
      ) : (
        <>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="font-anton text-5xl text-white">{hechos}</span>
            <span className="text-gray-400">{objetivo ? `de ${objetivo} días entrenados` : hechos === 1 ? 'día entrenado' : 'días entrenados'}</span>
          </p>
          {objetivo > 0 && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-800" aria-hidden="true">
              <div className="h-full rounded-full bg-uf-gold" style={{ width: `${Math.min(100, (hechos / objetivo) * 100)}%` }} />
            </div>
          )}
          <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-gray-400">
            <CalendarDays className="h-4 w-4 text-uf-gold" aria-hidden="true" />
            {ultimo ? `Último entreno registrado: ${ultimo}` : 'Aún no has registrado ningún entreno.'}
          </p>
        </>
      )}
      <Link to="/progreso" className="uf-btn uf-btn-ghost mt-auto w-full pt-3">
        Ver mi progreso <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </section>
  );
}

function Acceso({ to, icono, texto }) {
  const Icono = icono;
  return (
    <Link to={to} className="uf-card uf-card-hover group flex flex-col items-center gap-2 p-4 text-center">
      <Icono className="h-6 w-6 text-uf-gold transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
      <span className="text-xs font-bold uppercase tracking-wider text-white">{texto}</span>
    </Link>
  );
}

/* =======================================
   ENTRENADOR (solo cuando se lancen los entrenadores)
======================================= */

function BloqueEntrenador() {
  const toast = useToast();
  const [entrenador, setEntrenador] = useState(null);
  const [miSolicitud, setMiSolicitud] = useState(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const r = await api.get('/suscripciones/mi-entrenador');
        if (r.data.success) {
          if (vigente) {
            setEntrenador(r.data.entrenador);
            setMiSolicitud(null);
          }
          return;
        }
      } catch {
        // Sin entrenador asignado aún
      }
      const s = await solicitudesService.miSolicitud();
      if (vigente) {
        setEntrenador(null);
        setMiSolicitud(s.success ? s.solicitud : null);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [recarga]);

  const finalizar = async () => {
    const r = await solicitudesService.finalizar();
    if (r.success) {
      toast.success('Relación finalizada');
      setRecarga((n) => n + 1);
    } else {
      toast.error(r.error);
    }
  };

  const cancelar = async () => {
    if (!miSolicitud) return;
    const r = await solicitudesService.cancelar(miSolicitud.id);
    if (r.success) {
      toast.success('Solicitud cancelada');
      setMiSolicitud(null);
    } else {
      toast.error(r.error);
    }
  };

  if (entrenador) {
    return (
      <div className="uf-card p-1">
        <EntrenadorCard entrenador={entrenador} />
        <div className="px-6 pb-6">
          <button type="button" onClick={finalizar} className="flex items-center gap-2 text-sm font-semibold text-red-400 hover:text-red-300">
            <X className="h-4 w-4" aria-hidden="true" /> Finalizar relación
          </button>
        </div>
      </div>
    );
  }
  if (miSolicitud) {
    return (
      <div className="uf-card border-uf-gold p-6">
        <h3 className="flex items-center gap-2 text-xl font-bold text-white">
          <Clock className="h-6 w-6 text-uf-gold" aria-hidden="true" /> Solicitud pendiente
        </h3>
        <p className="mb-4 mt-2 text-gray-300">Esperando respuesta de {miSolicitud.entrenador?.nombre_completo}.</p>
        <button type="button" onClick={cancelar} className="flex items-center gap-2 text-sm font-semibold text-red-400 hover:text-red-300">
          <X className="h-4 w-4" aria-hidden="true" /> Cancelar solicitud
        </button>
      </div>
    );
  }
  return (
    <div className="uf-card border-dashed p-8 text-center">
      <Search className="mx-auto mb-4 text-uf-gold" size={40} aria-hidden="true" />
      <h3 className="text-xl font-bold text-white">Aún no tienes entrenador</h3>
      <p className="mb-6 mt-2 text-gray-400">Descubre entrenadores disponibles y solicita entrenar con el que más te convenza.</p>
      <Link to="/user/descubrir" className="uf-btn uf-btn-primary inline-flex">
        <Search className="h-5 w-5" aria-hidden="true" /> Buscar entrenador
      </Link>
    </div>
  );
}

export default DashboardUsuario;
