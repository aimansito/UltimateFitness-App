// ============================================
// DETALLE DE UNA DIETA (Mis dietas) - La semana completa con sus platos, ingredientes y macros
// ============================================
import { useParams } from 'react-router-dom';
import VistaDieta from '../../components/dieta/VistaDieta';

function DetalleDieta() {
  const { dietaId } = useParams();
  return <VistaDieta key={dietaId} dietaId={dietaId} volver={{ to: '/mis-dietas', texto: 'Volver a mis dietas' }} />;
}

export default DetalleDieta;
