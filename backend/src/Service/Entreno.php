<?php

namespace App\Service;

use Doctrine\DBAL\ArrayParameterType;
use Doctrine\DBAL\Connection;

/**
 * Datos de las rutinas para mostrarlas (el equivalente de Nutricion para las dietas):
 *  - semana(): los días de la rutina con cada ejercicio, sus series, repeticiones y descanso.
 *  - resumenes(): para las tarjetas del catálogo, días que se entrena, ejercicios distintos,
 *    series a la semana y series por grupo muscular.
 */
class Entreno
{
    private const NOMBRE_DIA = [1 => 'Lunes', 2 => 'Martes', 3 => 'Miércoles', 4 => 'Jueves', 5 => 'Viernes', 6 => 'Sábado', 7 => 'Domingo'];

    public function __construct(private Connection $conn)
    {
    }

    /**
     * La semana completa de una rutina. Si sus días están colocados en la semana (lunes a domingo),
     * salen los 7 y los que no tiene son de descanso; si no ("Día 1", "Día 2"...), salen en su orden.
     *
     * @return array{dias: list<array>, diasEntreno: int, ejercicios: int, series: int, grupos: array<string, int>}
     */
    public function semana(int $rutinaId): array
    {
        $filas = $this->conn->fetchAllAssociative(
            'SELECT id, dia_semana, concepto, es_descanso, orden FROM dias_entrenamiento
             WHERE entrenamiento_id = ? ORDER BY orden, dia_semana, id',
            [$rutinaId]
        );

        $porDia = [];
        if ($filas) {
            $ejercicios = $this->conn->fetchAllAssociative(
                'SELECT x.id, x.dia_entrenamiento_id, x.series, x.repeticiones, x.descanso_segundos, x.notas,
                        e.id AS ejercicio_id, e.nombre, e.descripcion, e.grupo_muscular, e.tipo, e.nivel_dificultad,
                        e.imagen_url, e.video_url
                 FROM dias_ejercicios x
                 JOIN ejercicios e ON e.id = x.ejercicio_id
                 WHERE x.dia_entrenamiento_id IN (?)
                 ORDER BY x.orden, x.id',
                [array_map('intval', array_column($filas, 'id'))],
                [ArrayParameterType::INTEGER]
            );
            foreach ($ejercicios as $e) {
                $porDia[(int) $e['dia_entrenamiento_id']][] = $this->ejercicio($e);
            }
        } else {
            // Rutinas antiguas sin días: todos sus ejercicios en una sola sesión
            $antiguos = $this->conn->fetchAllAssociative(
                'SELECT x.id, x.series, x.repeticiones, x.descanso_segundos, x.notas,
                        e.id AS ejercicio_id, e.nombre, e.descripcion, e.grupo_muscular, e.tipo, e.nivel_dificultad,
                        e.imagen_url, e.video_url
                 FROM entrenamiento_ejercicios x
                 JOIN ejercicios e ON e.id = x.ejercicio_id
                 WHERE x.entrenamiento_id = ?
                 ORDER BY x.orden, x.id',
                [$rutinaId]
            );
            if ($antiguos) {
                $filas = [['id' => 0, 'dia_semana' => null, 'concepto' => 'Sesión', 'es_descanso' => 0, 'orden' => 1]];
                $porDia[0] = array_map(fn ($e) => $this->ejercicio($e), $antiguos);
            }
        }

        $diasSemana = array_map(fn ($f) => $f['dia_semana'] !== null ? (int) $f['dia_semana'] : null, $filas);
        $enSemana = $filas
            && !\in_array(null, $diasSemana, true)
            && min($diasSemana) >= 1 && max($diasSemana) <= 7
            && \count(array_unique($diasSemana)) === \count($diasSemana);

        $dias = [];
        if ($enSemana) {
            $deCadaDia = array_combine($diasSemana, $filas);
            for ($d = 1; $d <= 7; ++$d) {
                $f = $deCadaDia[$d] ?? null;
                $dias[] = $this->dia($d, self::NOMBRE_DIA[$d], $f, $f ? ($porDia[(int) $f['id']] ?? []) : []);
            }
        } else {
            foreach (array_values($filas) as $i => $f) {
                $dias[] = $this->dia(null, 'Día ' . ($i + 1), $f, $porDia[(int) $f['id']] ?? []);
            }
        }

        $grupos = [];
        $distintos = [];
        $series = 0;
        $diasEntreno = 0;
        foreach ($dias as $dia) {
            if ($dia['ejercicios']) {
                ++$diasEntreno;
            }
            foreach ($dia['ejercicios'] as $e) {
                $series += $e['series'];
                $distintos[$e['ejercicioId']] = true;
                $clave = mb_strtolower((string) $e['grupo']);
                $grupos[$clave] = ($grupos[$clave] ?? 0) + $e['series'];
            }
        }
        arsort($grupos);

        return [
            'dias' => $dias,
            'diasEntreno' => $diasEntreno,
            'ejercicios' => \count($distintos),
            'series' => $series,
            'grupos' => $grupos,
        ];
    }

