<?php

namespace App\Controller;

use App\Entity\Entrenamiento;
use App\Entity\Usuario;
use App\Service\GeneradorPlan;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

/**
 * Plan automático (gratis): con los datos y preferencias del usuario genera una dieta semanal
 * y una rutina, eligiendo entre varias combinaciones las que mejor encajan.
 *  POST /api/custom/plan/generar  dieta + rutina
 *  POST /api/custom/plan/rutina   cambiar la rutina a otro de los repartos propuestos
 *  GET  /api/custom/plan/estado   si ya tiene un plan automático (para la bienvenida)
 */
#[Route('/api/custom/plan')]
class PlanAutomaticoController extends AbstractController
{
    private const SEXOS = ['masculino', 'femenino'];
    private const ACTIVIDADES = ['sedentario', 'ligero', 'moderado', 'intenso', 'muy_intenso'];
    private const OBJETIVOS = ['perdida_peso', 'ganancia_muscular', 'mantenimiento', 'cuidar_alimentacion', 'rendimiento'];
    private const PREFIJO_RUTINA = 'Plan automático';

    public function __construct(
        private GeneradorPlan $generador,
        private EntityManagerInterface $em,
        private Connection $conn,
    ) {
    }

    #[Route('/estado', name: 'plan_automatico_estado', methods: ['GET'])]
    public function estado(): JsonResponse
    {
        $usuario = $this->getUser();
        if (!$usuario instanceof Usuario) {
            return $this->json(['success' => false, 'error' => 'No autenticado'], Response::HTTP_UNAUTHORIZED);
        }
        $rutina = $this->conn->fetchOne(
            'SELECT id FROM entrenamientos WHERE creador_usuario_id = ? AND descripcion LIKE ? ORDER BY id DESC LIMIT 1',
            [$usuario->getId(), self::PREFIJO_RUTINA . '%']
        );
        $dieta = $this->conn->fetchOne(
            'SELECT id FROM dietas WHERE asignado_a_usuario_id = ? AND creador_id IS NULL AND nombre LIKE ? ORDER BY id DESC LIMIT 1',
            [$usuario->getId(), 'Mi plan · %']
        );

        return $this->json([
            'success' => true,
            'tienePlan' => $rutina !== false || $dieta !== false,
            'rutinaId' => $rutina !== false ? (int) $rutina : null,
            'dietaId' => $dieta !== false ? (int) $dieta : null,
        ]);
    }

    #[Route('/generar', name: 'plan_automatico_generar', methods: ['POST'])]
    public function generar(Request $request): JsonResponse
    {
        $usuario = $this->getUser();
        if (!$usuario instanceof Usuario) {
            return $this->json(['success' => false, 'error' => 'Inicia sesión para crear tu plan'], Response::HTTP_UNAUTHORIZED);
        }

        [$d, $error] = $this->leerDatos($request);
        if ($error) {
            return $this->error($error);
        }

        try {
            $plan = $this->generador->generar($usuario, $d);
        } catch (\RuntimeException $e) {
            return $this->error($e->getMessage());
        }

        // Guardar los datos en el perfil solo si la persona lo acepta (son datos de salud)
        if ($d['guardar_perfil']) {
            $usuario->setPesoActual((string) $d['peso']);
            $usuario->setAltura($d['altura']);
            $usuario->setEdad($d['edad']);
            $usuario->setSexo($d['sexo']);
            $usuario->setNivelActividad($d['nivel_actividad']);
            $usuario->setObjetivo($d['objetivo']);
            $usuario->setCaloriasDiarias($plan['necesidades']['calorias']);
            $usuario->setImc((string) round($d['peso'] / (($d['altura'] / 100) ** 2), 2));
            if ($d['grasa'] !== null) {
                $usuario->setPorcentajeGrasa((string) round($d['grasa'], 1));
            }
        }

        $this->em->flush();

        $dieta = $plan['dieta'];

        return $this->json([
            'success' => true,
            'necesidades' => $plan['necesidades'],
            'dieta' => [
                'id' => $dieta['entidad']->getId(),
                'nombre' => $dieta['entidad']->getNombre(),
                'caloriasMedia' => $dieta['caloriasMedia'],
                'proteinasMedia' => $dieta['proteinasMedia'],
                'ajusteCalorias' => $dieta['ajusteCalorias'],
                'platosDisponibles' => $dieta['platosDisponibles'],
                'semanasProbadas' => $dieta['semanasProbadas'],
                'comidas' => $dieta['comidas'],
                'aviso' => $dieta['aviso'],
            ],
            'rutina' => $this->rutinaJson($plan['rutina']),
        ], Response::HTTP_CREATED);
    }

