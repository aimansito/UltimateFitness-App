<?php

namespace App\Controller;

use App\Command\CargarContenidoCommand;
use App\Entity\Alimento;
use App\Entity\Dieta;
use App\Entity\DietaPlato;
use App\Entity\Entrenador;
use App\Entity\Plato;
use App\Entity\Usuario;
use App\Service\Nutricion;
use App\Service\PlanesDestacados;
use App\Service\VisibilidadService;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/custom')]
class DietaController extends AbstractController
{
    public function __construct(
        private Nutricion $nutricion,
        private VisibilidadService $visibilidad,
        private Connection $conn,
        private PlanesDestacados $destacados,
    ) {
    }

    // ============================================
    // DIETAS POPULARES (las mejor valoradas)
    // ============================================
    #[Route('/dietas/populares', name: 'dietas_populares', methods: ['GET'])]
    public function populares(Request $request): JsonResponse
    {
        $dietas = $this->dietasVisibles(true, max(1, min(50, $request->query->getInt('limit', 10))));

        return $this->json(['success' => true, 'total' => \count($dietas), 'dietas' => $dietas]);
    }

    // ============================================
    // DIETAS PÚBLICAS (todas), con sus macros medios por día
    // ============================================
    #[Route('/dietas/publicas', name: 'dietas_publicas', methods: ['GET'])]
    public function publicas(): JsonResponse
    {
        $dietas = $this->dietasVisibles(false, null);

        return $this->json(['success' => true, 'total' => \count($dietas), 'dietas' => $dietas]);
    }

    // ============================================
    // CREAR DIETA (CUSTOM)
    // ============================================
    #[Route('/dietas', name: 'crear_dieta', methods: ['POST'])]
    public function crearDieta(
        Request $request,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $usuarioActual = $this->getUser();
        if (!$usuarioActual instanceof Usuario && !$usuarioActual instanceof Entrenador) {
            return $this->json(['success' => false, 'error' => 'No autenticado'], Response::HTTP_UNAUTHORIZED);
        }

        $data = json_decode($request->getContent(), true);

        if (!isset($data['nombre']) || !isset($data['plan'])) {
            return $this->json([
                'success' => false,
                'error' => 'Faltan datos requeridos (nombre, plan)'
            ], Response::HTTP_BAD_REQUEST);
        }

        $dieta = new Dieta();
        $dieta->setNombre($data['nombre']);
        $dieta->setDescripcion($data['descripcion'] ?? '');
        $dieta->setEsPublica($data['es_publica'] ?? false);
        $dieta->setFechaCreacion(new \DateTime());

        // Guardar totales nutricionales
        if (isset($data['calorias_totales'])) {
            $dieta->setCaloriasTotales($data['calorias_totales']);
        }
        if (isset($data['proteinas_totales'])) {
            $dieta->setProteinasTotales($data['proteinas_totales']);
        }
        if (isset($data['carbohidratos_totales'])) {
            $dieta->setCarbohidratosTotales($data['carbohidratos_totales']);
        }
        if (isset($data['grasas_totales'])) {
            $dieta->setGrasasTotales($data['grasas_totales']);
        }

        if ($usuarioActual instanceof Entrenador) {
            // Entrenador creando una dieta: para su propio catálogo, o asignada a un cliente suyo
            $dieta->setCreador($usuarioActual);
            if (isset($data['asignado_a_usuario_id'])) {
                $cliente = $entityManager->getRepository(Usuario::class)->find($data['asignado_a_usuario_id']);
                if (!$cliente || $cliente->getEntrenadorAsignado()?->getId() !== $usuarioActual->getId()) {
                    return $this->json(['success' => false, 'error' => 'Este cliente no está asignado a tu cuenta de entrenador'], Response::HTTP_FORBIDDEN);
                }
                $dieta->setAsignadoAUsuario($cliente);
            }
        } else {
            // Usuario Premium creando su propia dieta
            // NO asignar creador (dejar NULL) para que aparezca en "Mis Dietas Creadas"
            $dieta->setAsignadoAUsuario($usuarioActual);
        }

        // Procesar el plan de comidas con el nuevo sistema DietaPlato
        $plan = $data['plan'];
        $ordenGlobal = 1;

        foreach ($plan as $momento => $items) {
            foreach ($items as $item) {
                // Solo procesamos platos, no alimentos individuales
                if (!isset($item['tipo']) || $item['tipo'] !== 'plato') {
                    continue;
                }

                $plato = $entityManager->getRepository(Plato::class)->find($item['id']);
                if (!$plato) {
                    continue;
                }

                // Crear DietaPlato (nuevo sistema)
                $dietaPlato = new DietaPlato();
                $dietaPlato->setDieta($dieta);
                $dietaPlato->setPlato($plato);
                $dietaPlato->setTipoComida($momento);
                $dietaPlato->setDiaSemana($item['dia_semana'] ?? 'lunes'); // Default lunes
                $dietaPlato->setOrden($ordenGlobal++);
                $dietaPlato->setNotas($item['notas'] ?? null);
                
                $entityManager->persist($dietaPlato);
            }
        }

        $entityManager->persist($dieta);
        $entityManager->flush();

        // Los totales de la dieta salen de sus platos, no de lo que envíe el cliente
        $this->nutricion->recalcularDietas([(int) $dieta->getId()]);
        $entityManager->refresh($dieta);

        return $this->json([
            'success' => true,
            'message' => 'Dieta creada exitosamente',
            'dieta' => $this->serializeDieta($dieta)
        ]);
    }

