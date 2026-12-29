// Sección "Rutinas completas" de /gym y /workout: el catálogo público, visible sin cuenta.
import { useCatalogo } from '../../services/datosPublicos';
import AvisoPlanGratis from '../common/AvisoPlanGratis';
import CatalogoRutinas from './CatalogoRutinas';

export default function SeccionRutinas({ lugarInicial = 'todos', lugaresRecomendados = null, volver }) {
  const { datos, cargando, error, recargar } = useCatalogo('rutinas');
  return (
    <section aria-labelledby="catalogo-rutinas">
      <div className="mb-6">
        <span className="uf-eyebrow">Catálogo</span>
        <h2 id="catalogo-rutinas" className="mt-3 font-anton text-3xl uppercase text-white md:text-4xl">
          Rutinas <span className="uf-text-gold">completas</span>
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-uf-muted">
          Cada rutina trae la semana entera: qué toca cada día, los ejercicios en orden, las series, las repeticiones y el
          descanso. Filtra por objetivo, dónde entrenas, días y nivel.
        </p>
      </div>
      <CatalogoRutinas
        rutinas={datos}
        cargando={cargando}
        error={error}
        onReintentar={recargar}
        enlace={(id) => `/rutina/${id}`}
        estadoEnlace={volver ? { volver } : undefined}
        lugarInicial={lugarInicial}
        lugaresRecomendados={lugaresRecomendados}
        // Primero las recomendadas; la invitación a registrarse va después
        aviso={
          <AvisoPlanGratis
            titulo="¿Prefieres una rutina hecha para ti?"
            texto="Regístrate gratis y te preparamos tu rutina y tu dieta con tus días, tu nivel, dónde entrenas y tu objetivo."
            className="mb-10"
          />
        }
      />
    </section>
  );
}
