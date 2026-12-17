<?php

namespace App\Command;

use App\Service\GeneradorPlan;
use App\Service\Nutricion;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Types\StringType;
use Doctrine\DBAL\Types\TextType;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Repara los datos del catálogo para que todo cuadre (correcciones en datos/correcciones.php):
 *  1. textos con la codificación rota ("Definici├│n") y palabras sin tilde ("Maquina", "Extension"),
 *  2. alimentos duplicados (se fusionan), con valores fuera de criterio o con categorías antiguas,
 *  3. platos de ejemplo con ingredientes que no corresponden con su nombre (o sin ingredientes),
 *  4. dietas vacías: si son un duplicado de otra se fusionan; si no, se completan con una semana de platos;
 *     y en las de entrenador, los días vacíos o muy por debajo de sus calorías se completan,
 *  5. totales: cada plato desde sus ingredientes y cada dieta como la media diaria de sus platos.
 * Es idempotente: solo cambia lo que está mal y se puede ejecutar las veces que haga falta.
 */
#[AsCommand(name: 'app:reparar-datos', description: 'Repara textos, alimentos, platos y dietas y recalcula todos los totales')]
class RepararDatosCommand extends Command
{
    /** Columnas de texto que nunca deben tocarse (hashes, tokens, rutas) */
    private const COLUMNAS_IGNORADAS = [
        'password_hash', 'password', 'reset_token', 'token_verificacion',
        'foto_url', 'imagen_url', 'video_url', 'imagen_destacada', 'stripe_customer_id', 'stripe_subscription_id',
    ];

    private const NOTA_EXTRA = 'Extra para llegar a las calorías del plan';

    /** Palabras que conservan la mayúscula en los nombres de alimentos */
    private const NOMBRES_PROPIOS = ['Burgos', 'Idiazábal', 'Manchego', 'Módena', 'Parma', 'Serrano'];

    /** Caracteres que delatan una doble codificación (UTF-8 leído como CP850 o como Latin-1) */
    private const MARCAS = ['├', '┬', 'Ã', 'Â'];

    /** Textos del catálogo donde se ponen las tildes que faltan (no se tocan textos personales de usuarios) */
    private const COLUMNAS_TILDES = [
        'ejercicios' => ['nombre', 'descripcion'],
        'platos' => ['nombre', 'descripcion', 'instrucciones'],
        'alimentos' => ['nombre', 'descripcion'],
        'dietas' => ['nombre', 'descripcion'],
        'dieta_platos' => ['notas'],
        'entrenamientos' => ['nombre', 'descripcion'],
        'dias_entrenamiento' => ['concepto'],
        'dias_ejercicios' => ['notas'],
    ];

    private SymfonyStyle $io;

    public function __construct(
        private Connection $conn,
        private Nutricion $nutricion,
        private GeneradorPlan $generador,
        #[Autowire('%kernel.project_dir%')] private string $raiz,
    ) {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $this->io = new SymfonyStyle($input, $output);
        $correcciones = require $this->raiz . '/datos/correcciones.php';

        $resumen = [];
        $this->conn->transactional(function () use ($correcciones, &$resumen) {
            $resumen['Textos mal codificados'] = $this->repararTextos();
            $resumen['Textos con tildes'] = $this->ponerTildesCatalogo($correcciones['palabras']);
            $resumen['Nombres con espacios o mayúsculas de más'] = $this->limpiarNombres();
            $resumen['Alimentos duplicados fusionados'] = $this->fusionarAlimentos();
            $resumen['Alimentos corregidos'] = $this->corregirAlimentos($correcciones['alimentos']);
            $resumen['Platos con su receta repuesta'] = $this->reponerRecetas($correcciones['recetas']);
            $resumen['Platos recalculados'] = $this->nutricion->recalcularPlatos();
            $resumen['Dietas vacías duplicadas fusionadas'] = $this->fusionarDietasVacias();
            $resumen['Dietas vacías completadas'] = $this->completarDietasVacias();
            $resumen['Dietas de entrenador con días incompletos'] = $this->completarDiasIncompletos();
            $resumen['Dietas recalculadas'] = $this->nutricion->recalcularDietas();
        });

        $this->io->table(['Reparación', 'Cambios'], array_map(fn ($k, $v) => [$k, $v], array_keys($resumen), $resumen));
        $this->io->success('Datos reparados.');

        return Command::SUCCESS;
    }

    // ----------------------------------------------------------------- textos

