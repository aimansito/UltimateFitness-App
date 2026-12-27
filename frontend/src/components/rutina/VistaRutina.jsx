// ============================================
// VISTA DE UNA RUTINA - Cabecera (autor, lugar, objetivo, nivel), resumen de la semana (días, minutos,
// ejercicios, series y zonas trabajadas), acciones (copiar a mis rutinas, compartir) y la semana día a día.
// La usa la página pública (/rutina/:id). Se ve sin cuenta; guardarla sí pide cuenta.
// ============================================
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CopyPlus, Dumbbell, LineChart, Share2 } from 'lucide-react';
import api from '../../services/api';
import { useDatosApi } from '../../services/datosPublicos';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SEO from '../common/SEO';
import MuscleMap from '../common/MuscleMap';
import ModalEjercicio from '../gym/ModalEjercicio';
import SemanaRutina from './SemanaRutina';
import { AutorRutina, BarraZonas } from './CatalogoRutinas';
import { COLOR_NIVEL, LUGARES_RUTINA, NIVELES_RUTINA, OBJETIVOS_RUTINA, clasificarRutina, zonasDe } from './etiquetas';

function Dato({ valor, texto }) {
  return (
    <div className="rounded-xl border border-uf-line bg-black/30 p-4 text-center">
      <p className="font-anton text-3xl text-uf-gold tabular-nums">{valor}</p>
      <p className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">{texto}</p>
    </div>
  );
}

// El modal de ejercicio espera los campos de la biblioteca
const comoEjercicio = (ej) => ({
  id: ej.ejercicioId,
  nombre: ej.nombre,
  descripcion: ej.descripcion,
  grupoMuscular: ej.grupo,
  tipo: ej.tipo,
  nivelDificultad: ej.nivel,
  videoUrl: ej.videoUrl,
  imagenUrl: ej.imagenUrl,
});