    // ============================================
    // SEMANA COMPLETA DE UNA DIETA: días, comidas, platos e ingredientes con sus macros
    // ============================================
    #[Route('/dietas/{id}/semana', name: 'dieta_semana', requirements: ['id' => '\d+'], methods: ['GET'])]
    public function semana(int $id, EntityManagerInterface $entityManager): JsonResponse
    {
        $dieta = $entityManager->getRepository(Dieta::class)->find($id);
        if (!$dieta || !$this->puedeVer($dieta)) {
            return $this->json(['success' => false, 'error' => 'Dieta no encontrada'], Response::HTTP_NOT_FOUND);
        }

        $yo = $this->getUser();
        $creador = $dieta->getCreador();
        $asignado = $dieta->getAsignadoAUsuario();
        $oficial = $creador === null && $asignado?->getEmail() === CargarContenidoCommand::EMAIL_OFICIAL;
        $clase = Nutricion::clasificar((string) $dieta->getNombre(), $dieta->getDescripcion());

        return $this->json([
            'success' => true,
            'dieta' => [
                'id' => $dieta->getId(),
                'nombre' => $dieta->getNombre(),
                'descripcion' => $dieta->getDescripcion(),
                'esPublica' => $dieta->isEsPublica(),
                'valoracionPromedio' => (float) $dieta->getValoracionPromedio(),
                'totalValoraciones' => $dieta->getTotalValoraciones(),
                'objetivo' => $clase['objetivo'],
                'estilo' => $clase['estilo'],
                'autor' => match (true) {
                    $oficial => ['tipo' => 'oficial', 'nombre' => 'Ultimate Fitness'],
                    $creador !== null => ['tipo' => 'entrenador', 'nombre' => $creador->getNombreCompleto()],
                    default => ['tipo' => 'usuario', 'nombre' => null],
                },
                // Es suya: la tiene asignada o la creó quien la mira
                'esMia' => ($yo instanceof Usuario && $asignado?->getId() === $yo->getId())
                    || ($yo instanceof Entrenador && $creador?->getId() === $yo->getId()),
            ],
            'semana' => $this->nutricion->semana($id),
        ]);
    }

    // ============================================
    // BUSCAR ALIMENTOS
    // ============================================
    #[Route('/alimentos/buscar', name: 'alimentos_buscar', methods: ['GET'])]
    public function buscarAlimentos(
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

        $alimentos = $entityManager->getRepository(Alimento::class)
            ->createQueryBuilder('a')
            ->where('a.nombre LIKE :query')
            ->orWhere('a.descripcion LIKE :query')
            ->setParameter('query', '%' . $query . '%')
            ->orderBy('a.nombre', 'ASC')
            ->setMaxResults(50)
            ->getQuery()
            ->getResult();

        return $this->json([
            'success' => true,
            'total' => count($alimentos),
            'alimentos' => array_map(function($alimento) {
                return $this->serializeAlimento($alimento);
            }, $alimentos)
        ]);
    }

    // ============================================
    // FILTRAR ALIMENTOS POR TIPO
    // ============================================
    #[Route('/alimentos/por-tipo', name: 'alimentos_por_tipo', methods: ['GET'])]
    public function alimentosPorTipo(
        Request $request,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $tipo = $request->query->get('tipo');
        
        if (!$tipo) {
            return $this->json([
                'success' => false,
                'error' => 'Parámetro "tipo" requerido'
            ], Response::HTTP_BAD_REQUEST);
        }

        $alimentos = $entityManager->getRepository(Alimento::class)
            ->findBy(['tipoAlimento' => $tipo], ['nombre' => 'ASC']);

        return $this->json([
            'success' => true,
            'tipo' => $tipo,
            'total' => count($alimentos),
            'alimentos' => array_map(function($alimento) {
                return $this->serializeAlimento($alimento);
            }, $alimentos)
        ]);
    }

