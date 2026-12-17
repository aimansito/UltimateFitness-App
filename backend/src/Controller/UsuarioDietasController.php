<?php

namespace App\Controller;

use App\Entity\Dieta;
use App\Entity\Entrenador;
use App\Entity\Usuario;
use App\Service\Nutricion;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/usuario')]
class UsuarioDietasController extends AbstractController
{
    public function __construct(private Nutricion $nutricion)
    {
    }

    // ============================================
    // VER DETALLE DE UNA DIETA
    // ============================================
    #[Route('/dieta/{dietaId}', name: 'usuario_dieta_detalle', methods: ['GET'])]
    public function verDetalleDieta(
        int $dietaId,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $usuarioActual = $this->getUser();
        if (!$usuarioActual instanceof Usuario && !$usuarioActual instanceof Entrenador) {
            return $this->json(['success' => false, 'error' => 'No autenticado'], Response::HTTP_UNAUTHORIZED);
        }

        $dietaCheck = $entityManager->getRepository(Dieta::class)->find($dietaId);
        if (!$dietaCheck) {
            return $this->json(['success' => false, 'error' => 'Dieta no encontrada'], Response::HTTP_NOT_FOUND);
        }
        // Su dueño, un admin, el entrenador que la creó o el entrenador del cliente que la tiene
        $esPropietario = $usuarioActual instanceof Usuario
            ? $dietaCheck->getAsignadoAUsuario()?->getId() === $usuarioActual->getId() || $usuarioActual->getRol() === 'admin'
            : $dietaCheck->getCreador()?->getId() === $usuarioActual->getId()
                || $dietaCheck->getAsignadoAUsuario()?->getEntrenadorAsignado()?->getId() === $usuarioActual->getId();
        if (!$esPropietario) {
            return $this->json(['success' => false, 'error' => 'Dieta no encontrada'], Response::HTTP_NOT_FOUND);
        }

        $conn = $entityManager->getConnection();
        $dieta = $conn->fetchAssociative(
            'SELECT d.id, d.nombre, d.descripcion, d.calorias_totales, d.proteinas_totales, d.carbohidratos_totales,
                    d.grasas_totales, d.es_publica, d.valoracion_promedio, e.nombre AS entrenador_nombre,
                    e.apellidos AS entrenador_apellidos
             FROM dietas d LEFT JOIN entrenadores e ON d.creador_id = e.id
             WHERE d.id = ?',
            [$dietaId]
        );

        // Mismo cálculo que el resto de la app: platos desde sus ingredientes, dieta = media diaria
        $semana = $this->nutricion->semana($dietaId);
        if ($semana['diasConPlatos'] > 0) {
            $dieta['calorias_totales'] = $semana['media']['calorias'];
            $dieta['proteinas_totales'] = $semana['media']['proteinas'];
            $dieta['carbohidratos_totales'] = $semana['media']['carbohidratos'];
            $dieta['grasas_totales'] = $semana['media']['grasas'];
        }
        $dieta['valoracion_promedio'] = (float) $dieta['valoracion_promedio'];
        $dieta['es_publica'] = (bool) $dieta['es_publica'];

        $planSemanal = [];
        foreach ($semana['dias'] as $dia) {
            $planSemanal[$dia['dia']] = array_fill_keys(Nutricion::COMIDAS, []);
            foreach ($dia['comidas'] as $comida) {
                foreach ($comida['platos'] as $p) {
                    $planSemanal[$dia['dia']][$comida['tipo']][] = [
                        'plato_id' => $p['id'],
                        'nombre' => $p['nombre'],
                        'descripcion' => $p['descripcion'],
                        'calorias' => $p['totales']['calorias'],
                        'proteinas' => $p['totales']['proteinas'],
                        'carbohidratos' => $p['totales']['carbohidratos'],
                        'grasas' => $p['totales']['grasas'],
                        'tiempo_preparacion' => $p['tiempo'],
                        'dificultad' => $p['dificultad'],
                        // Valores de cada alimento por 100 g: la página del entrenador los escala por los gramos
                        'ingredientes' => array_map(fn (array $i) => [
                            'alimento_id' => $i['id'],
                            'alimento_nombre' => $i['nombre'],
                            'cantidad_gramos' => $i['gramos'],
                        ] + $i['por100'], $p['ingredientes']),
                    ];
                }
            }
        }

        return $this->json([
            'success' => true,
            'dieta' => $dieta,
            'plan_semanal' => $planSemanal,
        ]);
    }
}
