// ============================================
// DETALLE DE UNA DIETA (pública) - La semana completa con sus platos, ingredientes y macros
// ============================================
import { useParams } from 'react-router-dom';
import VistaDieta from '../../components/dieta/VistaDieta';

function DetalleDieta() {
  const { id } = useParams();
  return <VistaDieta key={id} dietaId={id} volver={{ to: '/alimentacion', texto: 'Volver a las dietas' }} />;
}

export default DetalleDieta;
