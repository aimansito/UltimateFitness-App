// ============================================
// ALIMENTACIÓN - Catálogo de dietas completas (7 días, platos e ingredientes con sus macros)
// ============================================
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FlaskConical, Gift, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import SEO from '../../components/common/SEO';
import PageHeader from '../../components/common/PageHeader';
import Reveal from '../../components/common/Reveal';
import CatalogoDietas from '../../components/dieta/CatalogoDietas';

const SUPLEMENTOS = [
  { nombre: 'Whey Protein Isolate', categoria: 'Proteína', descripcion: 'Proteína de suero aislada de máxima pureza', premium: false },
  { nombre: 'Creatina Monohidrato', categoria: 'Creatina', descripcion: 'Creatina pura micronizada de grado farmacéutico', premium: false },
  { nombre: 'Pre-Workout Extreme', categoria: 'Pre-entreno', descripcion: 'Fórmula avanzada con cafeína y beta-alanina', premium: true },
];

function Alimentacion() {
  const { accesoCompleto: isPremium, isAuthenticated } = useAuth();
  const [dietas, setDietas] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    api.get('/custom/dietas/publicas')
      .then((r) => setDietas(r.data?.dietas || []))
      .catch(() => setDietas([]))
      .finally(() => setCargando(false));
  }, []);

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
        {!isAuthenticated && (
          <Reveal className="mb-8">
            <Link
              to="/register"
              className="group flex flex-col gap-3 rounded-2xl border border-uf-gold/50 bg-uf-gold/[0.07] p-5 transition hover:bg-uf-gold/[0.12] sm:flex-row sm:items-center sm:p-6"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-uf-gold text-black">
                <Gift className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="flex-1">
                <span className="block font-anton text-xl uppercase text-white">¿Prefieres una dieta hecha para ti?</span>
                <span className="mt-1 block text-sm text-gray-300">
                  Regístrate gratis y te preparamos tu dieta y tu rutina con tu peso, tu altura, tu día a día y tu objetivo.
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-uf-gold">
                Quiero mi plan <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </Link>
          </Reveal>
        )}

        <section className="mb-20" aria-labelledby="catalogo-dietas">
          <div className="mb-6">
            <span className="uf-eyebrow">Catálogo</span>
            <h2 id="catalogo-dietas" className="mt-3 font-anton text-3xl uppercase text-white md:text-4xl">
              Encuentra tu <span className="uf-text-gold">dieta</span>
            </h2>
          </div>
          <CatalogoDietas dietas={dietas} cargando={cargando} enlace={(id) => `/dieta/${id}`} />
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
              const bloqueado = suplemento.premium && !isPremium;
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
