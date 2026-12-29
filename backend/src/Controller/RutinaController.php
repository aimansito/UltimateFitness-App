<?php

namespace App\Controller;

use App\Command\CargarContenidoCommand;
use App\Entity\Entrenador;
use App\Entity\Entrenamiento;
use App\Service\Entreno;
use App\Service\PlanesDestacados;
use App\Service\VisibilidadService;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

/**
 * Catálogo público de rutinas y la semana completa de cada una, visibles sin cuenta
 * (el equivalente de las rutas públicas de dietas en DietaController).
 */
#[Route('/api/custom/rutinas')]
class RutinaController extends AbstractController
{
    public function __construct(
        private Entreno $entreno,
        private VisibilidadService $visibilidad,
        private Connection $conn,
        private PlanesDestacados $destacados,
    ) {
    }

    /** Todas las rutinas públicas que puede ver quien consulta, con su resumen para las tarjetas */
    #[Route('/publicas', name: 'rutinas_publicas', methods: ['GET'])]
    public function publicas(): JsonResponse
    {
        $filas = $this->rutinasVisibles();
        $resumenes = $this->entreno->resumenes(array_column($filas, 'id'));

        $rutinas = [];
        foreach ($filas as $f) {
            $r = $resumenes[(int) $f['id']] ?? null;
            if (!$r || $r['dias'] === 0) {
                continue; // Sin ejercicios no hay nada que enseñar
            }
            $autor = $this->autor($f);
            $rutinas[] = [
                'id' => (int) $f['id'],
                'nombre' => $f['nombre'],
                'descripcion' => $f['descripcion'],
                'tipo' => $f['tipo'],
                'nivel' => $f['nivel_dificultad'],
                'duracion' => $f['duracion_minutos'] !== null ? (int) $f['duracion_minutos'] : null,
                'valoracionPromedio' => (float) $f['valoracion_promedio'],
                'totalValoraciones' => (int) $f['total_valoraciones'],
                'autor' => $autor,
                // Las rutinas principales del catálogo (hechas a mano): van primero y se recomiendan
                'destacada' => $autor['tipo'] === 'oficial' && $this->destacados->es('rutinas', $f['nombre']),
            ] + $r;
        }

        // Primero las destacadas; el resto mantiene el orden de la consulta (usort es estable)
        usort($rutinas, fn (array $a, array $b) => $b['destacada'] <=> $a['destacada']);

        return $this->json(['success' => true, 'total' => \count($rutinas), 'rutinas' => $rutinas]);
    }

    /** La semana completa de una rutina: días, ejercicios, series, repeticiones y descansos */
    #[Route('/{id}/semana', name: 'rutina_semana', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function semana(int $id, EntityManagerInterface $em): JsonResponse
    {
        $yo = $this->getUser();
        $item = $this->visibilidad->itemVisible($this->visibilidad->actor($yo), 'entrenamiento', $id);
        if ($item === null) {
            // El entrenador puede ver las rutinas de sus clientes aunque no sean públicas
            $rutina = $em->getRepository(Entrenamiento::class)->find($id);
            $deSuCliente = $yo instanceof Entrenador
                && $rutina?->getAsignadoAUsuario()?->getEntrenadorAsignado()?->getId() === $yo->getId();
            if (!$deSuCliente) {
                return $this->json(['success' => false, 'error' => 'Rutina no encontrada'], Response::HTTP_NOT_FOUND);
            }
        }

        $f = $this->conn->fetchAssociative(
            'SELECT e.id, e.nombre, e.descripcion, e.tipo, e.nivel_dificultad, e.duracion_minutos, e.es_publico,
                    e.valoracion_promedio, e.total_valoraciones, e.creador_id, e.creador_usuario_id,
                    en.nombre AS entrenador_nombre, en.apellidos AS entrenador_apellidos,
                    COALESCE(u.email = ?, 0) AS oficial
             FROM entrenamientos e
             LEFT JOIN entrenadores en ON en.id = e.creador_id
             LEFT JOIN usuarios u ON u.id = e.creador_usuario_id
             WHERE e.id = ?',
            [CargarContenidoCommand::EMAIL_OFICIAL, $id]
        );
        if (!$f) {
            return $this->json(['success' => false, 'error' => 'Rutina no encontrada'], Response::HTTP_NOT_FOUND);
        }

        return $this->json([
            'success' => true,
            'rutina' => [
                'id' => (int) $f['id'],
                'nombre' => $f['nombre'],
                'descripcion' => $f['descripcion'],
                'tipo' => $f['tipo'],
                'nivel' => $f['nivel_dificultad'],
                'duracion' => $f['duracion_minutos'] !== null ? (int) $f['duracion_minutos'] : null,
                'esPublica' => (bool) $f['es_publico'] && ($item['publico'] ?? false),
                'valoracionPromedio' => (float) $f['valoracion_promedio'],
                'totalValoraciones' => (int) $f['total_valoraciones'],
                'autor' => $this->autor($f),
                'esMia' => (bool) ($item['esMio'] ?? false),
            ],
            'semana' => $this->entreno->semana($id),
        ]);
    }