    // ============================================
    // CALCULAR CALORÍAS NECESARIAS
    // ============================================
    #[Route('/dietas/calcular-calorias', name: 'calcular_calorias', methods: ['POST'])]
    public function calcularCalorias(Request $request): JsonResponse
    {
        $data = json_decode($request->getContent(), true);
        
        $peso = $data['peso'] ?? null;
        $altura = $data['altura'] ?? null;
        $edad = $data['edad'] ?? null;
        $sexo = $data['sexo'] ?? null;
        $actividad = $data['actividad'] ?? 'sedentario';
        $objetivo = $data['objetivo'] ?? 'mantener';

        if (!$peso || !$altura || !$edad || !$sexo) {
            return $this->json([
                'success' => false,
                'error' => 'Faltan parámetros: peso, altura, edad, sexo'
            ], Response::HTTP_BAD_REQUEST);
        }

        // Fórmula Harris-Benedict
        if ($sexo === 'hombre') {
            $tmb = 88.362 + (13.397 * $peso) + (4.799 * $altura) - (5.677 * $edad);
        } else {
            $tmb = 447.593 + (9.247 * $peso) + (3.098 * $altura) - (4.330 * $edad);
        }

        $factores = [
            'sedentario' => 1.2,
            'ligero' => 1.375,
            'moderado' => 1.55,
            'activo' => 1.725,
            'muy_activo' => 1.9
        ];
        
        $factor = $factores[$actividad] ?? 1.2;
        $caloriasMantenimiento = $tmb * $factor;

        $ajustes = [
            'perder_peso' => -500,
            'ganar_masa' => 500,
            'mantener' => 0,
            'tonificar' => -200
        ];
        
        $ajuste = $ajustes[$objetivo] ?? 0;
        $caloriasObjetivo = $caloriasMantenimiento + $ajuste;

        $proteinas = round(($caloriasObjetivo * 0.30) / 4);
        $carbohidratos = round(($caloriasObjetivo * 0.40) / 4);
        $grasas = round(($caloriasObjetivo * 0.30) / 9);

        return $this->json([
            'success' => true,
            'tmb' => round($tmb),
            'caloriasMantenimiento' => round($caloriasMantenimiento),
            'caloriasObjetivo' => round($caloriasObjetivo),
            'macros' => [
                'proteinas' => $proteinas,
                'carbohidratos' => $carbohidratos,
                'grasas' => $grasas
            ]
        ]);
    }

