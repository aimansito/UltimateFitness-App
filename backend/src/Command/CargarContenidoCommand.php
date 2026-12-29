<?php

namespace App\Command;

use App\Entity\Usuario;
use App\Service\GeneradorPlan;
use App\Service\Nutricion;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Carga el contenido de datos/contenido_inicial.php y datos/contenido_ampliado.php: alimentos, ejercicios,
 * platos, y rutinas y dietas publicadas por la cuenta oficial "Ultimate Fitness". Además genera las dietas
 * oficiales de 'dietas_generadas' (objetivo × calorías × estilo) eligiendo, con el mismo planificador que el
 * plan personalizado, la semana de platos del catálogo que mejor se ajusta a cada combinación.
 *
 * Antes y después ejecuta app:reparar-datos, así los valores de los alimentos están corregidos al planificar
 * y todos los totales quedan recalculados al terminar.
 *
 * Es idempotente: lo que ya existe (mismo nombre, sin distinguir mayúsculas ni tildes) se reutiliza
 * y no se duplica. Valida todo antes de escribir y lo guarda en una sola transacción.
 *
 *   php bin/console app:cargar-contenido
 */
#[AsCommand(name: 'app:cargar-contenido', description: 'Carga alimentos, ejercicios, platos, rutinas y dietas de la cuenta oficial')]
class CargarContenidoCommand extends Command
{
    public const EMAIL_OFICIAL = 'equipo@ultimatefitnessuf.com';
    private const DIAS = [1 => 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
    private const ORDEN_COMIDAS = ['desayuno', 'media_manana', 'almuerzo', 'merienda', 'post_entreno', 'cena'];

    private array $resumen = [];

    public function __construct(
        private Connection $conn,
        private EntityManagerInterface $em,
        private UserPasswordHasherInterface $hasher,
        private GeneradorPlan $generador,
        #[Autowire('%kernel.project_dir%')] private string $raiz,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $datos = $this->leerDatos();

        $oficial = $this->cuentaOficial();
        $io->text('Cuenta oficial: ' . self::EMAIL_OFICIAL . ' (id ' . $oficial . ')');

        // Primero se reparan los datos que ya hay (alimentos duplicados o con valores fuera de criterio)
        if ($this->reparar($output) !== Command::SUCCESS) {
            return Command::FAILURE;
        }

        try {
            $this->conn->transactional(function () use ($datos, $oficial, $io) {
                $alimentos = $this->cargarAlimentos($datos['alimentos']);
                $ejercicios = $this->cargarEjercicios($datos['ejercicios']);
                $this->validar($datos, $alimentos, $ejercicios);
                $platos = $this->cargarPlatos($datos['platos'], $alimentos);
                $this->cargarRutinas($datos['rutinas'], $ejercicios, $oficial);
                $this->cargarDietas($datos['dietas'], $platos, $oficial);
                $this->generarDietas($datos['dietas_generadas'], $oficial, $io);
                $this->generarRutinas($datos['rutinas_generadas'], $oficial);
            });
        } catch (\RuntimeException $e) {
            $io->error($e->getMessage());
            return Command::FAILURE;
        }

        // Y al final se recalculan todos los totales y se completan las dietas que estuvieran vacías
        if ($this->reparar($output) !== Command::SUCCESS) {
            return Command::FAILURE;
        }

        $io->table(['Contenido', 'Creados', 'Ya existían'], array_map(
            fn ($k, $v) => [$k, $v['creados'] ?? 0, $v['existentes'] ?? 0],
            array_keys($this->resumen),
            $this->resumen
        ));
        $io->success('Contenido cargado.');

        return Command::SUCCESS;
    }

    /** Une los dos ficheros de contenido (el ampliado añade alimentos, platos y las dietas generadas) */
    private function leerDatos(): array
    {
        $datos = require $this->raiz . '/datos/contenido_inicial.php';
        $ampliado = is_file($this->raiz . '/datos/contenido_ampliado.php') ? require $this->raiz . '/datos/contenido_ampliado.php' : [];
        foreach (['alimentos', 'ejercicios', 'platos', 'rutinas', 'dietas'] as $seccion) {
            $datos[$seccion] = ($datos[$seccion] ?? []) + ($ampliado[$seccion] ?? []);
        }
        $datos['dietas_generadas'] = $ampliado['dietas_generadas'] ?? ['objetivos' => [], 'estilos' => []];
        $datos['rutinas_generadas'] = $ampliado['rutinas_generadas'] ?? ['objetivos' => [], 'lugares' => [], 'enfoques' => []];

        return $datos;
    }

    private function reparar(OutputInterface $output): int
    {
        return $this->getApplication()->find('app:reparar-datos')->run(new ArrayInput([]), $output);
    }

    /** Cuenta "Ultimate Fitness" con perfil público. Sin contraseña conocida: no se usa para iniciar sesión. */
    private function cuentaOficial(): int
    {
        $repo = $this->em->getRepository(Usuario::class);
        $u = $repo->findOneBy(['email' => self::EMAIL_OFICIAL]);
        if ($u) {
            $this->contar('Cuenta oficial', false);
            return $u->getId();
        }
        $u = (new Usuario())
            ->setNombre('Ultimate Fitness')
            ->setApellidos('Equipo')
            ->setEmail(self::EMAIL_OFICIAL)
            ->setBioCorta('Rutinas y dietas preparadas por el equipo de Ultimate Fitness. Guárdalas o cópialas y adáptalas a ti.')
            ->setEmailVerificado(true)
            ->setPerfilPublico(true);
        $u->setPasswordHash($this->hasher->hashPassword($u, bin2hex(random_bytes(32))));
        $this->em->persist($u);
        $this->em->flush();
        $this->contar('Cuenta oficial', true);

        return $u->getId();
    }

    /** @return array<string, array{id:int,kcal:float,p:float,c:float,g:float}> por nombre normalizado */
    private function cargarAlimentos(array $catalogo): array
    {
        $mapa = $this->leerAlimentos();
        foreach ($catalogo as $nombre => [$tipo, $kcal, $p, $c, $g, $precio, $desc]) {
            if (isset($mapa[self::norm($nombre)])) {
                $this->contar('Alimentos', false);
                continue;
            }
            $this->conn->insert('alimentos', [
                'nombre' => $nombre, 'tipo_alimento' => Nutricion::categoria($tipo, $nombre), 'descripcion' => $desc,
                'calorias' => $kcal, 'proteinas' => $p, 'carbohidratos' => $c, 'grasas' => $g, 'precio_kg' => $precio,
            ]);
            $this->contar('Alimentos', true);
        }

        return $this->leerAlimentos();
    }

    private function leerAlimentos(): array
    {
        $mapa = [];
        foreach ($this->conn->fetchAllAssociative('SELECT id, nombre, calorias, proteinas, carbohidratos, grasas FROM alimentos ORDER BY id') as $f) {
            $mapa[self::norm($f['nombre'])] ??= [
                'id' => (int) $f['id'], 'kcal' => (float) $f['calorias'], 'p' => (float) $f['proteinas'],
                'c' => (float) $f['carbohidratos'], 'g' => (float) $f['grasas'],
            ];
        }
        return $mapa;
    }

    /** @return array<string,int> id por nombre normalizado */
    private function cargarEjercicios(array $catalogo): array
    {
        $mapa = $this->leerEjercicios();
        foreach ($catalogo as $nombre => [$tipo, $grupo, $nivel, $desc]) {
            if (isset($mapa[self::norm($nombre)])) {
                $this->contar('Ejercicios', false);
                continue;
            }
            $this->conn->insert('ejercicios', [
                'nombre' => $nombre, 'tipo' => $tipo, 'grupo_muscular' => $grupo, 'descripcion' => $desc,
                'nivel_dificultad' => $nivel, 'valoracion_promedio' => 0, 'total_valoraciones' => 0,
            ]);
            $this->contar('Ejercicios', true);
        }

        return $this->leerEjercicios();
    }

    private function leerEjercicios(): array
    {
        $mapa = [];
        foreach ($this->conn->fetchAllAssociative('SELECT id, nombre FROM ejercicios ORDER BY id') as $f) {
            $mapa[self::norm($f['nombre'])] ??= (int) $f['id'];
        }
        return $mapa;
    }

    /** Comprueba que cada ingrediente, ejercicio y plato referenciado existe antes de crear nada más */
    private function validar(array $datos, array $alimentos, array $ejercicios): void
    {
        $faltan = [];
        foreach ($datos['platos'] as $plato => $d) {
            foreach (array_keys($d[6]) as $ing) {
                if (!isset($alimentos[self::norm($ing)])) {
                    $faltan[] = "alimento «{$ing}» (plato «{$plato}»)";
                }
            }
        }
        foreach ($datos['rutinas'] as $rutina => $r) {
            foreach ($r[4] as [, $ejs]) {
                foreach ($ejs as [$ej]) {
                    if (!isset($ejercicios[self::norm($ej)])) {
                        $faltan[] = "ejercicio «{$ej}» (rutina «{$rutina}»)";
                    }
                }
            }
        }
        $platosConocidos = array_map([self::class, 'norm'], array_merge(
            array_keys($datos['platos']),
            $this->conn->fetchFirstColumn('SELECT nombre FROM platos')
        ));
        foreach ($datos['dietas'] as $dieta => [, $comidas]) {
            foreach ($comidas as $lista) {
                foreach ($lista as $p) {
                    if (!\in_array(self::norm($p), $platosConocidos, true)) {
                        $faltan[] = "plato «{$p}» (dieta «{$dieta}»)";
                    }
                }
            }
        }
        if ($faltan) {
            throw new \RuntimeException("No se ha cargado nada. Faltan:\n- " . implode("\n- ", array_unique($faltan)));
        }
    }

    /** @return array<string, array{id:int,kcal:float,p:float,c:float,g:float}> por nombre normalizado */
    private function cargarPlatos(array $catalogo, array $alimentos): array
    {
        $existentes = [];
        foreach ($this->conn->fetchAllAssociative('SELECT id, nombre FROM platos ORDER BY id') as $f) {
            $existentes[self::norm($f['nombre'])] ??= (int) $f['id'];
        }

        foreach ($catalogo as $nombre => [$comida, $dificultad, $minutos, , $desc, $instr, $ingredientes]) {
            if (isset($existentes[self::norm($nombre)])) {
                $this->contar('Platos', false);
                continue;
            }
            $t = ['kcal' => 0, 'p' => 0, 'c' => 0, 'g' => 0];
            foreach ($ingredientes as $ing => $gramos) {
                $a = $alimentos[self::norm($ing)];
                foreach ($t as $k => $v) {
                    $t[$k] += $a[$k] * $gramos / 100;
                }
            }
            $this->conn->insert('platos', [
                'creador_id' => null, 'nombre' => $nombre, 'descripcion' => $desc, 'instrucciones' => $instr,
                'tipo_comida' => $comida, 'tiempo_preparacion' => $minutos, 'dificultad' => $dificultad,
                'calorias_totales' => round($t['kcal'], 2), 'proteinas_totales' => round($t['p'], 2),
                'carbohidratos_totales' => round($t['c'], 2), 'grasas_totales' => round($t['g'], 2),
                'es_publico' => 1, 'valoracion_promedio' => 0, 'total_valoraciones' => 0,
            ]);
            $id = (int) $this->conn->lastInsertId();
            $orden = 1;
            foreach ($ingredientes as $ing => $gramos) {
                $this->conn->insert('plato_alimentos', [
                    'plato_id' => $id, 'alimento_id' => $alimentos[self::norm($ing)]['id'], 'cantidad_gramos' => $gramos, 'orden' => $orden++,
                ]);
            }
            $existentes[self::norm($nombre)] = $id;
            $this->contar('Platos', true);
        }

        $mapa = [];
        foreach ($this->conn->fetchAllAssociative(
            'SELECT id, nombre, calorias_totales, proteinas_totales, carbohidratos_totales, grasas_totales FROM platos ORDER BY id'
        ) as $f) {
            $mapa[self::norm($f['nombre'])] ??= [
                'id' => (int) $f['id'], 'kcal' => (float) $f['calorias_totales'], 'p' => (float) $f['proteinas_totales'],
                'c' => (float) $f['carbohidratos_totales'], 'g' => (float) $f['grasas_totales'],
            ];
        }
        return $mapa;
    }

    private function cargarRutinas(array $catalogo, array $ejercicios, int $oficial): void
    {
        foreach ($catalogo as $nombre => [$tipo, $minutos, $nivel, $desc, $dias]) {
            $ya = $this->conn->fetchOne('SELECT id FROM entrenamientos WHERE nombre = ? AND creador_usuario_id = ?', [$nombre, $oficial]);
            if ($ya) {
                // Ya existe: su ficha sigue a los datos (texto, tipo, minutos y nivel); los ejercicios no se tocan
                $this->conn->update('entrenamientos', [
                    'descripcion' => $desc, 'tipo' => $tipo, 'duracion_minutos' => $minutos, 'nivel_dificultad' => $nivel,
                ], ['id' => $ya]);
                $this->contar('Rutinas', false);
                continue;
            }
            $this->conn->insert('entrenamientos', [
                'creador_id' => null, 'creador_usuario_id' => $oficial, 'asignado_ausuario_id' => null,
                'nombre' => $nombre, 'descripcion' => $desc, 'tipo' => $tipo, 'duracion_minutos' => $minutos,
                'nivel_dificultad' => $nivel, 'es_publico' => 1, 'valoracion_promedio' => 0, 'total_valoraciones' => 0,
                'fecha_creacion' => date('Y-m-d H:i:s'),
            ]);
            $entrenamientoId = (int) $this->conn->lastInsertId();

            foreach ($dias as $numero => [$concepto, $ejs]) {
                $this->conn->insert('dias_entrenamiento', [
                    'entrenamiento_id' => $entrenamientoId, 'dia_semana' => $numero, 'concepto' => $concepto,
                    'es_descanso' => $ejs ? 0 : 1, 'orden' => $numero,
                ]);
                $diaId = (int) $this->conn->lastInsertId();
                $orden = 1;
                foreach ($ejs as [$ej, $series, $reps, $descanso, $notas]) {
                    $this->conn->insert('dias_ejercicios', [
                        'dia_entrenamiento_id' => $diaId, 'ejercicio_id' => $ejercicios[self::norm($ej)],
                        'series' => $series, 'repeticiones' => $reps, 'descanso_segundos' => $descanso,
                        'notas' => $notas, 'orden' => $orden++,
                    ]);
                }
            }
            $this->contar('Rutinas', true);
        }
    }

    private function cargarDietas(array $catalogo, array $platos, int $oficial): void
    {
        foreach ($catalogo as $nombre => [$desc, $comidas]) {
            $ya = $this->conn->fetchOne(
                'SELECT id FROM dietas WHERE nombre = ? AND asignado_a_usuario_id = ? AND creador_id IS NULL',
                [$nombre, $oficial]
            );
            if ($ya) {
                $this->contar('Dietas', false);
                continue;
            }
            $this->conn->insert('dietas', [
                'creador_id' => null, 'asignado_a_usuario_id' => $oficial, 'nombre' => $nombre, 'descripcion' => $desc,
                'es_publica' => 1, 'valoracion_promedio' => 0, 'total_valoraciones' => 0, 'fecha_creacion' => date('Y-m-d H:i:s'),
            ]);
            $dietaId = (int) $this->conn->lastInsertId();

            // Cada comida rota por su lista de platos a lo largo de la semana
            $total = ['kcal' => 0, 'p' => 0, 'c' => 0, 'g' => 0];
            foreach (self::DIAS as $n => $dia) {
                $orden = 1;
                foreach (self::ORDEN_COMIDAS as $comida) {
                    if (empty($comidas[$comida])) {
                        continue;
                    }
                    $lista = $comidas[$comida];
                    $plato = $platos[self::norm($lista[($n - 1) % \count($lista)])];
                    $this->conn->insert('dieta_platos', [
                        'dieta_id' => $dietaId, 'plato_id' => $plato['id'], 'dia_semana' => $dia,
                        'tipo_comida' => $comida, 'orden' => $orden++,
                    ]);
                    foreach ($total as $k => $v) {
                        $total[$k] += $plato[$k];
                    }
                }
            }
            // Totales de la dieta = media diaria de la semana
            $this->conn->update('dietas', [
                'calorias_totales' => (int) round($total['kcal'] / 7),
                'proteinas_totales' => round($total['p'] / 7, 2),
                'carbohidratos_totales' => round($total['c'] / 7, 2),
                'grasas_totales' => round($total['g'] / 7, 2),
            ], ['id' => $dietaId]);
            $this->contar('Dietas', true);
        }
    }

    /**
     * Dietas oficiales para cada objetivo, nivel de calorías y estilo de alimentación. Solo se publican
     * las que con los platos del catálogo se quedan a menos de un 8 % de sus calorías.
     */
    private function generarDietas(array $spec, int $oficial, SymfonyStyle $io): void
    {
        $descartadas = [];
        foreach ($spec['objetivos'] as $objetivo => [$nombreObjetivo, $niveles, $pctProteina, $textoObjetivo]) {
            foreach ($niveles as $kcal) {
                foreach ($spec['estilos'] as [$nombreEstilo, $alimentacion, $intolerancias, $textoEstilo]) {
                    $nombre = sprintf('%s %s kcal · %s', $nombreObjetivo, number_format($kcal, 0, ',', '.'), $nombreEstilo);
                    $ya = $this->conn->fetchOne(
                        'SELECT id FROM dietas WHERE nombre = ? AND asignado_a_usuario_id = ? AND creador_id IS NULL',
                        [$nombre, $oficial]
                    );
                    if ($ya) {
                        $this->contar('Dietas generadas', false);
                        continue;
                    }

                    $proteina = (int) round($kcal * $pctProteina / 4);
                    try {
                        $plan = $this->generador->planificarDieta($kcal, $proteina, [
                            'alimentacion' => $alimentacion, 'intolerancias' => $intolerancias,
                            'comidas' => $kcal < 1900 ? 4 : 5, 'objetivo' => $objetivo,
                        ]);
                    } catch (\RuntimeException) {
                        $descartadas[] = "$nombre (sin platos suficientes)";
                        continue;
                    }

                    $semana = 0.0;
                    foreach ($plan['dias'] as $elegidos) {
                        foreach ($elegidos as [$plato]) {
                            $semana += (float) $plato->getCaloriasTotales();
                        }
                    }
                    $media = $semana / 7;
                    if (abs($media - $kcal) / $kcal > 0.08) {
                        $descartadas[] = sprintf('%s (los platos suman %d kcal de media)', $nombre, round($media));
                        continue;
                    }

                    $this->conn->insert('dietas', [
                        'creador_id' => null, 'asignado_a_usuario_id' => $oficial, 'nombre' => $nombre,
                        'descripcion' => trim("$textoObjetivo $textoEstilo " . self::PIE_DIETA),
                        'es_publica' => 1, 'valoracion_promedio' => 0, 'total_valoraciones' => 0,
                        'calorias_totales' => (int) round($media), 'fecha_creacion' => date('Y-m-d H:i:s'),
                    ]);
                    $dietaId = (int) $this->conn->lastInsertId();
                    $orden = 1;
                    foreach ($plan['dias'] as $dia => $elegidos) {
                        foreach ($elegidos as [$plato, $comida, $nota]) {
                            $this->conn->insert('dieta_platos', [
                                'dieta_id' => $dietaId, 'plato_id' => $plato->getId(), 'dia_semana' => $dia,
                                'tipo_comida' => $comida, 'orden' => $orden++,
                                'notas' => $nota ? 'Extra para llegar a las calorías del plan' : null,
                            ]);
                        }
                    }
                    $this->contar('Dietas generadas', true);
                }
            }
        }
        if ($descartadas) {
            $io->note("No se publican (no encajan bien con los platos actuales):\n- " . implode("\n- ", $descartadas));
        }
    }

    private const PIE_DIETA = 'Cada plato lleva sus ingredientes pesados en crudo y sus macros calculados. '
        . 'Es una guía orientativa: ajusta las raciones a tu hambre y a tu actividad.';

    /**
     * Rutinas oficiales para cada lugar, objetivo, número de días y nivel (y unas variantes con más volumen
     * de pierna o de torso). El reparto y los ejercicios los elige el mismo planificador que el plan
     * personalizado. Una rutina ya existe si coincide el nombre y el nivel.
     */
    private function generarRutinas(array $spec, int $oficial): void
    {
        $combos = [];
        foreach ($spec['lugares'] ?? [] as $lugar => [, , $objetivos, $listaDias, $niveles]) {
            foreach ($objetivos as $objetivo) {
                foreach ($listaDias as $dias) {
                    foreach (array_keys($niveles) as $nivel) {
                        // Seis días seguidos no es una buena forma de empezar
                        if ($dias === 6 && $nivel === 'principiante') {
                            continue;
                        }
                        $combos[] = [$lugar, $objetivo, 'equilibrado', $dias, $nivel];
                    }
                }
            }
        }
        foreach ($spec['enfoques'] ?? [] as [$lugar, $objetivo, $enfoque, $listaDias, $nivel]) {
            foreach ($listaDias as $dias) {
                $combos[] = [$lugar, $objetivo, $enfoque, $dias, $nivel];
            }
        }

        $vistos = [];
        foreach ($combos as [$lugar, $objetivo, $enfoque, $dias, $nivel]) {
            [$sufijoLugar, $textoLugar, , , $niveles] = $spec['lugares'][$lugar];
            [$nombreObjetivo, $textoObjetivo] = $spec['objetivos'][$objetivo];
            $minutos = $niveles[$nivel];

            $plan = $this->generador->planificarRutina([
                'dias' => $dias, 'nivel' => $nivel, 'objetivo' => $objetivo, 'lugar' => $lugar,
                'minutos' => $minutos, 'enfoque' => $enfoque,
            ]);
            // "Fullbody 3 días", "Torso / Pierna / Fullbody" → siempre con los días al final
            $reparto = preg_replace('/\s+\d+\s+días$/u', '', $plan['nombre']) . " $dias días";
            $nombre = trim("$nombreObjetivo $sufijoLugar") . " · $reparto";

            $clave = "$nombre|$nivel";
            if (isset($vistos[$clave])) {
                continue; // El enfoque eligió el mismo reparto que la versión equilibrada
            }
            $vistos[$clave] = true;

            $ya = $this->conn->fetchOne(
                'SELECT id FROM entrenamientos WHERE nombre = ? AND nivel_dificultad = ? AND creador_usuario_id = ?',
                [$nombre, $nivel, $oficial]
            );
            if ($ya) {
                $this->contar('Rutinas generadas', false);
                continue;
            }

            $diasEntreno = array_keys(array_filter($plan['dias'], fn ($d) => !$d['descanso']));
            $nombresDias = array_map(fn ($n) => self::NOMBRE_DIA[$n], $diasEntreno);
            $ultimo = array_pop($nombresDias);
            $listaDias = $nombresDias ? implode(', ', $nombresDias) . " y $ultimo" : $ultimo;
            $descripcion = sprintf(
                '%s Nivel %s: %d días por semana (%s), sesiones de unos %d minutos. %s',
                $textoLugar, $nivel, $dias, $listaDias, $plan['duracion'], $textoObjetivo
            );

            $this->conn->insert('entrenamientos', [
                'creador_id' => null, 'creador_usuario_id' => $oficial, 'asignado_ausuario_id' => null,
                'nombre' => $nombre, 'descripcion' => $descripcion, 'tipo' => $lugar === 'gym' ? 'gym' : 'casa',
                'duracion_minutos' => $plan['duracion'], 'nivel_dificultad' => $nivel, 'es_publico' => 1,
                'valoracion_promedio' => 0, 'total_valoraciones' => 0, 'fecha_creacion' => date('Y-m-d H:i:s'),
            ]);
            $rutinaId = (int) $this->conn->lastInsertId();

            foreach ($plan['dias'] as $dia => ['concepto' => $concepto, 'descanso' => $descansa, 'ejercicios' => $ejercicios]) {
                $this->conn->insert('dias_entrenamiento', [
                    'entrenamiento_id' => $rutinaId, 'dia_semana' => $dia, 'concepto' => $concepto,
                    'es_descanso' => $descansa ? 1 : 0, 'orden' => $dia,
                ]);
                $diaId = (int) $this->conn->lastInsertId();
                $orden = 1;
                foreach ($ejercicios as [$ejercicio, $series, $reps, $descanso, $nota]) {
                    $this->conn->insert('dias_ejercicios', [
                        'dia_entrenamiento_id' => $diaId, 'ejercicio_id' => $ejercicio->getId(),
                        'series' => $series, 'repeticiones' => $reps, 'descanso_segundos' => $descanso,
                        'notas' => $nota, 'orden' => $orden++,
                    ]);
                }
            }
            $this->contar('Rutinas generadas', true);
        }
    }

    private const NOMBRE_DIA = [1 => 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

    private function contar(string $tipo, bool $creado): void
    {
        $this->resumen[$tipo][$creado ? 'creados' : 'existentes'] = ($this->resumen[$tipo][$creado ? 'creados' : 'existentes'] ?? 0) + 1;
    }

    /** Minúsculas, sin tildes y sin espacios repetidos: "Jalón al Pecho" = "jalon al pecho" */
    public static function norm(string $texto): string
    {
        return Nutricion::norm($texto);
    }
}
