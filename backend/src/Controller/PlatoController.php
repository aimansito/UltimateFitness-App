<?php

namespace App\Controller;

use App\Entity\Plato;
use App\Entity\PlatoAlimento;
use App\Entity\Alimento;
use App\Entity\Entrenador;
use App\Entity\Usuario;
use App\Service\Nutricion;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

/**
 * Controlador para gestionar el catálogo de platos/recetas
 * 
 * Este controlador maneja todas las operaciones CRUD de platos,
 * incluyendo la gestión de ingredientes y el cálculo automático
 * de valores nutricionales.
 */
#[Route('/api/platos')]
class PlatoController extends AbstractController
{
    public function __construct(private Nutricion $nutricion)
    {
    }

    // ============================================
    // LISTAR PLATOS PÚBLICOS
    // ============================================
    #[Route('', name: 'platos_listar', methods: ['GET'])]
    public function listar(
        Request $request,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $tipo = $request->query->get('tipo'); // Filtrar por tipo_comida
        $dificultad = $request->query->get('dificultad');
        $limite = (int) $request->query->get('limit', 50);
        $limite = $limite > 0 ? min(500, $limite) : 50;

        $queryBuilder = $entityManager->getRepository(Plato::class)
            ->createQueryBuilder('p')
            ->where('p.esPublico = true');

        // Los platos que ha creado el usuario salen siempre (aunque sean privados) y los primeros
        $actual = $this->getUser();
        if ($actual instanceof Usuario) {
            $queryBuilder
                ->orWhere('p.creadorUsuarioId = :yo')
                ->addSelect('CASE WHEN p.creadorUsuarioId = :yo THEN 0 ELSE 1 END AS HIDDEN propio')
                ->setParameter('yo', $actual->getId())
                ->addOrderBy('propio', 'ASC');
        }

        if ($tipo) {
            $queryBuilder->andWhere('p.tipoComida = :tipo')
                ->setParameter('tipo', $tipo);
        }

        if ($dificultad) {
            $queryBuilder->andWhere('p.dificultad = :dificultad')
                ->setParameter('dificultad', $dificultad);
        }

        $platos = $queryBuilder
            ->addOrderBy('p.valoracionPromedio', 'DESC')
            ->addOrderBy('p.id', 'ASC')
            ->setMaxResults($limite)
            ->getQuery()
            ->getResult();

        return $this->json([
            'success' => true,
            'total' => count($platos),
            'platos' => array_map(function($plato) {
                return $this->serializePlato($plato, false); // false = sin ingredientes
            }, $platos)
        ]);
    }

    // ============================================
    // OBTENER DETALLE DE UN PLATO
    // ============================================
    #[Route('/{id}', name: 'platos_detalle', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function detalle(
        int $id,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $plato = $entityManager->getRepository(Plato::class)->find($id);

        if (!$plato) {
            return $this->json([
                'success' => false,
                'error' => 'Plato no encontrado'
            ], Response::HTTP_NOT_FOUND);
        }

        // Los públicos los ve cualquiera (también sin sesión); los privados, solo su creador o un admin
        if (!$plato->isEsPublico()) {
            $actual = $this->getUser();
            $esCreador = ($actual instanceof Entrenador && $actual->getId() === $plato->getCreadorId())
                || ($actual instanceof Usuario && ($plato->getCreadorUsuarioId() !== null
                    ? $actual->getId() === $plato->getCreadorUsuarioId()
                    : $actual->getId() === $plato->getCreadorId())); // datos antiguos
            $esAdmin = $actual instanceof Usuario && $actual->isAdmin();
            if (!$esCreador && !$esAdmin) {
                return $this->json([
                    'success' => false,
                    'error' => $actual ? 'Este plato es privado' : 'Inicia sesión para ver este plato',
                ], $actual ? Response::HTTP_FORBIDDEN : Response::HTTP_UNAUTHORIZED);
            }
        }

        return $this->json([
            'success' => true,
            'plato' => $this->serializePlato($plato, true) // true = con ingredientes
        ]);
    }

    // ============================================
    // CREAR NUEVO PLATO
    // ============================================
    #[Route('', name: 'platos_crear', methods: ['POST'])]
