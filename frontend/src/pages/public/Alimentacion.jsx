// ============================================
// ALIMENTACIÓN - Catálogo de dietas completas (7 días, platos e ingredientes con sus macros)
// ============================================
import { FlaskConical, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCatalogo } from '../../services/datosPublicos';
import SEO from '../../components/common/SEO';
import PageHeader from '../../components/common/PageHeader';
import AvisoPlanGratis from '../../components/common/AvisoPlanGratis';
import CatalogoDietas from '../../components/dieta/CatalogoDietas';

const SUPLEMENTOS = [
  { nombre: 'Whey Protein Isolate', categoria: 'Proteína', descripcion: 'Proteína de suero aislada de máxima pureza', premium: false },
  { nombre: 'Creatina Monohidrato', categoria: 'Creatina', descripcion: 'Creatina pura micronizada de grado farmacéutico', premium: false },
  { nombre: 'Pre-Workout Extreme', categoria: 'Pre-entreno', descripcion: 'Fórmula avanzada con cafeína y beta-alanina', premium: true },
];

function Alimentacion() {
  const { verTodo } = useAuth();
  // Al momento con la última copia guardada; se actualiza cuando responde el servidor
  const { datos: dietas, cargando } = useCatalogo('dietas');

  return (
    <div className="min-h-screen bg-uf-darker">
      <SEO
        title="Dietas completas con sus macros"
        description="Dietas de 7 días con cada plato, sus ingredientes y sus calorías y macros. Filtra por objetivo, forma de comer y calorías."
        keywords="dietas fitness, nutricion deportiva, perder grasa, volumen, dieta vegana, dieta sin gluten, macros"
      />

      <PageHeader
        eyebrow="Nutrición"
        title="Dietas"
        highlight="Completas"
        subtitle="Cada dieta trae los 7 días, cada plato con sus ingredientes en gramos y las calorías y macros ya calculados. Filtra por objetivo, forma de comer y calorías."
      />

      <div className="container mx-auto px-4 py-10 sm:py-12">
        <section className="mb-20" aria-labelledby="catalogo-dietas">
          <div className="mb-6">
            <span className="uf-eyebrow">Catálogo</span>
            <h2 id="catalogo-dietas" className="mt-3 font-anton text-3xl uppercase text-white md:text-4xl">
              Encuentra tu <span className="uf-text-gold">dieta</span>
            </h2>
          </div>
          {/* Primero las recomendadas; la invitación a registrarse va después */}
          <CatalogoDietas
            dietas={dietas}
            cargando={cargando}
            enlace={(id) => `/dieta/${id}`}
            aviso={<AvisoPlanGratis titulo="¿Prefieres una dieta hecha para ti?" className="mb-10" />}
          />
        </section>

        {/* SUPLEMENTOS */}
        <section>
          <div className="mb-8">
            <span className="uf-eyebrow">Complementa</span>
            <h2 className="mt-3 font-anton text-3xl uppercase text-white md:text-4xl">
              <span className="uf-text-gold">Suplementos</span> Recomendados
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {SUPLEMENTOS.map((suplemento) => {
              const bloqueado = suplemento.premium && !verTodo;
              return (
                <div key={suplemento.nombre} className="uf-card flex items-start gap-4 p-6">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-uf-gold/30 bg-uf-gold/10 text-uf-gold">
                    {bloqueado ? <Lock className="h-5 w-5" /> : <FlaskConical className="h-5 w-5" />}
                  </span>
                  <div>
                    <span className="uf-chip">{suplemento.categoria}</span>
                    <h3 className="mt-3 font-anton text-xl uppercase text-white">{suplemento.nombre}</h3>
                    <p className="mt-1 text-sm text-uf-muted">{suplemento.descripcion}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

export default Alimentacion;