    #[Route('/rutina', name: 'plan_automatico_rutina', methods: ['POST'])]
    public function cambiarRutina(Request $request): JsonResponse
    {
        $usuario = $this->getUser();
        if (!$usuario instanceof Usuario) {
            return $this->json(['success' => false, 'error' => 'Inicia sesión para crear tu plan'], Response::HTTP_UNAUTHORIZED);
        }

        [$d, $error] = $this->leerDatos($request);
        if ($error) {
            return $this->error($error);
        }
        if ($d['reparto'] === null) {
            return $this->error('Indica qué reparto quieres');
        }

        // La rutina automática anterior se sustituye si es suya y aún no tiene series registradas
        $anterior = (int) (json_decode($request->getContent(), true)['reemplazar'] ?? 0);
        if ($anterior > 0) {
            $rutina = $this->em->getRepository(Entrenamiento::class)->find($anterior);
            $sinRegistros = !$this->conn->fetchOne('SELECT 1 FROM registros_series WHERE entrenamiento_id = ? LIMIT 1', [$anterior]);
            if ($rutina && $rutina->getCreadorUsuario()?->getId() === $usuario->getId()
                && str_starts_with((string) $rutina->getDescripcion(), self::PREFIJO_RUTINA) && $sinRegistros) {
                $this->em->remove($rutina);
            }
        }

        $nueva = $this->generador->generarRutina($usuario, $d);
        $this->em->flush();

        return $this->json(['success' => true, 'rutina' => $this->rutinaJson($nueva)], Response::HTTP_CREATED);
    }

