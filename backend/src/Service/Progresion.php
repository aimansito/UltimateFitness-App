<?php

namespace App\Service;

/**
 * Entrenador inteligente: a partir de lo que el usuario registró en las últimas sesiones
 * de un ejercicio, propone qué hacer en la siguiente (progresión doble):
 *  - Si completó todas las series con las repeticiones objetivo, sube el peso.
 *  - Si se quedó cerca, repite el peso hasta completarlas.
 *  - Si falla claramente dos veces o lleva tres sesiones estancado, descarga un 10 %.
 *  - Si vuelve tras varias semanas sin hacerlo, empieza algo más suave.
 *  - Sin peso (peso corporal), progresa en repeticiones.
 */
class Progresion
{
    private const GRUPOS_PESADOS = ['piernas', 'gluteos', 'cadera', 'espalda'];
    private const DIAS_PARA_VOLVER = 28;
    private const MAX_REPS_CORPORAL = 20;

    /**
     * @param array $sesiones Sesiones de un ejercicio, la más reciente primero:
     *                        [['fecha' => 'Y-m-d', 'series' => [['repeticiones' => int, 'peso' => ?float], ...]], ...]
     * @param array|null $plan ['series' => int, 'repeticiones' => int] de la rutina (opcional)
     */
    public function sugerir(array $sesiones, ?array $plan, ?string $grupoMuscular, ?\DateTimeImmutable $hoy = null): array
    {
        $hoy ??= new \DateTimeImmutable('today');
        $sesiones = array_values(array_filter($sesiones, fn ($s) => !empty($s['series'])));

        $planSeries = max(0, (int) ($plan['series'] ?? 0));
        $planReps = max(0, (int) ($plan['repeticiones'] ?? 0));

        if (!$sesiones) {
            return $this->respuesta(
                'empezar',
                $planSeries ?: 3,
                $planReps ?: 10,
                null,
                'Primera sesión',
                'Elige un peso con el que llegues a todas las repeticiones dejando 1 o 2 en la recámara. A partir de ahí te diré cuándo subir.'
            );
        }

        $ultima = $this->analizar($sesiones[0]);
        $objetivoReps = $planReps ?: $ultima['repsObjetivo'];
        $objetivoSeries = $planSeries ?: $ultima['seriesTrabajo'];
        $peso = $ultima['peso'];

        // Vuelve tras mucho tiempo sin hacer el ejercicio
        $dias = (int) (new \DateTimeImmutable($sesiones[0]['fecha']))->diff($hoy)->days;
        if ($dias >= self::DIAS_PARA_VOLVER) {
            $semanas = intdiv($dias, 7);
            if ($peso === null) {
                return $this->respuesta('volver', $objetivoSeries, max(1, $objetivoReps - 2), null, 'Vuelta suave',
                    "Hace {$semanas} semanas que no lo haces: baja un par de repeticiones esta sesión y recupera el ritmo.");
            }
            return $this->respuesta('volver', $objetivoSeries, $objetivoReps, $this->redondear($peso * 0.9, $peso), 'Vuelta suave',
                "Hace {$semanas} semanas que no lo haces: empieza un 10 % por debajo de tu último peso ({$this->kg($peso)}).");
        }

        // Peso corporal: se progresa en repeticiones
        if ($peso === null) {
            if ($ultima['repsMin'] >= $objetivoReps && $ultima['seriesTrabajo'] >= $objetivoSeries) {
                $nuevas = $ultima['repsMin'] + 2;
                if ($nuevas > self::MAX_REPS_CORPORAL) {
                    return $this->respuesta('subir', $objetivoSeries, $objetivoReps, null, 'Hazlo más difícil',
                        'Ya pasas de ' . self::MAX_REPS_CORPORAL . ' repeticiones: añade lastre o pasa a una variante más exigente.');
                }
                return $this->respuesta('reps', $objetivoSeries, $nuevas, null, 'Más repeticiones',
                    "Completaste todas las series: intenta {$nuevas} repeticiones en cada una.");
            }
            return $this->respuesta('mantener', $objetivoSeries, $objetivoReps, null, 'Repite el objetivo',
                "Intenta llegar a {$objetivoReps} repeticiones en todas las series antes de subir.");
        }

        $completo = $ultima['repsMin'] >= $objetivoReps && $ultima['seriesTrabajo'] >= $objetivoSeries;
        if ($completo) {
            $nuevo = $this->redondear($peso + $this->incremento($peso, $grupoMuscular), $peso);
            return $this->respuesta('subir', $objetivoSeries, $objetivoReps, $nuevo, 'Sube peso',
                "Completaste {$objetivoSeries}×{$objetivoReps} con {$this->kg($peso)}. Toca subir a {$this->kg($nuevo)}.");
        }

        // Estancado: tres sesiones seguidas con el mismo peso sin completarlo
        $estancado = \count($sesiones) >= 3;
        for ($i = 0; $i < 3 && $estancado; $i++) {
            $s = $this->analizar($sesiones[$i]);
            $estancado = $s['peso'] !== null && abs($s['peso'] - $peso) < 0.01
                && !($s['repsMin'] >= $objetivoReps && $s['seriesTrabajo'] >= $objetivoSeries);
        }

        // Fallo claro: la media se queda a más de 2 repeticiones del objetivo
        $falloClaro = $ultima['repsMedia'] < $objetivoReps - 2;
        $falloAnterior = false;
        if ($falloClaro && isset($sesiones[1])) {
            $anterior = $this->analizar($sesiones[1]);
            $falloAnterior = $anterior['peso'] !== null && $anterior['peso'] >= $peso - 0.01
                && $anterior['repsMedia'] < $objetivoReps - 2;
        }

        if ($estancado || ($falloClaro && $falloAnterior)) {
            $nuevo = $this->redondear($peso * 0.9, $peso);
            $motivo = $estancado
                ? "Llevas 3 sesiones con {$this->kg($peso)} sin completarlo. Baja a {$this->kg($nuevo)}, completa las series y vuelve a subir con más margen."
                : "Dos sesiones seguidas lejos del objetivo. Baja a {$this->kg($nuevo)} para hacer las repeticiones con buena técnica.";
            return $this->respuesta('bajar', $objetivoSeries, $objetivoReps, $nuevo, 'Descarga', $motivo);
        }

        $faltan = max(0, $objetivoSeries * $objetivoReps - $ultima['repsTotales']);
        if ($falloClaro) {
            $motivo = "Hoy costó más de lo normal. Repite {$this->kg($peso)} y busca las {$objetivoReps} repeticiones.";
        } elseif ($ultima['repsMin'] >= $objetivoReps) {
            // Hizo bien las repeticiones, pero menos series de las que marca la rutina
            $motivo = "Hiciste {$ultima['seriesTrabajo']} de {$objetivoSeries} series con {$this->kg($peso)}. Completa las {$objetivoSeries} y subimos.";
        } else {
            $motivo = "Te faltaron {$faltan} repeticiones para completar {$objetivoSeries}×{$objetivoReps}. Repite {$this->kg($peso)} y cuando lo completes, subimos.";
        }
        return $this->respuesta('mantener', $objetivoSeries, $objetivoReps, $peso, 'Mantén el peso', $motivo);
    }