export default function VistaRutina({ rutinaId, volver }) {
  const { isAuthenticated, verTodo } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { datos, error, recargar } = useDatosApi(`rutina:${rutinaId}`, `/custom/rutinas/${rutinaId}/semana`);
  const [copiando, setCopiando] = useState(false);
  const [ejercicio, setEjercicio] = useState(null);

  const copiar = async () => {
    setCopiando(true);
    try {
      const r = await api.post(`/social/clonar/entrenamiento/${rutinaId}`);
      toast.success('Rutina copiada en tus entrenamientos');
      navigate(`/mis-entrenamientos/${r.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo copiar la rutina');
    } finally {
      setCopiando(false);
    }
  };

  const compartir = async () => {
    const url = `${window.location.origin}/rutina/${rutinaId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: datos.rutina.nombre, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success('Enlace copiado');
    } catch (err) {
      if (err?.name !== 'AbortError') toast.error('No se pudo compartir el enlace');
    }
  };

  if (error) {
    const noExiste = [403, 404].includes(error.response?.status);
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-uf-darker px-4">
        <div className="text-center">
          <Dumbbell className="mx-auto h-14 w-14 text-gray-700" aria-hidden="true" />
          <h1 className="mt-4 font-anton text-3xl uppercase text-white">{noExiste ? 'Rutina no encontrada' : 'No se pudo cargar'}</h1>
          <p className="mt-2 text-gray-400">
            {noExiste ? 'No existe o es privada.' : 'El servidor puede tardar unos segundos en despertar. Prueba otra vez.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!noExiste && (
              <button type="button" onClick={recargar} className="uf-btn uf-btn-primary inline-flex">Reintentar</button>
            )}
            <Link to={volver.to} className={`uf-btn inline-flex ${noExiste ? 'uf-btn-primary' : 'uf-btn-ghost'}`}>{volver.texto}</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!datos) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-uf-darker" role="status">
        <div className="h-14 w-14 animate-spin rounded-full border-b-4 border-t-4 border-uf-gold" />
        <span className="sr-only">Cargando rutina</span>
      </div>
    );
  }

  const { rutina, semana } = datos;
  const { lugar, objetivo } = clasificarRutina(rutina);
  const zonas = zonasDe(semana.grupos);
  // En la figura, solo las zonas concretas (cardio y cuerpo completo lo pintarían todo)
  const zonasFigura = zonas.map((z) => z.id).filter((id) => id !== 'cardio' && id !== 'fullbody');

  return (
    <div className="min-h-screen bg-uf-darker py-8 sm:py-12">
      <SEO
        title={rutina.nombre}
        description={`${rutina.nombre}: ${semana.diasEntreno} días por semana, con cada ejercicio, sus series, repeticiones y descansos.`}
        noindex={!rutina.esPublica}
      />
      <div className="container mx-auto max-w-5xl px-4">
        <Link to={volver.to} className="inline-flex items-center gap-2 text-sm font-semibold text-uf-gold transition hover:text-white">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {volver.texto}
        </Link>

        <header className="mt-5">
          <div className="flex flex-wrap items-center gap-2">
            <AutorRutina autor={rutina.esMia && rutina.autor?.tipo !== 'oficial' ? { tipo: 'propia' } : rutina.autor} chip />
            <span className="uf-chip">{LUGARES_RUTINA[lugar]}</span>
            <span className="uf-chip">{OBJETIVOS_RUTINA[objetivo]}</span>
            {rutina.nivel && (
              <span className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${COLOR_NIVEL[rutina.nivel] || 'border-uf-line text-gray-400'}`}>
                {NIVELES_RUTINA[rutina.nivel] || rutina.nivel}
              </span>
            )}
          </div>
          <h1 className="mt-3 font-anton text-4xl uppercase leading-tight text-white sm:text-5xl">{rutina.nombre}</h1>
          {rutina.descripcion && <p className="mt-3 max-w-3xl leading-relaxed text-gray-400">{rutina.descripcion}</p>}
        </header>

        <div className="uf-card mt-6 grid gap-6 p-5 sm:p-6 md:grid-cols-[1fr_220px] md:items-center">
          <div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Dato valor={semana.diasEntreno} texto={semana.diasEntreno === 1 ? 'día por semana' : 'días por semana'} />
              <Dato valor={rutina.duracion ? `${rutina.duracion}'` : '-'} texto="min por sesión" />
              <Dato valor={semana.ejercicios} texto="ejercicios" />
              <Dato valor={semana.series} texto="series a la semana" />
            </div>
            {zonas.length > 0 && (
              <>
                <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-gray-500">Series por zona</p>
                <BarraZonas grupos={semana.grupos} className="mt-2" />
                <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3">
                  {zonas.map((z) => (
                    <li key={z.id} className="flex items-center gap-2 text-gray-300">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${z.color}`} aria-hidden="true" />
                      <span className="flex-1 truncate">{z.nombre}</span>
                      <span className="tabular-nums text-gray-500">{z.series}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          {zonasFigura.length > 0 && (
            <MuscleMap grupos={zonasFigura} vista="ambas" className="mx-auto h-48 w-full max-w-[220px]" />
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          {rutina.esMia ? (
            <Link to={`/mis-entrenamientos/${rutina.id}`} className="uf-btn uf-btn-primary inline-flex items-center gap-2">
              <LineChart className="h-4 w-4" aria-hidden="true" /> Entrenar y apuntar mi progreso
            </Link>
          ) : isAuthenticated ? (
            <button type="button" onClick={copiar} disabled={copiando} className="uf-btn uf-btn-primary inline-flex items-center gap-2">
              <CopyPlus className="h-4 w-4" aria-hidden="true" /> {copiando ? 'Copiando...' : 'Copiar a mis rutinas'}
            </button>
          ) : (
            <Link to="/register" className="uf-btn uf-btn-primary inline-flex items-center gap-2">
              <CopyPlus className="h-4 w-4" aria-hidden="true" /> Regístrate gratis para guardarla
            </Link>
          )}
          {rutina.esPublica && (
            <button type="button" onClick={compartir} className="uf-btn uf-btn-ghost inline-flex items-center gap-2">
              <Share2 className="h-4 w-4" aria-hidden="true" /> Compartir
            </button>
          )}
        </div>

        <h2 className="mt-10 mb-4 font-anton text-2xl uppercase text-white sm:text-3xl">
          La semana <span className="text-uf-gold">día a día</span>
        </h2>
        <SemanaRutina semana={semana} onEjercicio={(ej) => setEjercicio(comoEjercicio(ej))} />

        <p className="mt-8 text-xs leading-relaxed text-gray-500">
          Calienta 5-10 minutos antes de empezar y elige un peso con el que mantengas la técnica en todas las series.
          Si tienes una lesión o una condición médica, consulta antes con un profesional.
        </p>
      </div>

      {ejercicio && <ModalEjercicio ejercicio={ejercicio} onClose={() => setEjercicio(null)} isPremium={verTodo} />}
    </div>
  );
}
