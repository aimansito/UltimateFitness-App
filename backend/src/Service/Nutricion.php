<?php

namespace App\Service;

use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;

/**
 * Cálculo nutricional único de la app: alimento (por 100 g) → ingrediente (gramos) → plato → comida → día → semana.
 *
 * Los totales de un plato salen siempre de sus ingredientes; solo si un plato no tiene ingredientes
 * se usan los totales guardados. Una dieta es una semana: cada fila de dieta_platos es un plato en un
 * día y una comida. Las filas sin día se repiten todos los días. Los totales de la dieta son la media
 * de los días que tienen platos.
 */
final class Nutricion
{
    public const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
    public const NOMBRES_DIA = [
        'lunes' => 'Lunes', 'martes' => 'Martes', 'miercoles' => 'Miércoles', 'jueves' => 'Jueves',
        'viernes' => 'Viernes', 'sabado' => 'Sábado', 'domingo' => 'Domingo',
    ];
    public const COMIDAS = ['desayuno', 'media_manana', 'almuerzo', 'merienda', 'post_entreno', 'cena'];
    public const NOMBRES_COMIDA = [
        'desayuno' => 'Desayuno', 'media_manana' => 'Media mañana', 'almuerzo' => 'Comida',
        'merienda' => 'Merienda', 'post_entreno' => 'Post-entreno', 'cena' => 'Cena',
    ];
    /** Grupos de alimentos que muestran los creadores de platos */
    public const CATEGORIAS = ['proteina', 'carbohidrato', 'legumbre', 'verdura', 'fruta', 'lacteo', 'grasa', 'bebida'];

    private const MACROS = ['calorias', 'proteinas', 'carbohidratos', 'grasas'];

    public function __construct(private Connection $conn)
    {
    }

    /**
     * Platos con sus ingredientes y totales calculados.
     *
     * @param int[] $ids
     * @return array<int, array> por id de plato
     */
    public function platos(array $ids): array
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        if ($ids === []) {
            return [];
        }

        $platos = [];
        foreach ($this->conn->fetchAllAssociative(
            'SELECT id, nombre, descripcion, instrucciones, imagen_url, tipo_comida, tiempo_preparacion, dificultad,
                    calorias_totales, proteinas_totales, carbohidratos_totales, grasas_totales
             FROM platos WHERE id IN (?)',
            [$ids],
            [ArrayParameterType::INTEGER]
        ) as $f) {
            $platos[(int) $f['id']] = [
                'id' => (int) $f['id'],
                'nombre' => trim((string) $f['nombre']),
                'descripcion' => $f['descripcion'],
                'instrucciones' => $f['instrucciones'],
                'imagen' => $f['imagen_url'],
                'tipoComida' => $f['tipo_comida'],
                'tiempo' => $f['tiempo_preparacion'] !== null ? (int) $f['tiempo_preparacion'] : null,
                'dificultad' => $f['dificultad'],
                'calculado' => false,
                'totales' => self::redondear([
                    'calorias' => (float) $f['calorias_totales'], 'proteinas' => (float) $f['proteinas_totales'],
                    'carbohidratos' => (float) $f['carbohidratos_totales'], 'grasas' => (float) $f['grasas_totales'],
                ]),
                'ingredientes' => [],
            ];
        }

        $suma = [];
        foreach ($this->conn->fetchAllAssociative(
            'SELECT pa.plato_id, pa.cantidad_gramos, a.id, a.nombre, a.tipo_alimento, a.calorias, a.proteinas, a.carbohidratos, a.grasas
             FROM plato_alimentos pa JOIN alimentos a ON a.id = pa.alimento_id
             WHERE pa.plato_id IN (?) ORDER BY pa.plato_id, pa.orden, pa.id',
            [$ids],
            [ArrayParameterType::INTEGER]
        ) as $f) {
            $platoId = (int) $f['plato_id'];
            if (!isset($platos[$platoId])) {
                continue;
            }
            $gramos = (float) $f['cantidad_gramos'];
            $macros = self::porcion($f, $gramos);
            foreach (self::MACROS as $m) {
                $suma[$platoId][$m] = ($suma[$platoId][$m] ?? 0) + $macros[$m];
            }
            $platos[$platoId]['ingredientes'][] = [
                'id' => (int) $f['id'],
                'nombre' => $f['nombre'],
                'tipo' => self::categoria((string) $f['tipo_alimento'], (string) $f['nombre']),
                'gramos' => round($gramos, 1),
            ] + $macros + [
                // Valores del alimento por 100 g
                'por100' => array_map(fn ($m) => (float) $f[$m], array_combine(self::MACROS, self::MACROS)),
            ];
        }
        foreach ($suma as $platoId => $totales) {
            $platos[$platoId]['totales'] = self::redondear($totales);
            $platos[$platoId]['calculado'] = true;
        }

