// ============================================
// DETALLE DE UNA DIETA (Mis dietas) - La semana completa con sus platos, ingredientes y macros
// ============================================
import { useLocation, useParams } from 'react-router-dom';
import VistaDieta from '../../components/dieta/VistaDieta';

function DetalleDieta() {
  const { dietaId } = useParams();
  const { state } = useLocation();
  // «Volver» lleva a donde estaba (inicio, catálogo…); si entró directo, a sus dietas
  const volver = state?.volver?.to ? state.volver : { to: '/mis-dietas', texto: 'Volver a mis dietas' };
  return <VistaDieta key={dietaId} dietaId={dietaId} volver={volver} />;
}

export default DetalleDieta;
