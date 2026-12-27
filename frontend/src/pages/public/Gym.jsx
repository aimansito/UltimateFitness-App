// ============================================
// GYM - Catálogo de rutinas completas y biblioteca de ejercicios (todo visible sin cuenta)
// ============================================
import SeccionRutinas from '../../components/rutina/SeccionRutinas';
import BibliotecaEjercicios from '../../components/gym/BibliotecaEjercicios';

const EJERCICIOS_MUESTRA = [
  {
    id: 1,
    nombre: 'Press de Banca',
    descripcion: 'Ejercicio fundamental para el desarrollo del pecho',
    grupoMuscular: 'pecho',
    tipo: 'compuesto',
    nivelDificultad: 'intermedio',
    valoracionPromedio: 4.8,
    totalValoraciones: 245,
    videoUrl: null,
  },
  {
    id: 2,
    nombre: 'Sentadillas',
    descripcion: 'El rey de los ejercicios para piernas',
    grupoMuscular: 'piernas',
    tipo: 'compuesto',
    nivelDificultad: 'intermedio',
    valoracionPromedio: 4.9,
    totalValoraciones: 312,
    videoUrl: null,
  },
  {
    id: 3,
    nombre: 'Dominadas',
    descripcion: 'Ejercicio completo para la espalda',
    grupoMuscular: 'espalda',
    tipo: 'compuesto',
    nivelDificultad: 'avanzado',
    valoracionPromedio: 4.7,
    totalValoraciones: 198,
    videoUrl: null,
  },
  {
    id: 4,
    nombre: 'Curl de Bíceps',
    descripcion: 'Aislamiento para el desarrollo de bíceps',
    grupoMuscular: 'biceps',
    tipo: 'aislamiento',
    nivelDificultad: 'principiante',
    valoracionPromedio: 4.5,
    totalValoraciones: 167,
    videoUrl: null,
  },
  {
    id: 5,
    nombre: 'Press Militar',
    descripcion: 'Press de hombro de pie con barra, básico de fuerza para deltoides',
    grupoMuscular: 'hombros',
    tipo: 'compuesto',
    nivelDificultad: 'avanzado',
    valoracionPromedio: 4.7,
    totalValoraciones: 198,
    videoUrl: null,
  },
  {
    id: 6,
    nombre: 'Plancha Abdominal',
    descripcion: 'Isométrico de core manteniendo el cuerpo alineado',
    grupoMuscular: 'core',
    tipo: 'aislamiento',
    nivelDificultad: 'principiante',
    valoracionPromedio: 4.7,
    totalValoraciones: 289,
    videoUrl: null,
  },
];

function Gym() {
  return (
    <BibliotecaEjercicios
      seo={{
        title: 'Rutinas de gimnasio y ejercicios',
        description:
          'Rutinas completas de 2 a 6 días para ganar músculo, perder grasa o ganar fuerza, con cada ejercicio, sus series, repeticiones y descansos. Y la biblioteca de ejercicios por grupo muscular.',
        keywords:
          'rutinas gimnasio, rutina fullbody, rutina torso pierna, ejercicios gimnasio, rutina ganar musculo, rutina perder grasa',
      }}
      eyebrow="Gym training"
      title="Rutinas y"
      highlight="Ejercicios"
      subtitle="Rutinas completas para el gimnasio y en casa, con cada día, cada ejercicio y sus series. Y todos los ejercicios con la zona que trabajan."
      ejerciciosMuestra={EJERCICIOS_MUESTRA}
      intro={<SeccionRutinas volver={{ to: '/gym', texto: 'Volver a las rutinas' }} />}
    />
  );
}

export default Gym;
