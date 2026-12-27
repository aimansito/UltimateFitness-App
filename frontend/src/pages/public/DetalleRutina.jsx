// ============================================
// DETALLE DE UNA RUTINA (pública) - La semana completa con cada ejercicio, sus series y descansos
// ============================================
import { useLocation, useParams } from 'react-router-dom';
import VistaRutina from '../../components/rutina/VistaRutina';

function DetalleRutina() {
  const { id } = useParams();
  const { state } = useLocation();
  // Vuelve a donde se abrió (/gym, /workout, Mis entrenamientos); si se entra por un enlace, a /gym
  const volver = state?.volver?.to ? state.volver : { to: '/gym', texto: 'Ver más rutinas' };
  return <VistaRutina key={id} rutinaId={id} volver={volver} />;
}

export default DetalleRutina;