public function crear(
    Request $request,
    EntityManagerInterface $entityManager
): JsonResponse {
    $usuarioActual = $this->getUser();
    if (!$usuarioActual instanceof Entrenador && !$usuarioActual instanceof Usuario) {
        return $this->json([
            'success' => false,
            'error' => 'No autenticado'
        ], Response::HTTP_UNAUTHORIZED);
    }

    $data = json_decode($request->getContent(), true);

    if (!isset($data['nombre'])) {
        return $this->json([
            'success' => false,
            'error' => 'El nombre es obligatorio'
        ], Response::HTTP_BAD_REQUEST);
    }

    if (!isset($data['ingredientes']) || empty($data['ingredientes'])) {
        return $this->json([
            'success' => false,
            'error' => 'Debes añadir al menos un ingrediente'
        ], Response::HTTP_BAD_REQUEST);
    }

    $plato = new Plato();
    $plato->setNombre($data['nombre']);
    $plato->setDescripcion($data['descripcion'] ?? 'Plato personalizado');
    $plato->setInstrucciones($data['instrucciones'] ?? null);
    $plato->setImagenUrl($data['imagen_url'] ?? null);
    $plato->setTipoComida($data['tipo_comida'] ?? 'almuerzo');
    $plato->setTiempoPreparacion($data['tiempo_preparacion'] ?? null);
    $plato->setDificultad($data['dificultad'] ?? 'media');
    $plato->setEsPublico($data['es_publico'] ?? true);
    if ($usuarioActual instanceof Usuario) {
        $plato->setCreadorUsuarioId($usuarioActual->getId());
    } else {
        $plato->setCreadorId($usuarioActual->getId());
    }

    // Persistir el plato primero
    $entityManager->persist($plato);
    $entityManager->flush();

    // Añadir ingredientes
    foreach ($data['ingredientes'] as $index => $ingredienteData) {
        if (!isset($ingredienteData['alimento_id']) || !isset($ingredienteData['cantidad_gramos'])) {
            continue;
        }

        $alimento = $entityManager->getRepository(Alimento::class)
            ->find($ingredienteData['alimento_id']);

        if (!$alimento) {
            continue;
        }

        $platoAlimento = new PlatoAlimento();
        $platoAlimento->setPlato($plato);
        $platoAlimento->setAlimento($alimento);
        $platoAlimento->setCantidadGramos($ingredienteData['cantidad_gramos']);
        $platoAlimento->setOrden($index + 1);

        $entityManager->persist($platoAlimento);
        $plato->addIngrediente($platoAlimento);
    }

    // Calcular valores nutricionales
    $plato->calcularValoresNutricionales();
    
    $entityManager->flush();

    return $this->json([
        'success' => true,
        'message' => 'Plato creado exitosamente',
        'plato' => $this->serializePlato($plato, true)
    ], Response::HTTP_CREATED);
}

    // ============================================
    // ACTUALIZAR PLATO
    // ============================================
    #[Route('/{id}', name: 'platos_actualizar', requirements: ['id' => '\d+'], methods: ['PUT', 'PATCH'])]
    public function actualizar(
        int $id,
        Request $request,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $entrenadorActual = $this->getUser();
        if (!$entrenadorActual instanceof Entrenador) {
            return $this->json(['success' => false, 'error' => 'No autenticado'], Response::HTTP_UNAUTHORIZED);
        }

        $plato = $entityManager->getRepository(Plato::class)->find($id);

        if (!$plato || $plato->getCreadorId() !== $entrenadorActual->getId()) {
            return $this->json([
                'success' => false,
                'error' => 'Plato no encontrado'
            ], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);

        if (isset($data['nombre'])) $plato->setNombre($data['nombre']);
        if (isset($data['descripcion'])) $plato->setDescripcion($data['descripcion']);
        if (isset($data['instrucciones'])) $plato->setInstrucciones($data['instrucciones']);
        if (isset($data['imagen_url'])) $plato->setImagenUrl($data['imagen_url']);
        if (isset($data['tipo_comida'])) $plato->setTipoComida($data['tipo_comida']);
        if (isset($data['tiempo_preparacion'])) $plato->setTiempoPreparacion($data['tiempo_preparacion']);
        if (isset($data['dificultad'])) $plato->setDificultad($data['dificultad']);
        if (isset($data['es_publico'])) $plato->setEsPublico($data['es_publico']);

        // Actualizar ingredientes si vienen en el request
        if (isset($data['ingredientes'])) {
            // Eliminar ingredientes actuales
            foreach ($plato->getIngredientes() as $ingrediente) {
                $entityManager->remove($ingrediente);
            }

            // Añadir nuevos ingredientes
            foreach ($data['ingredientes'] as $index => $ingredienteData) {
                if (!isset($ingredienteData['alimento_id']) || !isset($ingredienteData['cantidad_gramos'])) {
                    continue;
                }

                $alimento = $entityManager->getRepository(Alimento::class)
                    ->find($ingredienteData['alimento_id']);

                if (!$alimento) {
                    continue;
                }

                $platoAlimento = new PlatoAlimento();
                $platoAlimento->setAlimento($alimento);
                $platoAlimento->setCantidadGramos($ingredienteData['cantidad_gramos']);
                $platoAlimento->setOrden($index + 1);

                $plato->addIngrediente($platoAlimento);
            }

            // Recalcular valores nutricionales
            $plato->calcularValoresNutricionales();
        }

        $entityManager->flush();
        // Las dietas que usan este plato cambian sus totales
        $this->nutricion->recalcularDietasConPlatos([$id]);

        return $this->json([
            'success' => true,
            'message' => 'Plato actualizado exitosamente',
            'plato' => $this->serializePlato($plato, true)
        ]);
    }

    // ============================================
    // ELIMINAR PLATO
    // ============================================
    #[Route('/{id}', name: 'platos_eliminar', requirements: ['id' => '\d+'], methods: ['DELETE'])]
    public function eliminar(
        int $id,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $entrenadorActual = $this->getUser();
        if (!$entrenadorActual instanceof Entrenador) {
            return $this->json(['success' => false, 'error' => 'No autenticado'], Response::HTTP_UNAUTHORIZED);
        }

        $plato = $entityManager->getRepository(Plato::class)->find($id);

        if (!$plato || $plato->getCreadorId() !== $entrenadorActual->getId()) {
            return $this->json([
                'success' => false,
                'error' => 'Plato no encontrado'
            ], Response::HTTP_NOT_FOUND);
        }

        // Dietas que lo usaban: se recalculan cuando ya no está
        $dietas = array_map('intval', $entityManager->getConnection()->fetchFirstColumn(
            'SELECT DISTINCT dieta_id FROM dieta_platos WHERE plato_id = ?', [$id]
        ));

        $entityManager->remove($plato);
        $entityManager->flush();
        if ($dietas) {
            $this->nutricion->recalcularDietas($dietas);
        }

        return $this->json([
            'success' => true,
            'message' => 'Plato eliminado exitosamente'
        ]);
    }

    // ============================================
    // BUSCAR PLATOS
    // ============================================
    #[Route('/buscar', name: 'platos_buscar', methods: ['GET'])]
    public function buscar(
        Request $request,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $query = $request->query->get('q', '');

        if (strlen($query) < 2) {
            return $this->json([
                'success' => false,
                'error' => 'La búsqueda debe tener al menos 2 caracteres'
            ], Response::HTTP_BAD_REQUEST);
        }

        $platos = $entityManager->getRepository(Plato::class)
            ->createQueryBuilder('p')
            ->where('p.esPublico = true')
            ->andWhere('p.nombre LIKE :query OR p.descripcion LIKE :query')
            ->setParameter('query', '%' . $query . '%')
            ->orderBy('p.valoracionPromedio', 'DESC')
            ->setMaxResults(20)
            ->getQuery()
            ->getResult();

        return $this->json([
            'success' => true,
            'total' => count($platos),
            'platos' => array_map(function($plato) {
                return $this->serializePlato($plato, false);
            }, $platos)
        ]);
    }

    // ============================================
    // VALORAR PLATO
    // ============================================
    #[Route('/{id}/valorar', name: 'platos_valorar', requirements: ['id' => '\d+'], methods: ['POST'])]
    public function valorar(
        int $id,
        Request $request,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $plato = $entityManager->getRepository(Plato::class)->find($id);

        if (!$plato) {
            return $this->json([
                'success' => false,
                'error' => 'Plato no encontrado'
            ], Response::HTTP_NOT_FOUND);
        }

        $data = json_decode($request->getContent(), true);
        $puntuacion = $data['puntuacion'] ?? null;

        if (!$puntuacion || $puntuacion < 1 || $puntuacion > 5) {
            return $this->json([
                'success' => false,
                'error' => 'Puntuación debe estar entre 1 y 5'
            ], Response::HTTP_BAD_REQUEST);
        }

        $totalValoraciones = $plato->getTotalValoraciones();
        $valoracionActual = (float)$plato->getValoracionPromedio();

        $nuevoTotal = $totalValoraciones + 1;
        $nuevoPromedio = (($valoracionActual * $totalValoraciones) + $puntuacion) / $nuevoTotal;

        $plato->setValoracionPromedio(number_format($nuevoPromedio, 2, '.', ''));
        $plato->setTotalValoraciones($nuevoTotal);

        $entityManager->flush();

        return $this->json([
            'success' => true,
            'message' => 'Valoración registrada',
            'plato' => $this->serializePlato($plato, false)
        ]);
    }

    // ============================================
    // HELPER: SERIALIZAR PLATO
    // ============================================
    private function serializePlato(Plato $plato, bool $incluirIngredientes = false): array
    {
        $data = [
            'id' => $plato->getId(),
            'nombre' => $plato->getNombre(),
            'descripcion' => $plato->getDescripcion(),
            'instrucciones' => $plato->getInstrucciones(),
            'imagen_url' => $plato->getImagenUrl(),
            'tipo_comida' => $plato->getTipoComida(),
            'tiempo_preparacion' => $plato->getTiempoPreparacion(),
            'dificultad' => $plato->getDificultad(),
            'calorias_totales' => (float)$plato->getCaloriasTotales(),
            'proteinas_totales' => (float)$plato->getProteinasTotales(),
            'carbohidratos_totales' => (float)$plato->getCarbohidratosTotales(),
            'grasas_totales' => (float)$plato->getGrasasTotales(),
            'es_publico' => $plato->isEsPublico(),
            'valoracion_promedio' => (float)$plato->getValoracionPromedio(),
            'total_valoraciones' => $plato->getTotalValoraciones(),
            'fecha_creacion' => $plato->getFechaCreacion()?->format('Y-m-d H:i:s')
        ];

        if ($incluirIngredientes) {
            $data['ingredientes'] = [];
            foreach ($plato->getIngredientes() as $ingrediente) {
                $alimento = $ingrediente->getAlimento();
                $data['ingredientes'][] = [
                    'id' => $ingrediente->getId(),
                    'alimento' => [
                        'id' => $alimento->getId(),
                        'nombre' => $alimento->getNombre(),
                        'tipo_alimento' => $alimento->getTipoAlimento()
                    ],
                    'cantidad_gramos' => (float)$ingrediente->getCantidadGramos(),
                    'calorias' => round($ingrediente->getCalorias(), 2),
                    'proteinas' => round($ingrediente->getProteinas(), 2),
                    'carbohidratos' => round($ingrediente->getCarbohidratos(), 2),
                    'grasas' => round($ingrediente->getGrasas(), 2),
                    'orden' => $ingrediente->getOrden()
                ];
            }
        }

        return $data;
    }

    // ============================================
    // OBTENER PLATOS CREADOS POR UN ENTRENADOR
    // ============================================
    #[Route('/entrenador/{entrenadorId}', name: 'platos_entrenador', methods: ['GET'])]
    public function platosEntrenador(
        int $entrenadorId,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        try {
            // Los platos privados de un entrenador solo los ve él mismo
            $actual = $this->getUser();
            $esElMismo = $actual instanceof Entrenador && $actual->getId() === $entrenadorId;
            $platos = $entityManager->getRepository(Plato::class)
                ->findBy($esElMismo ? ['creadorId' => $entrenadorId] : ['creadorId' => $entrenadorId, 'esPublico' => true], ['fechaCreacion' => 'DESC']);

            $platosData = array_map(function($plato) {
                return $this->serializePlato($plato, false);
            }, $platos);

            return $this->json([
                'success' => true,
                'platos' => $platosData,
                'total' => count($platosData)
            ]);
        } catch (\Exception $e) {
            return $this->json([
                'success' => false,
                'error' => 'Error al obtener platos: ' . $e->getMessage()
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }

    // ============================================
    // OBTENER PLATOS ASIGNADOS A UN USUARIO
    // ============================================
    #[Route('/usuario/{usuarioId}', name: 'platos_usuario', methods: ['GET'])]
    public function platosUsuario(
        int $usuarioId,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        // Las dietas asignadas son privadas: solo las ve el propio usuario, su entrenador o un admin
        $actual = $this->getUser();
        $cliente = $entityManager->getRepository(Usuario::class)->find($usuarioId);
        $permitido = $cliente !== null && (
            ($actual instanceof Usuario && ($actual->getId() === $usuarioId || $actual->getRol() === 'admin'))
            || ($actual instanceof Entrenador && $cliente->getEntrenadorAsignado()?->getId() === $actual->getId())
        );
        if (!$permitido) {
            return $this->json(['success' => false, 'error' => 'Acceso denegado'], Response::HTTP_FORBIDDEN);
        }

        try {
            $conn = $entityManager->getConnection();

            // Los platos que ha creado el usuario y los de las dietas que le ha asignado su entrenador
            $sql = "
                SELECT
                    p.id,
                    p.nombre,
                    p.descripcion,
                    p.instrucciones,
                    p.tipo_comida,
                    p.tiempo_preparacion,
                    p.dificultad,
                    p.calorias_totales,
                    p.proteinas_totales,
                    p.carbohidratos_totales,
                    p.grasas_totales,
                    p.imagen_url,
                    p.es_publico,
                    p.valoracion_promedio,
                    p.total_valoraciones,
                    p.fecha_creacion,
                    (p.creador_usuario_id = :usuarioId) AS es_mio
                FROM platos p
                WHERE p.creador_usuario_id = :usuarioId
                OR p.id IN (
                    SELECT dp.plato_id
                    FROM dieta_platos dp
                    INNER JOIN dietas d ON dp.dieta_id = d.id
                    WHERE d.asignado_a_usuario_id = :usuarioId
                    AND d.creador_id IS NOT NULL
                )
                ORDER BY es_mio DESC, p.fecha_creacion DESC
            ";

            $stmt = $conn->prepare($sql);
            $result = $stmt->executeQuery(['usuarioId' => $usuarioId]);
            $platos = $result->fetchAllAssociative();

            foreach ($platos as &$plato) {
                $plato['es_publico'] = (bool)$plato['es_publico'];
                $plato['es_mio'] = (bool)$plato['es_mio'];
                $plato['calorias_totales'] = (float)$plato['calorias_totales'];
                $plato['proteinas_totales'] = (float)$plato['proteinas_totales'];
                $plato['carbohidratos_totales'] = (float)$plato['carbohidratos_totales'];
                $plato['grasas_totales'] = (float)$plato['grasas_totales'];
                $plato['valoracion_promedio'] = (float)$plato['valoracion_promedio'];
            }

            return $this->json([
                'success' => true,
                'platos' => $platos,
                'total' => count($platos)
            ]);
        } catch (\Exception $e) {
            return $this->json([
                'success' => false,
                'error' => 'Error al obtener platos: ' . $e->getMessage()
            ], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
    }
}