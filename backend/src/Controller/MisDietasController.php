<?php

namespace App\Controller;

use App\Entity\Usuario;
use App\Service\Nutricion;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/usuario')]
class MisDietasController extends AbstractController
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private Nutricion $nutricion,
    ) {
    }

    /**
     * GET /api/usuario/mis-dietas/{usuarioId}
     * Obtener todas las dietas del usuario (asignadas y creadas)
     */
    #[Route('/mis-dietas/{usuarioId}', name: 'api_usuario_mis_dietas', methods: ['GET'])]
    public function getMisDietas(int $usuarioId): JsonResponse
    {
        $usuarioActual = $this->getUser();
        if (!$usuarioActual instanceof Usuario || $usuarioActual->getId() !== $usuarioId) {
            return $this->json(['success' => false, 'error' => 'Acceso denegado'], Response::HTTP_FORBIDDEN);
        }

        $conn = $this->entityManager->getConnection();

        // ✅ Dietas ASIGNADAS (creadas por entrenador)
        $sqlAsignadas = "
            SELECT 
                d.id,
                d.nombre,
                d.descripcion,
                d.calorias_totales,
                d.proteinas_totales,
                d.carbohidratos_totales,
                d.grasas_totales,
                d.creador_id,
                e.nombre as entrenador_nombre,
                e.apellidos as entrenador_apellidos,
                DATE_FORMAT(d.fecha_creacion, '%d/%m/%Y') as fecha_asignacion
            FROM dietas d
            INNER JOIN entrenadores e ON d.creador_id = e.id
            WHERE d.asignado_a_usuario_id = :usuarioId
            AND d.creador_id IS NOT NULL
            ORDER BY d.fecha_creacion DESC
        ";

        $stmtAsignadas = $conn->prepare($sqlAsignadas);
        $resultAsignadas = $stmtAsignadas->executeQuery(['usuarioId' => $usuarioId]);
        $dietasAsignadas = $resultAsignadas->fetchAllAssociative();

        // ✅ Dietas CREADAS (por el propio usuario)
        $sqlCreadas = "
            SELECT 
                d.id,
                d.nombre,
                d.descripcion,
                d.calorias_totales,
                d.proteinas_totales,
                d.carbohidratos_totales,
                d.grasas_totales,
                DATE_FORMAT(d.fecha_creacion, '%d/%m/%Y') as fecha_creacion
            FROM dietas d
            WHERE d.asignado_a_usuario_id = :usuarioId
            AND d.creador_id IS NULL
            ORDER BY d.fecha_creacion DESC
        ";

        $stmtCreadas = $conn->prepare($sqlCreadas);
        $resultCreadas = $stmtCreadas->executeQuery(['usuarioId' => $usuarioId]);
        $dietasCreadas = $resultCreadas->fetchAllAssociative();

        // Macros: media diaria real de los platos de cada dieta
        $resumenes = $this->nutricion->resumenes(array_merge(array_column($dietasAsignadas, 'id'), array_column($dietasCreadas, 'id')));
        $conMacros = function (array $d) use ($resumenes): array {
            $r = $resumenes[(int) $d['id']] ?? null;
            $clase = Nutricion::clasificar((string) $d['nombre'], $d['descripcion']);
            if ($r && $r['platos'] > 0) {
                $d['calorias_totales'] = $r['calorias'];
                $d['proteinas_totales'] = $r['proteinas'];
                $d['carbohidratos_totales'] = $r['carbohidratos'];
                $d['grasas_totales'] = $r['grasas'];
            }

            return $d + ['dias' => $r['dias'] ?? 0, 'platos' => $r['platos'] ?? 0, 'objetivo' => $clase['objetivo'], 'estilo' => $clase['estilo']];
        };
        $dietasAsignadas = array_map($conMacros, $dietasAsignadas);
        $dietasCreadas = array_map($conMacros, $dietasCreadas);

        return $this->json([
            'success' => true,
            'dietasAsignadas' => $dietasAsignadas,
            'dietasCreadas' => $dietasCreadas,
            'totalAsignadas' => count($dietasAsignadas),
            'totalCreadas' => count($dietasCreadas)
        ]);
    }
}