        return $platos;
    }

    /** Semana completa de una dieta: 7 días, sus comidas en orden, platos con ingredientes y totales */
    public function semana(int $dietaId): array
    {
        $filas = $this->conn->fetchAllAssociative(
            'SELECT id, plato_id, dia_semana, tipo_comida, orden, notas FROM dieta_platos WHERE dieta_id = ? ORDER BY orden, id',
            [$dietaId]
        );
        $platos = $this->platos(array_column($filas, 'plato_id'));

        $porDia = array_fill_keys(self::DIAS, []);
        foreach ($filas as $f) {
            $plato = $platos[(int) $f['plato_id']] ?? null;
            if (!$plato) {
                continue;
            }
            $comida = \in_array($f['tipo_comida'], self::COMIDAS, true) ? $f['tipo_comida'] : ($plato['tipoComida'] ?: 'almuerzo');
            $entrada = $plato + ['dietaPlatoId' => (int) $f['id'], 'notas' => $f['notas'], 'orden' => (int) $f['orden']];
            // Sin día = todos los días
            foreach ($f['dia_semana'] && isset($porDia[$f['dia_semana']]) ? [$f['dia_semana']] : self::DIAS as $dia) {
                $porDia[$dia][$comida][] = $entrada;
            }
        }

        $dias = [];
        $suma = array_fill_keys(self::MACROS, 0.0);
        $conPlatos = 0;
        foreach ($porDia as $dia => $comidas) {
            $totalDia = array_fill_keys(self::MACROS, 0.0);
            $lista = [];
            foreach (self::COMIDAS as $comida) {
                if (empty($comidas[$comida])) {
                    continue;
                }
                $totalComida = array_fill_keys(self::MACROS, 0.0);
                foreach ($comidas[$comida] as $p) {
                    foreach (self::MACROS as $m) {
                        $totalComida[$m] += $p['totales'][$m];
                    }
                }
                foreach (self::MACROS as $m) {
                    $totalDia[$m] += $totalComida[$m];
                }
                $lista[] = [
                    'tipo' => $comida,
                    'nombre' => self::NOMBRES_COMIDA[$comida],
                    'totales' => self::redondear($totalComida),
                    'platos' => $comidas[$comida],
                ];
            }
            if ($lista) {
                ++$conPlatos;
                foreach (self::MACROS as $m) {
                    $suma[$m] += $totalDia[$m];
                }
            }
            $dias[] = ['dia' => $dia, 'nombre' => self::NOMBRES_DIA[$dia], 'totales' => self::redondear($totalDia), 'comidas' => $lista];
        }

        return [
            'dias' => $dias,
            'media' => self::redondear(array_map(fn ($v) => $conPlatos ? $v / $conPlatos : 0, $suma)),
            'diasConPlatos' => $conPlatos,
            'totalPlatos' => \count($filas),
        ];
    }

    /**
     * Media diaria de varias dietas calculada en el momento (para listados).
     *
     * @param int[] $dietaIds
     * @return array<int, array{calorias:int, proteinas:float, carbohidratos:float, grasas:float, dias:int, platos:int}>
     */
    public function resumenes(array $dietaIds): array
    {
        $dietaIds = array_values(array_unique(array_map('intval', $dietaIds)));
        if ($dietaIds === []) {
            return [];
        }
        $filas = $this->conn->fetchAllAssociative(
            'SELECT dieta_id, plato_id, dia_semana FROM dieta_platos WHERE dieta_id IN (?)',
            [$dietaIds],
            [ArrayParameterType::INTEGER]
        );
        $totales = $this->totalesPlatos(array_column($filas, 'plato_id'));

        $porDieta = [];
        foreach ($filas as $f) {
            $t = $totales[(int) $f['plato_id']] ?? null;
            if (!$t) {
                continue;
            }
            $dia = $f['dia_semana'] ?: '*';
            $porDieta[(int) $f['dieta_id']]['platos'] = ($porDieta[(int) $f['dieta_id']]['platos'] ?? 0) + 1;
            foreach (self::MACROS as $m) {
                $porDieta[(int) $f['dieta_id']]['dias'][$dia][$m] = ($porDieta[(int) $f['dieta_id']]['dias'][$dia][$m] ?? 0) + $t[$m];
            }
        }

        $resultado = [];
        foreach ($dietaIds as $id) {
            $datos = $porDieta[$id] ?? null;
            if (!$datos) {
                $resultado[$id] = ['calorias' => 0, 'proteinas' => 0.0, 'carbohidratos' => 0.0, 'grasas' => 0.0, 'dias' => 0, 'platos' => 0];
                continue;
            }
            // Las filas sin día cuentan en todos los días
            $todos = $datos['dias']['*'] ?? null;
            unset($datos['dias']['*']);
            $dias = $datos['dias'];
            if ($todos) {
                foreach (self::DIAS as $dia) {
                    foreach (self::MACROS as $m) {
                        $dias[$dia][$m] = ($dias[$dia][$m] ?? 0) + $todos[$m];
                    }
                }
            }
            $n = max(1, \count($dias));
            $media = [];
            foreach (self::MACROS as $m) {
                $media[$m] = array_sum(array_column($dias, $m)) / $n;
            }
            $resultado[$id] = self::redondear($media) + ['dias' => \count($dias), 'platos' => $datos['platos']];
        }

        return $resultado;
    }

    /**
     * Totales de cada plato: de sus ingredientes si los tiene; si no, los guardados.
     *
     * @param int[] $ids
     * @return array<int, array{calorias:float, proteinas:float, carbohidratos:float, grasas:float, calculado:bool}>
     */
    public function totalesPlatos(array $ids): array
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        if ($ids === []) {
            return [];
        }
        $totales = [];
        foreach ($this->conn->fetchAllAssociative(
            'SELECT id, calorias_totales, proteinas_totales, carbohidratos_totales, grasas_totales FROM platos WHERE id IN (?)',
            [$ids],
            [ArrayParameterType::INTEGER]
        ) as $f) {
            $totales[(int) $f['id']] = self::redondear([
                'calorias' => (float) $f['calorias_totales'], 'proteinas' => (float) $f['proteinas_totales'],
                'carbohidratos' => (float) $f['carbohidratos_totales'], 'grasas' => (float) $f['grasas_totales'],
            ]) + ['calculado' => false];
        }

        // Con ingredientes, la suma de sus porciones (igual que platos(), para que listados y detalle coincidan)
        $suma = [];
        foreach ($this->conn->fetchAllAssociative(
            'SELECT pa.plato_id, pa.cantidad_gramos, a.calorias, a.proteinas, a.carbohidratos, a.grasas
             FROM plato_alimentos pa JOIN alimentos a ON a.id = pa.alimento_id
             WHERE pa.plato_id IN (?)',
            [$ids],
            [ArrayParameterType::INTEGER]
        ) as $f) {
            foreach (self::porcion($f, (float) $f['cantidad_gramos']) as $m => $v) {
                $suma[(int) $f['plato_id']][$m] = ($suma[(int) $f['plato_id']][$m] ?? 0) + $v;
            }
        }
        foreach ($suma as $platoId => $t) {
            if (isset($totales[$platoId])) {
                $totales[$platoId] = self::redondear($t) + ['calculado' => true];
            }
        }

        return $totales;
    }

    /**
     * Guarda en cada plato los totales de sus ingredientes (solo los que cambian).
     *
     * @param int[]|null $ids null = todos
     */
    public function recalcularPlatos(?array $ids = null): int
    {
        if ($ids === null) {
            $ids = array_map('intval', $this->conn->fetchFirstColumn('SELECT DISTINCT plato_id FROM plato_alimentos'));
        }
        $cambiados = 0;
        foreach (array_chunk($ids, 500) as $lote) {
            $guardados = [];
            foreach ($this->conn->fetchAllAssociative(
                'SELECT id, calorias_totales, proteinas_totales, carbohidratos_totales, grasas_totales FROM platos WHERE id IN (?)',
                [$lote],
                [ArrayParameterType::INTEGER]
            ) as $f) {
                $guardados[(int) $f['id']] = $f;
            }
            foreach ($this->totalesPlatos($lote) as $id => $t) {
                if (!$t['calculado'] || !isset($guardados[$id])) {
                    continue;
                }
                $nuevo = [
                    'calorias_totales' => round($t['calorias'], 2), 'proteinas_totales' => round($t['proteinas'], 2),
                    'carbohidratos_totales' => round($t['carbohidratos'], 2), 'grasas_totales' => round($t['grasas'], 2),
                ];
                if ($this->distinto($guardados[$id], $nuevo)) {
                    $this->conn->update('platos', $nuevo, ['id' => $id]);
                    ++$cambiados;
                }
            }
        }

        return $cambiados;
    }

    /**
     * Guarda en cada dieta la media diaria de sus platos (solo las que cambian).
     *
     * @param int[]|null $ids null = todas las que tienen platos
     */
    public function recalcularDietas(?array $ids = null): int
    {
        if ($ids === null) {
            $ids = array_map('intval', $this->conn->fetchFirstColumn('SELECT DISTINCT dieta_id FROM dieta_platos'));
        }
        $cambiadas = 0;
        foreach (array_chunk($ids, 300) as $lote) {
            $guardadas = [];
            foreach ($this->conn->fetchAllAssociative(
                'SELECT id, calorias_totales, proteinas_totales, carbohidratos_totales, grasas_totales FROM dietas WHERE id IN (?)',
                [$lote],
                [ArrayParameterType::INTEGER]
            ) as $f) {
                $guardadas[(int) $f['id']] = $f;
            }
            foreach ($this->resumenes($lote) as $id => $r) {
                if (!isset($guardadas[$id]) || $r['platos'] === 0) {
                    continue;
                }
                $nuevo = [
                    'calorias_totales' => (int) round($r['calorias']), 'proteinas_totales' => round($r['proteinas'], 2),
                    'carbohidratos_totales' => round($r['carbohidratos'], 2), 'grasas_totales' => round($r['grasas'], 2),
                ];
                if ($this->distinto($guardadas[$id], $nuevo)) {
                    $this->conn->update('dietas', $nuevo, ['id' => $id]);
                    ++$cambiadas;
                }
            }
        }

        return $cambiadas;
    }

    /** Recalcula las dietas que usan alguno de estos platos (tras editar un plato) */
    public function recalcularDietasConPlatos(array $platoIds): int
    {
        if ($platoIds === []) {
            return 0;
        }
        $dietas = $this->conn->fetchFirstColumn(
            'SELECT DISTINCT dieta_id FROM dieta_platos WHERE plato_id IN (?)',
            [array_map('intval', $platoIds)],
            [ArrayParameterType::INTEGER]
        );

        return $dietas ? $this->recalcularDietas(array_map('intval', $dietas)) : 0;
    }

    /**
     * Objetivo y estilo de una dieta deducidos de su nombre (para filtrar el catálogo).
     *
     * @return array{objetivo: ?string, estilo: string}
     */
    public static function clasificar(string $nombre, ?string $descripcion = null): array
    {
        $n = self::norm($nombre);
        $objetivo = null;
        foreach ([$n, self::norm((string) $descripcion)] as $texto) {
            $objetivo = match (true) {
                (bool) preg_match('/perdida de (grasa|peso)|adelgaz|deficit/', $texto) => 'perder_peso',
                (bool) preg_match('/definicion|definir/', $texto) => 'definicion',
                (bool) preg_match('/volumen|ganar (masa|musculo)|ganancia muscular/', $texto) => 'ganar_masa',
                (bool) preg_match('/rendimiento|deportista|resistencia/', $texto) => 'rendimiento',
                (bool) preg_match('/mantenimiento|equilibrad|mediterrane/', $texto) => 'mantenimiento',
                default => null,
            };
            if ($objetivo) {
                break;
            }
        }
        $estilo = match (true) {
            str_contains($n, 'vegana') => 'vegana',
            str_contains($n, 'vegetariana') => 'vegetariana',
            str_contains($n, 'pescetariana') => 'pescetariana',
            str_contains($n, 'sin lactosa') => 'sin_lactosa',
            str_contains($n, 'sin gluten') => 'sin_gluten',
            default => 'omnivora',
        };

        return ['objetivo' => $objetivo, 'estilo' => $estilo];
    }

    /**
     * Grupo de alimentos que se muestra en la app. Unifica categorías antiguas
     * (cereal, vegetal, fruto_seco, azucar…) en las que usan los creadores de platos.
     */
    public static function categoria(string $tipo, string $nombre = ''): string
    {
        $n = self::norm($nombre);
        $tipo = self::norm($tipo);

        return match (true) {
            (bool) preg_match('/\b(patata|boniato|batata|yuca|gnocchi)/', $n) => 'carbohidrato',
            (bool) preg_match('/\b(aceite|mantequilla|aceituna|chocolate|tahini|crema de (cacahuete|almendra|anacardo))/', $n) => 'grasa',
            (bool) preg_match('/\b(bebida de|leche de (avena|almendra|soja|arroz|coco)|yogur de soja)/', $n) => 'lacteo',
            (bool) preg_match('/\b(miel|azucar|mermelada|sirope)\b/', $n) => 'carbohidrato',
            \in_array($tipo, ['cereal', 'azucar', 'tuberculo', 'harina'], true) => 'carbohidrato',
            \in_array($tipo, ['vegetal', 'hortaliza'], true) => 'verdura',
            \in_array($tipo, ['fruto_seco', 'semilla', 'semillas'], true) => 'grasa',
            \in_array($tipo, self::CATEGORIAS, true) => $tipo,
            default => 'otro',
        };
    }

    /** Minúsculas, sin tildes y sin espacios repetidos: "Jalón al Pecho" = "jalon al pecho" */
    public static function norm(string $texto): string
    {
        $t = mb_strtolower(trim($texto), 'UTF-8');
        $t = strtr($t, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n', '×' => 'x']);

        return preg_replace('/\s+/', ' ', $t);
    }

    /**
     * Calorías y macros de una cantidad de alimento, redondeados una sola vez como se muestran
     * (kcal enteras, macros con un decimal). Plato, comida, día y media suman estos valores,
     * así que cualquier total coincide con la suma de lo que se ve.
     *
     * @param array<string, mixed> $alimento valores por 100 g
     * @return array{calorias:int, proteinas:float, carbohidratos:float, grasas:float}
     */
    private static function porcion(array $alimento, float $gramos): array
    {
        $r = [];
        foreach (self::MACROS as $m) {
            $v = (float) $alimento[$m] * $gramos / 100;
            $r[$m] = $m === 'calorias' ? (int) round($v) : round($v, 1);
        }

        return $r;
    }

    /**
     * kcal enteras y macros con un decimal. El redondeo previo a 6 decimales quita el ruido de sumar
     * decimales en coma flotante, para que el resultado no dependa del orden de la suma.
     *
     * @param array<string,float> $m
     */
    private static function redondear(array $m): array
    {
        $r = [];
        foreach (self::MACROS as $k) {
            $v = round((float) ($m[$k] ?? 0), 6);
            $r[$k] = $k === 'calorias' ? (int) round($v) : round($v, 1);
        }

        return $r;
    }

    private function distinto(array $guardado, array $nuevo): bool
    {
        foreach ($nuevo as $k => $v) {
            if ($guardado[$k] === null || abs((float) $guardado[$k] - (float) $v) > 0.01) {
                return true;
            }
        }

        return false;
    }
}