    private function autor(array $f): array
    {
        return match (true) {
            (bool) $f['oficial'], $f['creador_id'] === null && $f['creador_usuario_id'] === null => ['tipo' => 'oficial', 'nombre' => 'Ultimate Fitness'],
            $f['creador_usuario_id'] === null && $f['creador_id'] !== null => [
                'tipo' => 'entrenador',
                'nombre' => trim(($f['entrenador_nombre'] ?? '') . ' ' . ($f['entrenador_apellidos'] ?? '')) ?: null,
            ],
            default => ['tipo' => 'usuario', 'nombre' => null],
        };
    }

    /**
     * Rutinas públicas que puede ver quien consulta. Misma regla que VisibilidadService::itemVisible,
     * en SQL: el plan que un entrenador hizo para un cliente no es público, y la rutina de un usuario o
     * de un entrenador solo sale si su perfil lo permite.
     */
    private function rutinasVisibles(): array
    {
        $actor = $this->visibilidad->actor($this->getUser());

        return $this->conn->fetchAllAssociative(
            "SELECT e.id, e.nombre, e.descripcion, e.tipo, e.nivel_dificultad, e.duracion_minutos,
                    e.valoracion_promedio, e.total_valoraciones, e.creador_id, e.creador_usuario_id,
                    en.nombre AS entrenador_nombre, en.apellidos AS entrenador_apellidos,
                    COALESCE(u.email = :oficial, 0) AS oficial
             FROM entrenamientos e
             LEFT JOIN entrenadores en ON en.id = e.creador_id
             LEFT JOIN usuarios u ON u.id = e.creador_usuario_id
             WHERE e.es_publico = 1
               AND NOT (e.creador_usuario_id IS NULL AND e.asignado_ausuario_id IS NOT NULL)
               AND (
                    :admin = 1
                    OR (e.creador_id IS NULL AND e.creador_usuario_id IS NULL)
                    OR (e.creador_usuario_id IS NOT NULL AND (
                        u.id = :miUsuario
                        OR (u.perfil_publico = 1 AND (
                            u.privacidad_entrenamientos = 'publico'
                            OR (u.privacidad_entrenamientos = 'seguidores' AND EXISTS (
                                SELECT 1 FROM seguimientos s
                                WHERE s.seguidor_tipo = :actorTipoU AND s.seguidor_id = :actorIdU
                                  AND s.seguido_tipo = 'usuario' AND s.seguido_id = u.id
                            ))
                        ))
                    ))
                    OR (e.creador_usuario_id IS NULL AND e.creador_id IS NOT NULL AND (
                        en.id = :miEntrenador
                        OR (en.activo = 1 AND en.estado_aplicacion = 'aprobado' AND en.perfil_publico = 1 AND (
                            en.privacidad_entrenamientos = 'publico'
                            OR (en.privacidad_entrenamientos = 'seguidores' AND EXISTS (
                                SELECT 1 FROM seguimientos s
                                WHERE s.seguidor_tipo = :actorTipoE AND s.seguidor_id = :actorIdE
                                  AND s.seguido_tipo = 'entrenador' AND s.seguido_id = en.id
                            ))
                        ))
                    ))
               )
             ORDER BY oficial DESC, e.valoracion_promedio DESC, e.total_valoraciones DESC, e.id",
            [
                'oficial' => CargarContenidoCommand::EMAIL_OFICIAL,
                'admin' => ($actor['admin'] ?? false) ? 1 : 0,
                'miUsuario' => ($actor['tipo'] ?? '') === 'usuario' ? $actor['id'] : 0,
                'miEntrenador' => ($actor['tipo'] ?? '') === 'entrenador' ? $actor['id'] : 0,
                'actorTipoU' => $actor['tipo'] ?? '',
                'actorIdU' => $actor['id'] ?? 0,
                'actorTipoE' => $actor['tipo'] ?? '',
                'actorIdE' => $actor['id'] ?? 0,
            ]
        );
    }
}