    // ============================================
    // VALORAR DIETA
    // ============================================
    #[Route('/dietas/{id}/valorar', name: 'dietas_valorar', methods: ['POST'])]
    public function valorar(
        int $id,
        Request $request,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $dieta = $entityManager->getRepository(Dieta::class)->find($id);
        
        if (!$dieta) {
            return $this->json([
                'success' => false,
                'error' => 'Dieta no encontrada'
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

        $totalValoraciones = $dieta->getTotalValoraciones();
        $valoracionActual = $dieta->getValoracionPromedio();
        
        $nuevoTotal = $totalValoraciones + 1;
        $nuevoPromedio = (($valoracionActual * $totalValoraciones) + $puntuacion) / $nuevoTotal;
        
        $dieta->setValoracionPromedio(round($nuevoPromedio, 2));
        $dieta->setTotalValoraciones($nuevoTotal);
        
        $entityManager->flush();

        return $this->json([
            'success' => true,
            'message' => 'Valoración registrada',
            'dieta' => $this->serializeDieta($dieta)
        ]);
    }

    // ============================================
    // HELPERS
    // ============================================

    /**
     * Quién puede abrir una dieta: la misma regla que el resto de la red social (es suya, es admin,
     * o es pública y su autor deja ver sus dietas) y, además, el entrenador del cliente que la tiene.
     */
    private function puedeVer(Dieta $dieta): bool
    {
        $yo = $this->getUser();
        if ($this->visibilidad->itemVisible($this->visibilidad->actor($yo), 'dieta', (int) $dieta->getId()) !== null) {
            return true;
        }

        return $yo instanceof Entrenador
            && $dieta->getAsignadoAUsuario()?->getEntrenadorAsignado()?->getId() === $yo->getId();
    }

    /**
     * Dietas públicas que puede ver quien consulta, con sus macros medios calculados en el momento.
     * Misma regla que VisibilidadService::itemVisible, en SQL: la dieta que un entrenador hizo para un
     * cliente concreto no es pública, y la de un usuario o entrenador solo sale si su perfil lo permite.
     */
    private function dietasVisibles(bool $soloValoradas, ?int $limite): array
    {
        $actor = $this->visibilidad->actor($this->getUser());
        $filas = $this->conn->fetchAllAssociative(
            "SELECT d.id, d.nombre, d.descripcion, d.valoracion_promedio, d.total_valoraciones, d.es_publica,
                    d.fecha_creacion, d.creador_id, e.nombre AS entrenador_nombre, e.apellidos AS entrenador_apellidos,
                    COALESCE(u.email = :oficial, 0) AS oficial
             FROM dietas d
             LEFT JOIN entrenadores e ON e.id = d.creador_id
             LEFT JOIN usuarios u ON u.id = d.asignado_a_usuario_id
             WHERE d.es_publica = 1
               AND NOT (d.creador_id IS NOT NULL AND d.asignado_a_usuario_id IS NOT NULL)"
            . ($soloValoradas ? ' AND d.total_valoraciones > 0' : '') . "
               AND (
                    :admin = 1
                    OR (d.creador_id IS NULL AND d.asignado_a_usuario_id IS NULL)
                    OR (d.creador_id IS NOT NULL AND (
                        e.id = :miEntrenador
                        OR (e.activo = 1 AND e.estado_aplicacion = 'aprobado' AND e.perfil_publico = 1 AND (
                            e.privacidad_dietas = 'publico'
                            OR (e.privacidad_dietas = 'seguidores' AND EXISTS (
                                SELECT 1 FROM seguimientos s
                                WHERE s.seguidor_tipo = :actorTipoE AND s.seguidor_id = :actorIdE
                                  AND s.seguido_tipo = 'entrenador' AND s.seguido_id = e.id
                            ))
                        ))
                    ))
                    OR (d.creador_id IS NULL AND d.asignado_a_usuario_id IS NOT NULL AND (
                        u.id = :miUsuario
                        OR (u.perfil_publico = 1 AND (
                            u.privacidad_dietas = 'publico'
                            OR (u.privacidad_dietas = 'seguidores' AND EXISTS (
                                SELECT 1 FROM seguimientos s
                                WHERE s.seguidor_tipo = :actorTipoU AND s.seguidor_id = :actorIdU
                                  AND s.seguido_tipo = 'usuario' AND s.seguido_id = u.id
                            ))
                        ))
                    ))
               )
             ORDER BY oficial DESC, d.valoracion_promedio DESC, d.total_valoraciones DESC, d.id"
            . ($limite ? ' LIMIT ' . $limite : ''),
            [
                'oficial' => CargarContenidoCommand::EMAIL_OFICIAL,
                'admin' => ($actor['admin'] ?? false) ? 1 : 0,
                'miEntrenador' => ($actor['tipo'] ?? '') === 'entrenador' ? $actor['id'] : 0,
                'miUsuario' => ($actor['tipo'] ?? '') === 'usuario' ? $actor['id'] : 0,
                'actorTipoE' => $actor['tipo'] ?? '',
                'actorIdE' => $actor['id'] ?? 0,
                'actorTipoU' => $actor['tipo'] ?? '',
                'actorIdU' => $actor['id'] ?? 0,
            ]
        );
        $resumenes = $this->nutricion->resumenes(array_column($filas, 'id'));

        $dietas = array_map(function (array $f) use ($resumenes) {
            $r = $resumenes[(int) $f['id']] ?? null;
            $clase = Nutricion::clasificar((string) $f['nombre'], $f['descripcion']);

            return [
                'id' => (int) $f['id'],
                'nombre' => $f['nombre'],
                'descripcion' => $f['descripcion'],
                'valoracionPromedio' => (float) $f['valoracion_promedio'],
                'totalValoraciones' => (int) $f['total_valoraciones'],
                'esPublica' => (bool) $f['es_publica'],
                'fechaCreacion' => $f['fecha_creacion'],
                // Media diaria de sus platos
                'calorias_totales' => $r['calorias'] ?? 0,
                'proteinas_totales' => $r['proteinas'] ?? 0,
                'carbohidratos_totales' => $r['carbohidratos'] ?? 0,
                'grasas_totales' => $r['grasas'] ?? 0,
                'dias' => $r['dias'] ?? 0,
                'platos' => $r['platos'] ?? 0,
                'objetivo' => $clase['objetivo'],
                'estilo' => $clase['estilo'],
                'autor' => match (true) {
                    (bool) $f['oficial'] => ['tipo' => 'oficial', 'nombre' => 'Ultimate Fitness'],
                    $f['creador_id'] !== null => ['tipo' => 'entrenador', 'nombre' => trim($f['entrenador_nombre'] . ' ' . $f['entrenador_apellidos'])],
                    default => ['tipo' => 'comunidad', 'nombre' => null],
                },
                // Las dietas principales del catálogo (hechas a mano): van primero y se recomiendan
                'destacada' => (bool) $f['oficial'] && $this->destacados->es('dietas', $f['nombre']),
            ];
        }, $filas);

        // Primero las destacadas; el resto mantiene el orden de la consulta (usort es estable)
        usort($dietas, fn (array $a, array $b) => $b['destacada'] <=> $a['destacada']);

        return $dietas;
    }

    private function serializeDieta(Dieta $dieta): array
    {
        return [
            'id' => $dieta->getId(),
            'nombre' => $dieta->getNombre(),
            'descripcion' => $dieta->getDescripcion(),
            'valoracionPromedio' => $dieta->getValoracionPromedio(),
            'totalValoraciones' => $dieta->getTotalValoraciones(),
            'esPublica' => $dieta->isEsPublica(),
            'fechaCreacion' => $dieta->getFechaCreacion()?->format('Y-m-d H:i:s'),
            'calorias_totales' => $dieta->getCaloriasTotales(),
            'proteinas_totales' => (float) $dieta->getProteinasTotales(),
            'carbohidratos_totales' => (float) $dieta->getCarbohidratosTotales(),
            'grasas_totales' => (float) $dieta->getGrasasTotales(),
        ];
    }

    private function serializeAlimento(Alimento $alimento): array
    {
        return [
            'id' => $alimento->getId(),
            'nombre' => $alimento->getNombre(),
            'tipoAlimento' => $alimento->getTipoAlimento(),
            'calorias' => $alimento->getCalorias(),
            'proteinas' => $alimento->getProteinas(),
            'carbohidratos' => $alimento->getCarbohidratos(),
            'grasas' => $alimento->getGrasas(),
            'descripcion' => $alimento->getDescripcion()
        ];
    }
    
    // ============================================
    // ASIGNAR DIETA A USUARIO
    // ============================================
    #[Route('/dietas/{id}/asignar', name: 'asignar_dieta', methods: ['POST'])]
    public function asignarDieta(
        int $id,
        Request $request,
        EntityManagerInterface $entityManager
    ): JsonResponse {
        $entrenadorActual = $this->getUser();
        if (!$entrenadorActual instanceof Entrenador) {
            return $this->json(['success' => false, 'error' => 'Solo un entrenador puede asignar dietas'], Response::HTTP_FORBIDDEN);
        }

        $data = json_decode($request->getContent(), true);

        if (!isset($data['usuario_id'])) {
            return $this->json([
                'success' => false,
                'error' => 'Se requiere usuario_id'
            ], Response::HTTP_BAD_REQUEST);
        }

        $dieta = $entityManager->getRepository(Dieta::class)->find($id);
        if (!$dieta || $dieta->getCreador()?->getId() !== $entrenadorActual->getId()) {
            return $this->json([
                'success' => false,
                'error' => 'Dieta no encontrada'
            ], Response::HTTP_NOT_FOUND);
        }

        $usuario = $entityManager->getRepository(Usuario::class)->find($data['usuario_id']);
        if (!$usuario || $usuario->getEntrenadorAsignado()?->getId() !== $entrenadorActual->getId()) {
            return $this->json([
                'success' => false,
                'error' => 'Usuario no encontrado'
            ], Response::HTTP_NOT_FOUND);
        }

        if (!$usuario->isEsPremium()) {
            return $this->json([
                'success' => false,
                'error' => 'Solo los usuarios premium pueden tener dietas asignadas'
            ], Response::HTTP_FORBIDDEN);
        }

        $dieta->setAsignadoAUsuario($usuario);
        $entityManager->flush();

        return $this->json([
            'success' => true,
            'message' => 'Dieta asignada exitosamente',
            'dieta' => [
                'id' => $dieta->getId(),
                'nombre' => $dieta->getNombre(),
                'asignado_a' => [
                    'id' => $usuario->getId(),
                    'nombre' => $usuario->getNombreCompleto(),
                    'email' => $usuario->getEmail()
                ]
            ]
        ]);
    }
}