    private function repararTextos(): int
    {
        $esquema = $this->conn->createSchemaManager();
        $arreglados = 0;

        foreach ($esquema->listTableNames() as $tabla) {
            if ($tabla === 'doctrine_migration_versions') {
                continue;
            }
            $columnas = array_change_key_case($esquema->listTableColumns($tabla));
            if (!isset($columnas['id'])) {
                continue;
            }
            $deTexto = [];
            foreach ($columnas as $nombre => $columna) {
                $tipo = $columna->getType();
                if (($tipo instanceof StringType || $tipo instanceof TextType) && !\in_array($nombre, self::COLUMNAS_IGNORADAS, true)) {
                    $deTexto[] = $nombre;
                }
            }
            if ($deTexto === []) {
                continue;
            }

            $condiciones = [];
            $parametros = [];
            foreach ($deTexto as $c) {
                foreach (self::MARCAS as $marca) {
                    $condiciones[] = "`$c` LIKE ?";
                    $parametros[] = '%' . $marca . '%';
                }
            }
            $filas = $this->conn->fetchAllAssociative(
                sprintf('SELECT `id`, `%s` FROM `%s` WHERE %s', implode('`, `', $deTexto), $tabla, implode(' OR ', $condiciones)),
                $parametros
            );

            foreach ($filas as $fila) {
                $cambios = [];
                foreach ($deTexto as $c) {
                    if ($fila[$c] === null) {
                        continue;
                    }
                    $nuevo = self::corregir((string) $fila[$c]);
                    if ($nuevo !== $fila[$c]) {
                        $cambios[$c] = $nuevo;
                    }
                }
                if ($cambios !== []) {
                    $this->conn->update($tabla, $cambios, ['id' => $fila['id']]);
                    $arreglados++;
                    $this->detalle(sprintf('%s #%s: %s', $tabla, $fila['id'], implode(' | ', $cambios)));
                }
            }
        }

        return $arreglados;
    }

    /**
     * Deshace una doble codificación: el texto UTF-8 se leyó como CP850 (consola de Windows)
     * o como Latin-1 y se volvió a guardar en UTF-8. Solo se acepta si la vuelta atrás es exacta
     * y el resultado es UTF-8 válido; si no, se deja como está.
     */
    public static function corregir(string $texto): string
    {
        foreach (['CP850', 'Windows-1252', 'ISO-8859-1'] as $codificacion) {
            $bytes = mb_convert_encoding($texto, $codificacion, 'UTF-8');
            if ($bytes === $texto || mb_convert_encoding($bytes, 'UTF-8', $codificacion) !== $texto) {
                continue;
            }
            if (!mb_check_encoding($bytes, 'UTF-8') || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $bytes)) {
                continue;
            }
            // Puede quedar una segunda capa (texto codificado dos veces): se repite
            return self::corregir($bytes);
        }

