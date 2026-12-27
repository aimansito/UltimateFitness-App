// Invitación suave (solo visitantes) a pedir el plan gratis: no tapa ni bloquea nada de la página.
import { Link } from 'react-router-dom';
import { ArrowRight, Gift } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AvisoPlanGratis({
  titulo = '¿Prefieres un plan hecho para ti?',
  texto = 'Regístrate gratis y te preparamos tu dieta y tu rutina con tu peso, tu altura, tu día a día y tu objetivo.',
  className = 'mb-8',
}) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return null;
  return (
    <Link
      to="/register"
      className={`group flex flex-col gap-3 rounded-2xl border border-uf-gold/50 bg-uf-gold/[0.07] p-5 transition hover:bg-uf-gold/[0.12] sm:flex-row sm:items-center sm:p-6 ${className}`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-uf-gold text-black">
        <Gift className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="flex-1">
        <span className="block font-anton text-xl uppercase text-white">{titulo}</span>
        <span className="mt-1 block text-sm text-gray-300">{texto}</span>
      </span>
      <span className="inline-flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-uf-gold">
        Quiero mi plan <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
      </span>
    </Link>
  );
}