    /** Series de trabajo de una sesión: las hechas con el peso máximo (o todas, si son sin peso) */
    private function analizar(array $sesion): array
    {
        $series = $sesion['series'];
        $pesos = array_filter(array_map(fn ($s) => $s['peso'] !== null ? (float) $s['peso'] : null, $series), fn ($p) => $p !== null && $p > 0);
        $peso = $pesos ? max($pesos) : null;

        $trabajo = $peso === null
            ? $series
            : array_values(array_filter($series, fn ($s) => $s['peso'] !== null && abs((float) $s['peso'] - $peso) < 0.01));
        $reps = array_map(fn ($s) => (int) $s['repeticiones'], $trabajo);

        return [
            'peso' => $peso,
            'seriesTrabajo' => \count($trabajo),
            'repsMin' => min($reps),
            'repsMedia' => array_sum($reps) / \count($reps),
            'repsTotales' => array_sum($reps),
            // Sin plan, el objetivo es lo que hizo en su mejor serie
            'repsObjetivo' => max($reps),
        ];
    }

    private function incremento(float $peso, ?string $grupo): float
    {
        $pesado = \in_array(mb_strtolower((string) $grupo), self::GRUPOS_PESADOS, true);
        if ($pesado && $peso >= 40) {
            return 5.0;
        }
        if ($peso >= 20) {
            return 2.5;
        }
        return 1.0;
    }

    /** Redondea a un salto realista: 2,5 kg en pesos medios y altos, 0,5 kg en pesos pequeños */
    private function redondear(float $valor, float $referencia): float
    {
        $paso = $referencia >= 20 ? 2.5 : 0.5;
        $r = round($valor / $paso) * $paso;
        return max($paso, $r);
    }

    private function kg(float $v): string
    {
        $t = fmod($v, 1.0) === 0.0 ? (string) (int) $v : str_replace('.', ',', rtrim(rtrim(number_format($v, 2, '.', ''), '0'), '.'));
        return $t . ' kg';
    }

    private function respuesta(string $accion, int $series, int $reps, ?float $peso, string $titulo, string $motivo): array
    {
        return [
            'accion' => $accion,
            'series' => max(1, min(10, $series)),
            'repeticiones' => max(1, $reps),
            'peso' => $peso,
            'titulo' => $titulo,
            'motivo' => $motivo,
        ];
    }
}