        return $texto;
    }

    private function ponerTildesCatalogo(array $palabras): int
    {
        $cambiados = 0;
        foreach (self::COLUMNAS_TILDES as $tabla => $columnas) {
            foreach ($this->conn->fetchAllAssociative(sprintf('SELECT id, `%s` FROM `%s`', implode('`, `', $columnas), $tabla)) as $fila) {
                $cambios = [];
                foreach ($columnas as $c) {
                    if ($fila[$c] === null || $fila[$c] === '') {
                        continue;
                    }
                    $nuevo = self::ponerTildes((string) $fila[$c], $palabras);
                    if ($nuevo !== $fila[$c]) {
                        $cambios[$c] = $nuevo;
                    }
                }
                if ($cambios) {
                    $this->conn->update($tabla, $cambios, ['id' => $fila['id']]);
                    ++$cambiados;
                    $this->detalle(sprintf('%s #%s: %s', $tabla, $fila['id'], implode(' | ', $cambios)));
                }
            }
        }

        return $cambiados;
    }

    /**
     * Pone las tildes que faltan: palabras de la lista y singulares en -cion/-sion/-xion ("Extension" → "Extensión").
     * Respeta mayúsculas y no toca palabras que ya llevan tilde.
     */
    public static function ponerTildes(string $texto, array $palabras): string
    {
        $formato = static function (string $original, string $nuevo): string {
            if (mb_strlen($original) > 1 && mb_strtoupper($original) === $original) {
                return mb_strtoupper($nuevo);
            }
            if (mb_strtoupper(mb_substr($original, 0, 1)) === mb_substr($original, 0, 1)) {
                return mb_strtoupper(mb_substr($nuevo, 0, 1)) . mb_substr($nuevo, 1);
            }

            return $nuevo;
        };

        $lista = implode('|', array_map(fn ($p) => preg_quote($p, '/'), array_keys($palabras)));
        $texto = preg_replace_callback(
            '/(?<![\p{L}\p{N}])(' . $lista . ')(?![\p{L}\p{N}])/iu',
            fn ($m) => $formato($m[1], $palabras[mb_strtolower($m[1])]),
            $texto
        );
        // Singulares agudos terminados en -ión
        $texto = preg_replace_callback(
            '/(?<![\p{L}\p{N}])(\p{L}{2,}[csx])(i)(o)(n)(?![\p{L}\p{N}])/u',
            fn ($m) => $m[1] . $m[2] . ($m[3] === 'O' ? 'Ó' : 'ó') . $m[4],
            $texto
        );
        // "perdida de peso" (sustantivo) → "pérdida de peso"
        return preg_replace_callback(
            '/(?<![\p{L}\p{N}])([pP])erdida(?= de (peso|grasa))/u',
            fn ($m) => $m[1] . 'érdida',
            $texto
        );
    }

    /** Nombres con espacios al principio, al final o repetidos */
    private function limpiarNombres(): int
    {
        $n = 0;
        foreach (['platos', 'dietas', 'alimentos', 'ejercicios', 'entrenamientos'] as $tabla) {
            foreach ($this->conn->fetchAllAssociative(sprintf('SELECT id, nombre FROM `%s`', $tabla)) as $f) {
                $limpio = preg_replace('/\s+/u', ' ', trim((string) $f['nombre']));
                if ($tabla === 'alimentos') {
                    $limpio = self::formatoFrase($limpio);
                }
                if ($limpio !== $f['nombre'] && $limpio !== '') {
                    $this->conn->update($tabla, ['nombre' => $limpio], ['id' => $f['id']]);
                    ++$n;
                }
            }
        }

        return $n;
    }

    /**
     * «Arroz Basmati» → «Arroz basmati»: mayúscula solo al principio. Se respetan los nombres propios
     * («Queso fresco de Burgos») y las siglas o cifras («0 %»).
     */
    public static function formatoFrase(string $nombre): string
    {
        $partes = preg_split('/(\s+)/u', $nombre, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [$nombre];
        foreach ($partes as $i => $parte) {
            if ($i === 0 || \in_array($parte, self::NOMBRES_PROPIOS, true) || mb_strtoupper($parte) === $parte) {
                continue;
            }
            $partes[$i] = mb_strtolower($parte);
        }
        $frase = implode('', $partes);

        return mb_strtoupper(mb_substr($frase, 0, 1)) . mb_substr($frase, 1);
    }

    // -------------------------------------------------------------- alimentos

    /** Alimentos con el mismo nombre: se queda el más usado y los platos pasan a usarlo */
    private function fusionarAlimentos(): int
    {
        $grupos = [];
        foreach ($this->conn->fetchAllAssociative(
            'SELECT a.id, a.nombre, (SELECT COUNT(*) FROM plato_alimentos pa WHERE pa.alimento_id = a.id) AS usos FROM alimentos a ORDER BY a.id'
        ) as $f) {
            $grupos[Nutricion::norm($f['nombre'])][] = $f;
        }

        $fusionados = 0;
        foreach ($grupos as $filas) {
            if (\count($filas) < 2) {
                continue;
            }
            usort($filas, fn ($a, $b) => [(int) $b['usos'], (int) $a['id']] <=> [(int) $a['usos'], (int) $b['id']]);
            $queda = (int) $filas[0]['id'];
            foreach (\array_slice($filas, 1) as $f) {
                $this->conn->update('plato_alimentos', ['alimento_id' => $queda], ['alimento_id' => (int) $f['id']]);
                $this->conn->delete('alimentos', ['id' => (int) $f['id']]);
                ++$fusionados;
                $this->detalle(sprintf('Alimento #%d «%s» fusionado con #%d', $f['id'], $f['nombre'], $queda));
            }
        }

        return $fusionados;
    }

    /** Valores y nombres de datos/correcciones.php, y categorías unificadas para todos */
    private function corregirAlimentos(array $correcciones): int
    {
        $porNombre = [];
        foreach ($correcciones as $actual => $nuevo) {
            $porNombre[Nutricion::norm($actual)] = $nuevo;
            $porNombre[Nutricion::norm($nuevo[0])] = $nuevo;
        }

        $cambiados = 0;
        foreach ($this->conn->fetchAllAssociative('SELECT id, nombre, tipo_alimento, calorias, proteinas, carbohidratos, grasas FROM alimentos') as $f) {
            $cambios = [];
            if ($c = $porNombre[Nutricion::norm($f['nombre'])] ?? null) {
                [$nombre, $kcal, $p, $hc, $g] = $c;
                if ($f['nombre'] !== $nombre && !$this->conn->fetchOne('SELECT id FROM alimentos WHERE nombre = ? AND id <> ?', [$nombre, $f['id']])) {
                    $cambios['nombre'] = $nombre;
                }
                foreach (['calorias' => $kcal, 'proteinas' => $p, 'carbohidratos' => $hc, 'grasas' => $g] as $col => $valor) {
                    if (abs((float) $f[$col] - $valor) > 0.001) {
                        $cambios[$col] = $valor;
                    }
                }
            }
            $categoria = Nutricion::categoria((string) $f['tipo_alimento'], $cambios['nombre'] ?? $f['nombre']);
            if ($categoria !== 'otro' && $categoria !== $f['tipo_alimento']) {
                $cambios['tipo_alimento'] = $categoria;
            }
            if ($cambios) {
                $this->conn->update('alimentos', $cambios, ['id' => $f['id']]);
                ++$cambiados;
                $this->detalle(sprintf('Alimento #%d %s: %s', $f['id'], $f['nombre'], json_encode($cambios, JSON_UNESCAPED_UNICODE)));
            }
        }

        return $cambiados;
    }

    // ----------------------------------------------------------------- platos

    /** Platos cuyos ingredientes no corresponden con su nombre: se ponen los de la receta */
    private function reponerRecetas(array $recetas): int
    {
        $alimentos = [];
        foreach ($this->conn->fetchAllAssociative('SELECT id, nombre FROM alimentos ORDER BY id') as $f) {
            $alimentos[Nutricion::norm($f['nombre'])] ??= (int) $f['id'];
        }
        $platos = [];
        foreach ($this->conn->fetchAllAssociative('SELECT id, nombre FROM platos') as $f) {
            $platos[Nutricion::norm($f['nombre'])][] = (int) $f['id'];
        }

        $repuestos = 0;
        foreach ($recetas as $plato => $ingredientes) {
            $receta = [];
            foreach ($ingredientes as $nombre => $gramos) {
                $id = $alimentos[Nutricion::norm($nombre)] ?? null;
                if (!$id) {
                    $this->io->warning(sprintf('Receta de «%s»: no existe el alimento «%s». Se deja como está.', $plato, $nombre));
                    continue 2;
                }
                $receta[$id] = $gramos;
            }
            foreach ($platos[Nutricion::norm($plato)] ?? [] as $platoId) {
                $actuales = array_unique(array_map('intval', $this->conn->fetchFirstColumn(
                    'SELECT alimento_id FROM plato_alimentos WHERE plato_id = ?', [$platoId]
                )));
                $coinciden = \count(array_intersect($actuales, array_keys($receta)));
                // Bien si ya tiene más de la mitad de los ingredientes de la receta
                if ($actuales && $coinciden > \count($receta) / 2) {
                    continue;
                }
                $this->conn->delete('plato_alimentos', ['plato_id' => $platoId]);
                $orden = 1;
                foreach ($receta as $alimentoId => $gramos) {
                    $this->conn->insert('plato_alimentos', [
                        'plato_id' => $platoId, 'alimento_id' => $alimentoId, 'cantidad_gramos' => $gramos, 'orden' => $orden++,
                    ]);
                }
                ++$repuestos;
                $this->detalle(sprintf('Plato #%d «%s»: receta repuesta', $platoId, $plato));
            }
        }

        return $repuestos;
    }

    // ----------------------------------------------------------------- dietas

    /** Dietas sin platos que son copia exacta (nombre, creador y usuario) de otra con platos */
    private function fusionarDietasVacias(): int
    {
        $n = 0;
        foreach ($this->dietasVacias() as $d) {
            $gemela = $this->conn->fetchOne(
                'SELECT d.id FROM dietas d
                 WHERE d.id <> ? AND d.nombre = ? AND d.creador_id <=> ? AND d.asignado_a_usuario_id <=> ?
                   AND EXISTS (SELECT 1 FROM dieta_platos dp WHERE dp.dieta_id = d.id)
                 ORDER BY d.id LIMIT 1',
                [$d['id'], $d['nombre'], $d['creador_id'], $d['asignado_a_usuario_id']]
            );
            if (!$gemela) {
                continue;
            }
            $gemela = (int) $gemela;

            // Calendario: pasa a la gemela salvo que ese usuario ya la tenga ese día
            foreach ($this->conn->fetchAllAssociative('SELECT id, usuario_id, dia_semana FROM calendario_usuario WHERE dieta_id = ?', [$d['id']]) as $c) {
                $repetida = $this->conn->fetchOne(
                    'SELECT id FROM calendario_usuario WHERE dieta_id = ? AND usuario_id = ? AND dia_semana = ?',
                    [$gemela, $c['usuario_id'], $c['dia_semana']]
                );
                $repetida
                    ? $this->conn->update('calendario_usuario', ['dieta_id' => null], ['id' => $c['id']])
                    : $this->conn->update('calendario_usuario', ['dieta_id' => $gemela], ['id' => $c['id']]);
            }
            foreach ($this->conn->fetchAllAssociative("SELECT id, propietario_tipo, propietario_id FROM guardados WHERE item_tipo = 'dieta' AND item_id = ?", [$d['id']]) as $g) {
                $repetido = $this->conn->fetchOne(
                    "SELECT id FROM guardados WHERE item_tipo = 'dieta' AND item_id = ? AND propietario_tipo = ? AND propietario_id = ?",
                    [$gemela, $g['propietario_tipo'], $g['propietario_id']]
                );
                $repetido
                    ? $this->conn->delete('guardados', ['id' => $g['id']])
                    : $this->conn->update('guardados', ['item_id' => $gemela], ['id' => $g['id']]);
            }
            $this->conn->update('dietas', ['clonado_de_id' => $gemela], ['clonado_de_id' => $d['id']]);
            $this->conn->delete('dietas', ['id' => $d['id']]);
            ++$n;
            $this->detalle(sprintf('Dieta vacía #%d «%s» fusionada con #%d', $d['id'], $d['nombre'], $gemela));
        }

        return $n;
    }

    /**
     * Dietas sin ningún plato: se completan con una semana de platos del catálogo
     * que se ajuste a sus calorías (o 2.000 kcal si no las tiene) y a su objetivo.
     */
    private function completarDietasVacias(): int
    {
        $n = 0;
        foreach ($this->dietasVacias() as $d) {
            $kcal = max(1200, min(4000, (int) $d['calorias_totales'] ?: 2000));
            $plan = $this->planificarPara($d, $kcal);
            if (!$plan) {
                continue;
            }

            $orden = 1;
            foreach ($plan['dias'] as $dia => $elegidos) {
                foreach ($elegidos as [$plato, $comida, $nota]) {
                    $this->anadirPlato((int) $d['id'], $plato->getId(), $dia, $comida, $orden++, $nota ? self::NOTA_EXTRA : null);
                }
            }
            ++$n;
            $this->detalle(sprintf('Dieta vacía #%d «%s» completada con %d platos (%d kcal)', $d['id'], $d['nombre'], $orden - 1, $kcal));
        }

        return $n;
    }

    /**
     * Dietas de entrenador con días vacíos o muy por debajo de sus calorías (menos del 70 %): en esos días
     * se añaden platos del catálogo para las comidas que faltan y, si aún se quedan cortos, algún extra.
     * Los platos que puso el entrenador no se tocan. Las dietas que crea cada usuario tampoco.
     */
    private function completarDiasIncompletos(): int
    {
        $dietas = $this->conn->fetchAllAssociative(
            'SELECT d.id, d.nombre, d.descripcion, d.calorias_totales FROM dietas d
             WHERE d.creador_id IS NOT NULL AND d.calorias_totales >= 1200
               AND EXISTS (SELECT 1 FROM dieta_platos dp WHERE dp.dieta_id = d.id)
             ORDER BY d.id'
        );

        $n = 0;
        foreach ($dietas as $d) {
            $kcal = min(4000, (int) $d['calorias_totales']);
            $cortos = array_filter(
                $this->nutricion->semana((int) $d['id'])['dias'],
                fn (array $dia) => $dia['totales']['calorias'] < $kcal * 0.7
            );
            if (!$cortos || !($plan = $this->planificarPara($d, $kcal))) {
                continue;
            }

            $orden = 1 + (int) $this->conn->fetchOne('SELECT COALESCE(MAX(orden), 0) FROM dieta_platos WHERE dieta_id = ?', [$d['id']]);
            $anadidos = 0;
            foreach ($cortos as $dia) {
                $total = (float) $dia['totales']['calorias'];
                $tiene = array_fill_keys(array_column($dia['comidas'], 'tipo'), true);
                $repetidas = [];
                // Primero las comidas que ese día no tiene, en el orden del día
                foreach ($plan['dias'][$dia['dia']] ?? [] as [$plato, $comida, $nota]) {
                    if (isset($tiene[$comida])) {
                        $repetidas[] = [$plato, $comida];
                        continue;
                    }
                    if ($total >= $kcal * 0.95) {
                        break;
                    }
                    $this->anadirPlato((int) $d['id'], $plato->getId(), $dia['dia'], $comida, $orden++, $nota ? self::NOTA_EXTRA : null);
                    $total += (float) $plato->getCaloriasTotales();
                    ++$anadidos;
                }
                // Si aún se queda corto, algún plato más como extra (sin pasarse de un 10 %)
                foreach ($repetidas as [$plato, $comida]) {
                    $kcalPlato = (float) $plato->getCaloriasTotales();
                    if ($total >= $kcal * 0.85) {
                        break;
                    }
                    if ($total + $kcalPlato > $kcal * 1.1) {
                        continue;
                    }
                    $this->anadirPlato((int) $d['id'], $plato->getId(), $dia['dia'], $comida, $orden++, self::NOTA_EXTRA);
                    $total += $kcalPlato;
                    ++$anadidos;
                }
            }
            if ($anadidos) {
                ++$n;
                $this->detalle(sprintf('Dieta #%d «%s»: %d días completados con %d platos (%d kcal)', $d['id'], $d['nombre'], \count($cortos), $anadidos, $kcal));
            }
        }

        return $n;
    }

    /** Semana del catálogo que se ajusta a las calorías, al objetivo y al estilo que se deducen de la dieta */
    private function planificarPara(array $d, int $kcal): ?array
    {
        ['objetivo' => $objetivo, 'estilo' => $estilo] = Nutricion::clasificar((string) $d['nombre'], $d['descripcion']);
        $altaProteina = str_contains(Nutricion::norm((string) $d['nombre']), 'proteina');
        $pctProteina = $altaProteina || \in_array($objetivo, ['perder_peso', 'definicion'], true) ? 0.30 : 0.22;

        try {
            return $this->generador->planificarDieta($kcal, (int) round($kcal * $pctProteina / 4), [
                'alimentacion' => \in_array($estilo, ['vegana', 'vegetariana', 'pescetariana'], true) ? $estilo : 'omnivora',
                'intolerancias' => match ($estilo) {
                    'sin_lactosa' => ['lactosa'],
                    'sin_gluten' => ['gluten'],
                    default => [],
                },
                'comidas' => 5,
                'objetivo' => match ($objetivo) {
                    'perder_peso' => 'perdida_peso',
                    'definicion' => 'cuidar_alimentacion',
                    'ganar_masa' => 'ganancia_muscular',
                    'rendimiento' => 'rendimiento',
                    default => 'mantenimiento',
                },
            ]);
        } catch (\RuntimeException $e) {
            $this->io->warning(sprintf('Dieta #%d: %s', $d['id'], $e->getMessage()));

            return null;
        }
    }

    private function anadirPlato(int $dietaId, int $platoId, string $dia, string $comida, int $orden, ?string $notas): void
    {
        $this->conn->insert('dieta_platos', [
            'dieta_id' => $dietaId, 'plato_id' => $platoId, 'dia_semana' => $dia,
            'tipo_comida' => $comida, 'orden' => $orden, 'notas' => $notas,
        ]);
    }

    private function dietasVacias(): array
    {
        return $this->conn->fetchAllAssociative(
            'SELECT d.id, d.nombre, d.descripcion, d.creador_id, d.asignado_a_usuario_id, d.calorias_totales
             FROM dietas d WHERE NOT EXISTS (SELECT 1 FROM dieta_platos dp WHERE dp.dieta_id = d.id) ORDER BY d.id'
        );
    }

    private function detalle(string $texto): void
    {
        if ($this->io->isVerbose()) {
            $this->io->text(mb_strimwidth($texto, 0, 160, '…'));
        }
    }
}