    /**
     * Resumen de varias rutinas a la vez, para las tarjetas.
     *
     * @param int[] $ids
     * @return array<int, array{dias: int, ejercicios: int, series: int, grupos: array<string, int>}>
     */
    public function resumenes(array $ids): array
    {
        $ids = array_values(array_unique(array_map('intval', $ids)));
        if (!$ids) {
            return [];
        }
        $resumen = [];
        foreach ($ids as $id) {
            $resumen[$id] = ['dias' => 0, 'ejercicios' => 0, 'series' => 0, 'grupos' => []];
        }

        $totales = $this->conn->fetchAllAssociative(
            'SELECT d.entrenamiento_id AS id, COUNT(DISTINCT d.id) AS dias,
                    COUNT(DISTINCT x.ejercicio_id) AS ejercicios, SUM(x.series) AS series
             FROM dias_entrenamiento d
             JOIN dias_ejercicios x ON x.dia_entrenamiento_id = d.id
             WHERE d.entrenamiento_id IN (?)
             GROUP BY d.entrenamiento_id',
            [$ids],
            [ArrayParameterType::INTEGER]
        );
        foreach ($totales as $t) {
            $resumen[(int) $t['id']]['dias'] = (int) $t['dias'];
            $resumen[(int) $t['id']]['ejercicios'] = (int) $t['ejercicios'];
            $resumen[(int) $t['id']]['series'] = (int) $t['series'];
        }

        $grupos = $this->conn->fetchAllAssociative(
            'SELECT d.entrenamiento_id AS id, LOWER(e.grupo_muscular) AS grupo, SUM(x.series) AS series
             FROM dias_entrenamiento d
             JOIN dias_ejercicios x ON x.dia_entrenamiento_id = d.id
             JOIN ejercicios e ON e.id = x.ejercicio_id
             WHERE d.entrenamiento_id IN (?)
             GROUP BY d.entrenamiento_id, LOWER(e.grupo_muscular)
             ORDER BY series DESC',
            [$ids],
            [ArrayParameterType::INTEGER]
        );
        foreach ($grupos as $g) {
            $resumen[(int) $g['id']]['grupos'][(string) $g['grupo']] = (int) $g['series'];
        }

        return $resumen;
    }

    private function dia(?int $diaSemana, string $nombre, ?array $fila, array $ejercicios): array
    {
        return [
            'dia' => $diaSemana,
            'nombre' => $nombre,
            'concepto' => $fila && !$fila['es_descanso'] && $ejercicios ? ($fila['concepto'] ?: 'Entreno') : 'Descanso',
            'descanso' => !$ejercicios,
            'ejercicios' => $ejercicios,
            'series' => array_sum(array_column($ejercicios, 'series')),
        ];
    }

    private function ejercicio(array $e): array
    {
        $notas = $e['notas'] !== null && trim((string) $e['notas']) !== '' ? trim((string) $e['notas']) : null;

        return [
            'id' => (int) $e['id'],
            'ejercicioId' => (int) $e['ejercicio_id'],
            'nombre' => $e['nombre'],
            'descripcion' => $e['descripcion'],
            'grupo' => $e['grupo_muscular'],
            'tipo' => $e['tipo'],
            'nivel' => $e['nivel_dificultad'],
            'imagenUrl' => $e['imagen_url'],
            'videoUrl' => $e['video_url'],
            'series' => (int) $e['series'],
            'repeticiones' => (int) $e['repeticiones'],
            'descanso' => (int) $e['descanso_segundos'],
            'notas' => $notas,
            // Lo que cuentan las repeticiones: veces, segundos o minutos (lo dice la nota del plan)
            'unidad' => $notas && preg_match('/\bminutos?\b/i', $notas) ? 'min'
                : ($notas && preg_match('/\bsegundos?\b/i', $notas) ? 's' : 'reps'),
        ];
    }
}