    /** @return array{0: array, 1: ?string} datos normalizados y mensaje de error */
    private function leerDatos(Request $request): array
    {
        $body = json_decode($request->getContent(), true);
        if (!\is_array($body)) {
            return [[], 'Datos no válidos'];
        }
        $lista = fn ($v) => \is_array($v) ? array_values(array_unique(array_filter($v, 'is_string'))) : [];

        $d = [
            'peso' => (float) ($body['peso'] ?? 0),
            'altura' => (int) ($body['altura'] ?? 0),
            'edad' => (int) ($body['edad'] ?? 0),
            'sexo' => (string) ($body['sexo'] ?? ''),
            'nivel_actividad' => (string) ($body['nivel_actividad'] ?? ''),
            'objetivo' => (string) ($body['objetivo'] ?? ''),
            'dias' => (int) ($body['dias'] ?? 0),
            'nivel' => (string) ($body['nivel'] ?? ''),
            'lugar' => (string) ($body['lugar'] ?? 'gym'),
            'minutos' => (int) ($body['minutos'] ?? 60),
            'enfoque' => (string) ($body['enfoque'] ?? 'equilibrado'),
            'molestias' => $lista($body['molestias'] ?? []),
            'alimentacion' => (string) ($body['alimentacion'] ?? 'omnivora'),
            'intolerancias' => $lista($body['intolerancias'] ?? []),
            'comidas' => isset($body['comidas']) && $body['comidas'] !== null && $body['comidas'] !== '' ? (int) $body['comidas'] : null,
            'reparto' => isset($body['reparto']) && \is_string($body['reparto']) && $body['reparto'] !== '' ? $body['reparto'] : null,
            'guardar_perfil' => ($body['guardar_perfil'] ?? false) === true,
            // Día a día: situación laboral y pasos (sustituyen al nivel de actividad genérico)
            'trabajo' => \is_string($body['trabajo'] ?? null) && $body['trabajo'] !== '' ? $body['trabajo'] : null,
            'pasos' => \is_string($body['pasos'] ?? null) && $body['pasos'] !== '' ? $body['pasos'] : 'normal',
            // % de grasa corporal, opcional (si no lo sabe se estima)
            'grasa' => isset($body['grasa']) && $body['grasa'] !== '' && is_numeric(str_replace(',', '.', (string) $body['grasa']))
                ? (float) str_replace(',', '.', (string) $body['grasa'])
                : null,
        ];

        $error = match (true) {
            $d['peso'] < 30 || $d['peso'] > 300 => 'El peso debe estar entre 30 y 300 kg',
            $d['altura'] < 100 || $d['altura'] > 250 => 'La altura debe estar entre 100 y 250 cm',
            $d['edad'] < 14 || $d['edad'] > 120 => 'La edad debe estar entre 14 y 120 años',
            !\in_array($d['sexo'], self::SEXOS, true) => 'Indica tu sexo',
            $d['trabajo'] !== null && !isset(GeneradorPlan::TRABAJOS[$d['trabajo']]) => 'Indica cómo es tu día a día',
            !isset(GeneradorPlan::PASOS[$d['pasos']]) => 'Indica cuánto caminas al día',
            $d['grasa'] !== null && ($d['grasa'] < 3 || $d['grasa'] > 60) => 'El porcentaje de grasa debe estar entre 3 y 60',
            $d['trabajo'] === null && !\in_array($d['nivel_actividad'], self::ACTIVIDADES, true) => 'Indica cómo es tu día a día',
            !\in_array($d['objetivo'], self::OBJETIVOS, true) => 'Indica tu objetivo',
            $d['dias'] < 2 || $d['dias'] > 6 => 'Elige entre 2 y 6 días de entreno',
            !\in_array($d['nivel'], GeneradorPlan::NIVELES, true) => 'Indica tu nivel de experiencia',
            !\in_array($d['lugar'], GeneradorPlan::LUGARES, true) => 'Indica dónde entrenas',
            !\in_array($d['minutos'], GeneradorPlan::MINUTOS, true) => 'Elige cuánto dura cada sesión',
            !\in_array($d['enfoque'], GeneradorPlan::ENFOQUES, true) => 'Elige qué quieres priorizar',
            (bool) array_diff($d['molestias'], GeneradorPlan::MOLESTIAS) => 'Molestia no reconocida',
            !\in_array($d['alimentacion'], GeneradorPlan::ALIMENTACION, true) => 'Elige tu tipo de alimentación',
            (bool) array_diff($d['intolerancias'], GeneradorPlan::INTOLERANCIAS) => 'Intolerancia no reconocida',
            $d['comidas'] !== null && !\in_array($d['comidas'], GeneradorPlan::COMIDAS_DIA, true) => 'Elige 3, 4 o 5 comidas al día',
            !GeneradorPlan::repartoValido($d['dias'], $d['reparto']) => 'Ese reparto no existe para tus días de entreno',
            default => null,
        };

        // Con el día a día indicado, el nivel de actividad del perfil es el más parecido de la calculadora
        if ($error === null && $d['trabajo'] !== null && !\in_array($d['nivel_actividad'], self::ACTIVIDADES, true)) {
            $d['nivel_actividad'] = GeneradorPlan::nivelEquivalente($d);
        }

        return [$d, $error];
    }

    private function rutinaJson(array $r): array
    {
        return [
            'id' => $r['entidad']->getId(),
            'nombre' => $r['nombre'],
            'duracion' => $r['duracion'],
            'dias' => $r['dias'],
            'reparto' => $r['reparto'],
            'motivos' => $r['motivos'],
            'encaje' => $r['encaje'],
            'alternativas' => $r['alternativas'],
        ];
    }

    private function error(string $mensaje): JsonResponse
    {
        return $this->json(['success' => false, 'error' => $mensaje], Response::HTTP_BAD_REQUEST);
    }
}
