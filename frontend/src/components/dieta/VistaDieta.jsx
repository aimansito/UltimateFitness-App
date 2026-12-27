// ============================================
// VISTA DE UNA DIETA - Cabecera (autor, objetivo, estilo), media diaria de calorías y macros,
// acciones (copiar a mis dietas, compartir) y la semana completa día a día.
// La usan la página pública (/dieta/:id) y la de Mis dietas (/mis-dietas/:id).
// ============================================
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, CopyPlus, Share2, User, Users, UtensilsCrossed } from 'lucide-react';
import api from '../../services/api';
import { useDatosApi } from '../../services/datosPublicos';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SEO from '../common/SEO';
import SemanaDieta, { ResumenMacros } from './SemanaDieta';
import { ESTILOS_DIETA, OBJETIVOS_DIETA } from './etiquetas';

function Autor({ autor, esMia }) {
  if (autor?.tipo === 'oficial') {
    return (
      <span className="uf-chip border-uf-gold/40 bg-uf-gold/10 text-uf-gold">
        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Ultimate Fitness
      </span>
    );
  }
  if (autor?.tipo === 'entrenador') {
    return (
      <span className="uf-chip">
        <User className="h-3.5 w-3.5" aria-hidden="true" /> Entrenador{autor.nombre ? ` · ${autor.nombre}` : ''}
      </span>
    );
  }
  return (
    <span className="uf-chip">
      {esMia ? <User className="h-3.5 w-3.5" aria-hidden="true" /> : <Users className="h-3.5 w-3.5" aria-hidden="true" />}
      {esMia ? 'Tu dieta' : 'Comunidad'}
    </span>
  );
}

export default function VistaDieta({ dietaId, volver }) {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  // Al momento con la última copia guardada; se actualiza cuando responde el servidor
  const { datos, error, recargar } = useDatosApi(`dieta:${dietaId}`, `/custom/dietas/${dietaId}/semana`);
  const [copiando, setCopiando] = useState(false);

  const copiar = async () => {
    setCopiando(true);
    try {
      const r = await api.post(`/social/clonar/dieta/${dietaId}`);
      toast.success('Dieta copiada en tus dietas');
      navigate(`/mis-dietas/${r.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'No se pudo copiar la dieta');
    } finally {
      setCopiando(false);
    }
  };

  const compartir = async () => {
    const url = `${window.location.origin}/dieta/${dietaId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: datos.dieta.nombre, url });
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
          <UtensilsCrossed className="mx-auto h-14 w-14 text-gray-700" aria-hidden="true" />
          <h1 className="mt-4 font-anton text-3xl uppercase text-white">{noExiste ? 'Dieta no encontrada' : 'No se pudo cargar'}</h1>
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
        <span className="sr-only">Cargando dieta</span>
      </div>
    );
  }

  const { dieta, semana } = datos;

  return (
    <div className="min-h-screen bg-uf-darker py-8 sm:py-12">
      <SEO
        title={dieta.nombre}
        description={`${dieta.nombre}: ${Math.round(semana.media.calorias)} kcal al día de media, con los platos de cada día y sus ingredientes.`}
        noindex={!dieta.esPublica}
      />
      <div className="container mx-auto max-w-5xl px-4">
        <Link to={volver.to} className="inline-flex items-center gap-2 text-sm font-semibold text-uf-gold transition hover:text-white">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {volver.texto}
        </Link>

        <header className="mt-5">
          <div className="flex flex-wrap items-center gap-2">
            <Autor autor={dieta.autor} esMia={dieta.esMia} />
            {dieta.objetivo && <span className="uf-chip">{OBJETIVOS_DIETA[dieta.objetivo]}</span>}
            <span className="uf-chip">{ESTILOS_DIETA[dieta.estilo] || 'Omnívora'}</span>
          </div>
          <h1 className="mt-3 font-anton text-4xl uppercase leading-tight text-white sm:text-5xl">{dieta.nombre}</h1>
          {dieta.descripcion && <p className="mt-3 max-w-3xl leading-relaxed text-gray-400">{dieta.descripcion}</p>}
        </header>

        <div className="uf-card mt-6 p-5 sm:p-6">
          <ResumenMacros totales={semana.media} etiqueta="Media diaria" />
          <p className="mt-3 text-xs text-gray-500">
            {semana.diasConPlatos} {semana.diasConPlatos === 1 ? 'día' : 'días'} con platos · {semana.totalPlatos} platos en la semana
          </p>
        </div>

        {(!dieta.esMia || dieta.esPublica) && (
          <div className="mt-4 flex flex-wrap gap-3">
            {!dieta.esMia && (isAuthenticated ? (
              <button type="button" onClick={copiar} disabled={copiando} className="uf-btn uf-btn-primary inline-flex items-center gap-2">
                <CopyPlus className="h-4 w-4" aria-hidden="true" /> {copiando ? 'Copiando...' : 'Copiar a mis dietas'}
              </button>
            ) : (
              <Link to="/register" className="uf-btn uf-btn-primary inline-flex items-center gap-2">
                <CopyPlus className="h-4 w-4" aria-hidden="true" /> Regístrate gratis para guardarla
              </Link>
            ))}
            {dieta.esPublica && (
              <button type="button" onClick={compartir} className="uf-btn uf-btn-ghost inline-flex items-center gap-2">
                <Share2 className="h-4 w-4" aria-hidden="true" /> Compartir
              </button>
            )}
          </div>
        )}

        <h2 className="mt-10 mb-4 font-anton text-2xl uppercase text-white sm:text-3xl">
          La semana <span className="text-uf-gold">día a día</span>
        </h2>
        <SemanaDieta semana={semana} />

        <p className="mt-8 text-xs leading-relaxed text-gray-500">
          Calorías y macros calculados con los gramos de cada ingrediente. Es una guía orientativa y no sustituye el consejo
          de un médico o un nutricionista.
        </p>
      </div>
    </div>
  );
}
