<?php

namespace App\Service;

use App\Entity\DiaEjercicio;
use App\Entity\DiaEntrenamiento;
use App\Entity\Dieta;
use App\Entity\DietaPlato;
use App\Entity\Ejercicio;
use App\Entity\Entrenamiento;
use App\Entity\Plato;
use App\Entity\Usuario;
use Doctrine\DBAL\Connection;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Genera una dieta semanal y una rutina a partir de los datos y preferencias del usuario.
 *
 * No usa un modelo de IA: combina reglas de nutrición y entrenamiento sobre los platos
 * públicos y el catálogo de ejercicios. Para cada persona evalúa varios repartos de
 * entrenamiento y varias dietas candidatas y entrega las que mejor encajan, explicando por qué.
 * Es gratis, instantáneo y el resultado se edita con las mismas herramientas que un plan a mano.
 */
class GeneradorPlan
{
    // Factores de la calculadora (frontend/src/utils/calculoNutricional.js), para quien no indica su día a día
    private const FACTOR_ACTIVIDAD = [
        'sedentario' => 1.2, 'ligero' => 1.375, 'moderado' => 1.55, 'intenso' => 1.725, 'muy_intenso' => 1.9,
    ];
    private const OBJETIVOS = [
        // ajuste: kcal sobre el mantenimiento, limitado a un % de él para que sea razonable en cualquier tamaño
        'perdida_peso' => ['ajuste' => -500, 'pctMax' => 0.20, 'proteinaPorKg' => 2.0, 'nombre' => 'Pérdida de grasa'],
        'cuidar_alimentacion' => ['ajuste' => -250, 'pctMax' => 0.10, 'proteinaPorKg' => 2.0, 'nombre' => 'Tonificar'],
        'mantenimiento' => ['ajuste' => 0, 'pctMax' => 0, 'proteinaPorKg' => 1.6, 'nombre' => 'Mantenimiento'],
        'ganancia_muscular' => ['ajuste' => 350, 'pctMax' => 0.12, 'proteinaPorKg' => 1.8, 'nombre' => 'Ganar músculo'],
        'rendimiento' => ['ajuste' => 0, 'pctMax' => 0, 'proteinaPorKg' => 1.8, 'nombre' => 'Rendimiento'],
    ];

    /** Situación laboral: nivel de actividad del día sin contar el entreno (PAL) */
    public const TRABAJOS = ['en_casa' => 1.25, 'sentado' => 1.3, 'de_pie' => 1.45, 'fisico' => 1.65];
    /** Pasos diarios fuera del entreno: se suman al factor del día */
    public const PASOS = ['pocos' => -0.05, 'normal' => 0.0, 'bastantes' => 0.08, 'muchos' => 0.15];
    /** MET de una sesión de fuerza según dónde se entrena (se descuenta 1 MET de reposo) */
    private const MET_ENTRENO = ['gym' => 5.0, 'mancuernas' => 4.5, 'casa' => 4.0];

    public const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'];
    private const NOMBRE_DIA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

    public const NIVELES = ['principiante', 'intermedio', 'avanzado'];
    public const LUGARES = ['gym', 'casa', 'mancuernas'];
    public const MINUTOS = [30, 45, 60, 75, 90];
    public const ENFOQUES = ['equilibrado', 'tren_superior', 'pierna_gluteo'];
    public const MOLESTIAS = ['rodilla', 'hombro', 'espalda_baja'];
    public const ALIMENTACION = ['omnivora', 'sin_cerdo', 'pescetariana', 'vegetariana', 'vegana'];
    public const INTOLERANCIAS = ['lactosa', 'gluten', 'frutos_secos', 'marisco', 'huevo'];
    public const COMIDAS_DIA = [3, 4, 5];

    private const NOMBRE_LUGAR = ['gym' => 'en el gimnasio', 'casa' => 'en casa sin material', 'mancuernas' => 'en casa con mancuernas'];

    /**
     * Papeles de la rutina. Para cada sitio, un ejercicio por nivel (principiante, intermedio, avanzado);
     * se buscan por nombre en el catálogo. null = ese papel no se puede hacer en ese sitio.
     * tipo: 'c' compuesto, 'a' aislamiento, 'core', 'cardio' · zona: sup, inf, core
     */
    private const PAPELES = [
        'sentadilla' => ['c', 'inf',
            ['Sentadilla Goblet', 'Sentadilla Libre con Barra', 'Sentadilla Libre con Barra'],
            ['Sentadilla con Peso Corporal', 'Sentadilla con Peso Corporal', 'Sentadilla Bulgara'],
            ['Sentadilla Goblet', 'Sentadilla Goblet', 'Sentadilla Bulgara']],
        'prensa' => ['c', 'inf',
            ['Prensa de pierna', 'Prensa de pierna', 'Sentadilla Hack'],
            ['Step-up a Cajon', 'Sentadilla Bulgara', 'Sentadilla Bulgara'],
            ['Step-up con Mancuernas', 'Step-up con Mancuernas', 'Sentadilla Bulgara']],
        'bisagra' => ['c', 'inf',
            ['Peso Muerto Rumano con Mancuernas', 'Peso muerto rumano', 'Peso muerto'],
            ['Puente de Glúteos', 'Hip Thrust a Una Pierna', 'Hip Thrust a Una Pierna'],
            ['Peso Muerto Rumano con Mancuernas', 'Peso Muerto Rumano con Mancuernas', 'Peso Muerto Rumano con Mancuernas']],
        'hip' => ['c', 'inf',
            ['Puente de Gluteos con Barra', 'Hip Thrust con Barra', 'Hip Thrust con Barra'],
            ['Puente de Glúteos', 'Puente de Glúteos', 'Hip Thrust a Una Pierna'],
            ['Puente de Glúteos', 'Hip Thrust a Una Pierna', 'Hip Thrust a Una Pierna']],
        'zancada' => ['c', 'inf',
            ['Zancadas hacia Atrás', 'Zancadas con Mancuernas', 'Sentadilla Bulgara'],
            ['Zancadas hacia Atrás', 'Zancadas hacia Atrás', 'Zancadas Saltando'],
            ['Zancadas hacia Atrás', 'Zancadas con Mancuernas', 'Zancada Caminando']],
        'femoral' => ['a', 'inf',
            ['Curl Femoral Tumbado', 'Curl Femoral Sentado', 'Curl Femoral Tumbado'],
            ['Hip Thrust a Una Pierna', 'Hip Thrust a Una Pierna', 'Hip Thrust a Una Pierna'],
            ['Peso Muerto Rumano con Mancuernas', 'Hip Thrust a Una Pierna', 'Hip Thrust a Una Pierna']],
        'cuadriceps' => ['a', 'inf',
            ['Extension de Cuadriceps', 'Extension de Cuadriceps', 'Extension de Cuadriceps'],
            ['Sentadilla con Peso Corporal', 'Squat Jumps', 'Squat Jumps'],
            ['Sentadilla Goblet', 'Sentadilla Bulgara', 'Sentadilla Bulgara']],
        'gluteo' => ['a', 'inf',
            ['Abductor en máquina', 'Patada de Gluteo en Polea', 'Patada de Gluteo en Polea'],
            ['Patada de Gluteo a Cuatro Patas', 'Patada de Gluteo a Cuatro Patas', 'Patada de Gluteo a Cuatro Patas'],
            ['Patada de Gluteo a Cuatro Patas', 'Patada de Gluteo a Cuatro Patas', 'Patada de Gluteo a Cuatro Patas']],
        'gemelo' => ['a', 'inf',
            ['Elevacion de Talones de Pie', 'Gemelos en Prensa', 'Gemelos de Pie en Multipower'],
            ['Elevacion de Talones de Pie', 'Elevacion de Talones de Pie', 'Elevacion de Talones de Pie'],
            ['Elevacion de Talones de Pie', 'Gemelos a Una Pierna con Mancuerna', 'Gemelos a Una Pierna con Mancuerna']],
        'pecho' => ['c', 'sup',
            ['Press de Pecho en Maquina', 'Press banca', 'Press banca'],
            ['Flexiones', 'Flexiones', 'Flexiones'],
            ['Flexiones', 'Press mancuerna plano', 'Press mancuerna plano']],
        'pecho_inc' => ['c', 'sup',
            ['Press mancuerna inclinado', 'Press mancuerna inclinado', 'Press de Banca Inclinado con Barra'],
            ['Flexiones', 'Flexiones Diamante', 'Flexiones Diamante'],
            ['Press mancuerna plano', 'Press mancuerna inclinado', 'Press mancuerna inclinado']],
        'pecho_ais' => ['a', 'sup',
            ['Pec Deck (Contractora)', 'Aperturas con mancuernas', 'Cruces en Polea Alta'],
            ['Flexiones Diamante', 'Flexiones Diamante', 'Flexiones Diamante'],
            ['Aperturas con mancuernas', 'Aperturas con mancuernas', 'Aperturas con mancuernas']],
        'jalon' => ['c', 'sup',
            ['Jalón al pecho', 'Jalón al pecho', 'Dominadas'],
            ['Remo invertido', 'Remo invertido', 'Dominadas'],
            ['Pullover con Mancuerna', 'Pullover con Mancuerna', 'Pullover con Mancuerna']],
        'remo' => ['c', 'sup',
            ['Remo en Maquina Sentado', 'Remo con Barra', 'Remo con Barra Pendlay'],
            ['Superman', 'Remo invertido', 'Remo invertido'],
            ['Remo con mancuerna', 'Remo con mancuerna', 'Remo con mancuerna']],
        'remo_2' => ['c', 'sup',
            ['Remo en Polea Baja', 'Remo con mancuerna', 'Remo en T con Barra'],
            ['Superman', 'Superman', 'Remo invertido'],
            ['Remo con mancuerna', 'Pullover con Mancuerna', 'Pullover con Mancuerna']],
        'hombro' => ['c', 'sup',
            ['Press de Hombros en Maquina', 'Press de Hombros con Mancuernas', 'Press Militar con Barra'],
            ['Flexiones en Pica', 'Flexiones en Pica', 'Flexiones en Pica'],
            ['Press de Hombros con Mancuernas', 'Press de Hombros con Mancuernas', 'Press Arnold']],
        'laterales' => ['a', 'sup',
            ['Elevaciones laterales', 'Elevaciones laterales', 'Elevaciones Laterales en Polea'],
            null,
            ['Elevaciones laterales', 'Elevaciones laterales', 'Elevaciones laterales']],
        'face_pull' => ['a', 'sup',
            ['Face pull en polea', 'Face pull en polea', 'Face pull en polea'],
            ['Superman', 'Superman', 'Superman'],
            ['Superman', 'Superman', 'Superman']],
        'biceps' => ['a', 'sup',
            ['Curl de Biceps en Maquina', 'Curl Alterno con Mancuernas', 'Curl de Biceps con Barra Z'],
            null,
            ['Curl Alterno con Mancuernas', 'Curl Alterno con Mancuernas', 'Curl Concentrado']],
        'martillo' => ['a', 'sup',
            ['Curl martillo', 'Curl martillo', 'Curl Martillo en Polea'],
            null,
            ['Curl martillo', 'Curl martillo', 'Curl martillo']],
        'triceps' => ['a', 'sup',
            ['Extension en Polea con Cuerda', 'Extension en Polea con Cuerda', 'Press Frances con Mancuerna'],
            ['Fondos de Triceps en Banco', 'Fondos de Triceps en Banco', 'Fondos de Triceps en Banco'],
            ['Patada de Triceps con Mancuerna', 'Extension de Triceps sobre la Cabeza', 'Press Frances con Mancuerna']],
        'triceps_2' => ['a', 'sup',
            ['Fondos de Triceps en Maquina', 'Extension de Triceps sobre la Cabeza', 'Fondos en Paralelas (Pecho)'],
            ['Flexiones Diamante', 'Flexiones Diamante', 'Flexiones Diamante'],
            ['Extension de Triceps sobre la Cabeza', 'Press Frances con Mancuerna', 'Press Frances con Mancuerna']],
        'core' => ['core', 'core',
            ['Plancha Abdominal', 'Crunch en polea', 'Rueda Abdominal (Ab Wheel)'],
            ['Plancha Abdominal', 'Plancha Abdominal', 'Hollow Body Hold'],
            ['Plancha Abdominal', 'Plancha Abdominal', 'Hollow Body Hold']],
        'core_2' => ['core', 'core',
            ['Dead Bug', 'Russian Twist con Disco', 'Elevacion de Piernas Colgado'],
            ['Dead Bug', 'Crunch Inverso', 'Plancha con Rotacion'],
            ['Dead Bug', 'Crunch Inverso', 'Plancha lateral']],
        'cardio' => ['cardio', 'core',
            ['Bicicleta Estática', 'Caminata Inclinada en Cinta', 'Remo Ergómetro'],
            ['Jumping jacks', 'Mountain climbers', 'Burpees'],
            ['Jumping jacks', 'Mountain climbers', 'Burpees']],
    ];

    /** Si un papel no se puede hacer (sitio o molestia), se prueba con estos en orden */
    private const SUSTITUTOS = [
        'sentadilla' => ['prensa', 'hip', 'femoral'], 'prensa' => ['hip', 'femoral'], 'zancada' => ['hip', 'gluteo'],
        'cuadriceps' => ['gluteo', 'femoral'], 'bisagra' => ['femoral', 'hip'], 'femoral' => ['hip', 'gluteo'],
        'hip' => ['gluteo', 'femoral'], 'gluteo' => ['hip'], 'gemelo' => [],
        'pecho' => ['pecho_ais', 'pecho_inc'], 'pecho_inc' => ['pecho', 'pecho_ais'], 'pecho_ais' => ['pecho_inc'],
        'jalon' => ['remo_2', 'remo'], 'remo' => ['remo_2', 'jalon'], 'remo_2' => ['remo', 'jalon'],
        'hombro' => ['laterales', 'face_pull'], 'laterales' => ['hombro', 'face_pull'], 'face_pull' => ['laterales'],
        'biceps' => ['martillo'], 'martillo' => ['biceps'], 'triceps' => ['triceps_2'], 'triceps_2' => ['triceps'],
        'core' => ['core_2'], 'core_2' => ['core'], 'cardio' => ['core_2'],
    ];

    /** Ejercicios que se evitan con cada molestia (nombre normalizado, sin tildes) */
    private const EVITAR = [
        'rodilla' => '/sentadilla|zancada|bulgara|squat jump|box jump|saltando|burpee|step-up|extension de cuadriceps|sprint|jumping|hack|prensa/',
        'hombro' => '/press militar|press de hombros|press arnold|tras nuca|fondos|pica|handstand|remo al menton|press banca|press de banca|dominadas|burpee|elevaciones frontales|pullover/',
        'espalda_baja' => '/peso muerto|remo con barra|pendlay|remo en t |hiperextension|superman|kettlebell swing|russian twist|rueda abdominal|burpee|elevacion de piernas colgado|sentadilla libre|sentadilla frontal/',
    ];

    /** Sesiones: papeles por prioridad (los primeros son los imprescindibles) */
    private const SESIONES = [
        'Fullbody A' => ['sentadilla', 'pecho', 'remo', 'hombro', 'femoral', 'core', 'biceps', 'triceps', 'gemelo'],
        'Fullbody B' => ['bisagra', 'jalon', 'pecho_inc', 'zancada', 'laterales', 'core_2', 'triceps', 'martillo', 'gemelo'],
        'Fullbody C' => ['hip', 'prensa', 'remo_2', 'pecho_ais', 'hombro', 'biceps', 'triceps_2', 'core'],
        'Torso A' => ['pecho', 'remo', 'hombro', 'jalon', 'biceps', 'triceps', 'laterales', 'core'],
        'Torso B' => ['pecho_inc', 'remo_2', 'laterales', 'pecho_ais', 'face_pull', 'triceps_2', 'martillo', 'core_2'],
        'Pierna A' => ['sentadilla', 'bisagra', 'cuadriceps', 'femoral', 'gemelo', 'core', 'zancada'],
        'Pierna B' => ['prensa', 'hip', 'zancada', 'femoral', 'gemelo', 'core_2', 'cuadriceps'],
        'Glúteo' => ['hip', 'bisagra', 'zancada', 'gluteo', 'femoral', 'core', 'gemelo'],
        'Empuje' => ['pecho', 'pecho_inc', 'hombro', 'laterales', 'triceps', 'triceps_2', 'pecho_ais'],
        'Tirón' => ['jalon', 'remo', 'remo_2', 'face_pull', 'biceps', 'martillo', 'core'],
    ];

    /** Repartos posibles para cada número de días: clave => [nombre, tipo, días (1 = lunes), sesiones] */
    private const REPARTOS = [
        2 => [
            'fb2' => ['Fullbody 2 días', 'fullbody', [1, 4], ['Fullbody A', 'Fullbody B']],
            'tp2' => ['Torso / Pierna 2 días', 'torso_pierna', [1, 4], ['Torso A', 'Pierna A']],
        ],
        3 => [
            'fb3' => ['Fullbody 3 días', 'fullbody', [1, 3, 5], ['Fullbody A', 'Fullbody B', 'Fullbody C']],
            'tpf3' => ['Torso / Pierna / Fullbody', 'torso_pierna', [1, 3, 5], ['Torso A', 'Pierna A', 'Fullbody C']],
            'gl3' => ['Glúteo y pierna 3 días', 'enfoque_inf', [1, 3, 5], ['Glúteo', 'Torso A', 'Pierna B']],
        ],
        4 => [
            'tp4' => ['Torso / Pierna 4 días', 'torso_pierna', [1, 2, 4, 5], ['Torso A', 'Pierna A', 'Torso B', 'Pierna B']],
            'fb4' => ['Fullbody 4 días', 'fullbody', [1, 2, 4, 5], ['Fullbody A', 'Fullbody B', 'Fullbody C', 'Fullbody A']],
            'gl4' => ['Glúteo y pierna 4 días', 'enfoque_inf', [1, 2, 4, 5], ['Pierna A', 'Torso A', 'Glúteo', 'Torso B']],
            'ts4' => ['Torso prioritario 4 días', 'enfoque_sup', [1, 2, 4, 5], ['Torso A', 'Pierna A', 'Torso B', 'Fullbody C']],
        ],
        5 => [
            'ppltp5' => ['Empuje / Tirón / Pierna + Torso / Pierna', 'ppl', [1, 2, 3, 4, 5], ['Empuje', 'Tirón', 'Pierna A', 'Torso A', 'Pierna B']],
            'tpf5' => ['Torso / Pierna + Fullbody', 'torso_pierna', [1, 2, 3, 4, 5], ['Torso A', 'Pierna A', 'Torso B', 'Pierna B', 'Fullbody A']],
            'gl5' => ['Glúteo y pierna 5 días', 'enfoque_inf', [1, 2, 3, 4, 5], ['Pierna A', 'Torso A', 'Glúteo', 'Torso B', 'Pierna B']],
            'ts5' => ['Torso prioritario 5 días', 'enfoque_sup', [1, 2, 3, 4, 5], ['Empuje', 'Tirón', 'Pierna A', 'Torso A', 'Torso B']],
        ],
        6 => [
            'ppl6' => ['Empuje / Tirón / Pierna 6 días', 'ppl', [1, 2, 3, 4, 5, 6], ['Empuje', 'Tirón', 'Pierna A', 'Empuje', 'Tirón', 'Pierna B']],
            'tp6' => ['Torso / Pierna 6 días', 'torso_pierna', [1, 2, 3, 4, 5, 6], ['Torso A', 'Pierna A', 'Torso B', 'Pierna B', 'Torso A', 'Pierna B']],
            'gl6' => ['Glúteo y pierna 6 días', 'enfoque_inf', [1, 2, 3, 4, 5, 6], ['Pierna A', 'Empuje', 'Glúteo', 'Tirón', 'Pierna B', 'Torso B']],
        ],
    ];

    /** Reparto de calorías entre comidas según cuántas hace al día */
    private const COMIDAS = [
        3 => ['desayuno' => 0.28, 'almuerzo' => 0.40, 'cena' => 0.32],
        4 => ['desayuno' => 0.25, 'media_manana' => 0.12, 'almuerzo' => 0.35, 'cena' => 0.28],
        5 => ['desayuno' => 0.22, 'media_manana' => 0.12, 'almuerzo' => 0.30, 'merienda' => 0.12, 'cena' => 0.24],
    ];
    private const CANDIDATAS_DIETA = 12;

    /** Etiquetas de un plato según su nombre e ingredientes (normalizados, sin tildes) */
    private const ETIQUETAS = [
        'carne' => '/pollo|pavo|cerdo|ternera|jamon|lomo|carne|chorizo|bacon|salchich|hamburguesa|muslo|conejo|cordero|solomillo|pechuga|albondiga|fiambre/',
        'cerdo' => '/cerdo|jamon|chorizo|bacon|salchich|panceta/',
        'pescado' => '/salmon|merluza|atun|sardina|caballa|bacalao|tilapia|dorada|lubina|pescado|anchoa|boqueron|trucha|\brape\b|pez espada|emperador|bonito|lenguado/',
        'marisco' => '/gamba|mejillon|langostino|calamar|pulpo|marisco|sepia|almeja|berberecho|navaja|cangrejo|surimi/',
        'huevo' => '/huevo|claras|revuelto(?! de tofu)|tortilla (?!de (trigo|maiz))|tortilla$/',
        'lactosa' => '/(leche|yogur|queso|kefir|skyr)(?! de (soja|avena|almendra|coco|arroz))(?![^|]*sin lactosa)|reques|whey|mozzarella|\bnata\b|mantequilla|cottage|ricotta|parmesano/',
        'gluten' => '/\bpan\b|pasta|cuscus|bulgur|seitan|trigo|cebada|centeno|galleta|harina|bocadillo|tostada|wrap|fideos|salsa de soja/',
        'frutos_secos' => '/almendra|nuez|nueces|anacardo|pistacho|cacahuete|avellana|pinones|frutos secos/',
        'miel' => '/\bmiel\b/',
    ];
    /** Variantes sin gluten que se quitan del texto antes de buscar gluten */
    private const SIN_GLUTEN = '/(pan|pasta|tostadas?|harina)[a-z ]* sin gluten|pasta de (lentejas|garbanzos)( rojas)?|fideos de arroz|trigo sarraceno|tortillas? de maiz/';

    /** Nombres (normalizados) de los platos del catálogo oficial, o [] si no se ha cargado */
    private ?array $catalogo = null;

    public function __construct(
        private EntityManagerInterface $em,
        private Connection $conn,
        #[Autowire('%kernel.project_dir%')] private string $raiz = '',
    ) {
    }

    /**
     * Gasto calórico y macros diarios.
     *  - Metabolismo basal: Katch-McArdle si se conoce el % de grasa; si no, Mifflin-St Jeor.
     *  - Día a día: factor según su trabajo y sus pasos (o el nivel de actividad de la calculadora).
     *  - Entreno: lo que gastan sus sesiones de fuerza repartido entre los 7 días.
     *  - Proteína: por kg de peso; con mucha grasa corporal, sobre el peso que tendría con una grasa saludable.
     */
    public function necesidades(array $d): array
    {
        $altura = $d['altura'] / 100;
        $imc = $d['peso'] / ($altura * $altura);
        $mujer = $d['sexo'] === 'femenino';
        $grasaIndicada = isset($d['grasa']) && $d['grasa'] !== null && $d['grasa'] > 0;
        // Sin dato, % de grasa estimado a partir del IMC (Deurenberg, 1991)
        $grasa = $grasaIndicada ? (float) $d['grasa'] : 1.2 * $imc + 0.23 * $d['edad'] - 10.8 * ($mujer ? 0 : 1) - 5.4;
        $grasa = max($mujer ? 10 : 4, min(60, $grasa));
        $masaMagra = $d['peso'] * (1 - $grasa / 100);

        $tmb = $grasaIndicada
            ? 370 + 21.6 * $masaMagra
            : 10 * $d['peso'] + 6.25 * $d['altura'] - 5 * $d['edad'] + ($mujer ? -161 : 5);

        if (!empty($d['trabajo']) && isset(self::TRABAJOS[$d['trabajo']])) {
            $factor = self::TRABAJOS[$d['trabajo']] + (self::PASOS[$d['pasos'] ?? 'normal'] ?? 0);
            $factor = max(1.2, min(1.9, $factor));
            $metNeto = (self::MET_ENTRENO[$d['lugar'] ?? 'gym'] ?? 5.0) - 1;
            $entreno = ($d['dias'] ?? 0) * $metNeto * $d['peso'] * (($d['minutos'] ?? 60) / 60) / 7;
        } else {
            $factor = self::FACTOR_ACTIVIDAD[$d['nivel_actividad'] ?? ''] ?? 1.55;
            $entreno = 0;
        }
        $mantenimiento = $tmb * $factor + $entreno;

        $objetivo = self::OBJETIVOS[$d['objetivo']] ?? self::OBJETIVOS['mantenimiento'];
        $ajuste = $objetivo['ajuste'] >= 0
            ? min($objetivo['ajuste'], $mantenimiento * $objetivo['pctMax'])
            : -min(-$objetivo['ajuste'], $mantenimiento * $objetivo['pctMax']);
        // Mínimo seguro sin supervisión: 1200 kcal en mujeres y 1500 en hombres
        $calorias = max($mujer ? 1200 : 1500, $mantenimiento + $ajuste);

        // Con mucha grasa, la proteína se calcula sobre el peso con una grasa saludable (25 % mujeres, 15 % hombres)
        $limiteGrasa = $mujer ? 32 : 25;
        $pesoReferencia = $grasa > $limiteGrasa ? $masaMagra / (1 - ($mujer ? 0.25 : 0.15)) : $d['peso'];
        $proteinas = round($pesoReferencia * $objetivo['proteinaPorKg']);
        $grasas = round($calorias * 0.25 / 9);
        $carbohidratos = max(0, round(($calorias - $proteinas * 4 - $grasas * 9) / 4));

        return [
            'calorias' => (int) round($calorias),
            'mantenimiento' => (int) round($mantenimiento),
            'proteinas' => (int) $proteinas,
            'carbohidratos' => (int) $carbohidratos,
            'grasas' => (int) $grasas,
            'objetivo' => $objetivo['nombre'],
            'gasto' => [
                'basal' => (int) round($tmb),
                'diaADia' => (int) round($tmb * ($factor - 1)),
                'entreno' => (int) round($entreno),
                'ajuste' => (int) round($calorias - $mantenimiento),
                'formula' => $grasaIndicada ? 'Katch-McArdle' : 'Mifflin-St Jeor',
            ],
            'cuerpo' => [
                'imc' => round($imc, 1),
                'imcCategoria' => match (true) {
                    $imc < 18.5 => 'Bajo peso',
                    $imc < 25 => 'Peso saludable',
                    $imc < 30 => 'Sobrepeso',
                    default => 'Obesidad',
                },
                'grasa' => round($grasa, 1),
                'grasaEstimada' => !$grasaIndicada,
                'masaMagra' => round($masaMagra, 1),
                'pesoReferencia' => round($pesoReferencia, 1),
            ],
        ];
    }

    /**
     * Nivel de actividad de la calculadora más parecido a su día a día (trabajo y pasos) más sus días de entreno.
     * Sirve para guardarlo en el perfil, que solo conoce esos cinco niveles.
     */
    public static function nivelEquivalente(array $d): string
    {
        $factor = (self::TRABAJOS[$d['trabajo'] ?? ''] ?? 1.3)
            + (self::PASOS[$d['pasos'] ?? 'normal'] ?? 0.0)
            + 0.05 * (int) ($d['dias'] ?? 0);
        $mejor = 'moderado';
        $distancia = INF;
        foreach (self::FACTOR_ACTIVIDAD as $nivel => $valor) {
            if (abs($valor - $factor) < $distancia) {
                $mejor = $nivel;
                $distancia = abs($valor - $factor);
            }
        }

        return $mejor;
    }

    /** Opciones por defecto de las preferencias que no se hayan indicado */
    public static function completar(array $d): array
    {
        return $d + [
            'lugar' => 'gym', 'minutos' => 60, 'enfoque' => 'equilibrado', 'molestias' => [],
            'alimentacion' => 'omnivora', 'intolerancias' => [], 'comidas' => null, 'reparto' => null,
            'trabajo' => null, 'pasos' => 'normal', 'grasa' => null,
        ];
    }

    /**
     * Crea la dieta y la rutina del usuario (sin guardar aún: el controlador hace flush).
     */
    public function generar(Usuario $usuario, array $d): array
    {
        $d = self::completar($d);
        $necesidades = $this->necesidades($d);
        $dieta = $this->crearDieta($usuario, $necesidades, $d);
        $rutina = $this->crearRutina($usuario, $d);

        return ['necesidades' => $necesidades, 'dieta' => $dieta, 'rutina' => $rutina];
    }

    /** Solo la rutina (para cambiar a otro reparto de los propuestos) */
    public function generarRutina(Usuario $usuario, array $d): array
    {
        return $this->crearRutina($usuario, self::completar($d));
    }

    // ------------------------------------------------------------------ dieta

    /**
     * Semana de platos que mejor se ajusta a unas calorías y una proteína diarias. No guarda nada.
     * $pref: alimentacion, intolerancias, comidas (3-5 o null), objetivo (clave de OBJETIVOS).
     *
     * @return array{dias: array<string, list<array{0: Plato, 1: string, 2: ?string}>>, desvioMedio: float,
     *               avena: bool, comidas: int, platosDisponibles: int, pocas: string[]}
     */
    public function planificarDieta(int $calorias, int $proteinas, array $pref): array
    {
        $pref = self::completar($pref);
        $porComida = $this->platosPermitidos($pref);

        $numComidas = $pref['comidas'] ?: ($calorias <= 1900 ? 3 : ($calorias <= 2600 ? 4 : 5));
        // Si con sus preferencias no hay platos para alguna comida, se reparte entre las demás
        $reparto = array_filter(self::COMIDAS[$numComidas], fn ($comida) => !empty($porComida[$comida]), ARRAY_FILTER_USE_KEY);
        if (!$reparto) {
            throw new \RuntimeException('No hay platos que encajen con tus preferencias de alimentación');
        }
        $pocas = [];
        foreach (array_keys(self::COMIDAS[$numComidas]) as $comida) {
            if (\count($porComida[$comida] ?? []) < 3) {
                $pocas[] = ['desayuno' => 'desayuno', 'media_manana' => 'media mañana', 'almuerzo' => 'almuerzo', 'merienda' => 'merienda', 'cena' => 'cena'][$comida];
            }
        }

        $nec = ['calorias' => $calorias, 'proteinas' => $proteinas];
        $priorizarProteina = \in_array($pref['objetivo'] ?? '', ['perdida_peso', 'cuidar_alimentacion', 'ganancia_muscular'], true);

        // Se prueban varias semanas distintas y se queda la que mejor se ajusta a las calorías y la proteína
        $mejor = null;
        for ($i = 0; $i < self::CANDIDATAS_DIETA; ++$i) {
            $candidata = $this->planificarSemana($nec, $porComida, $reparto, $priorizarProteina);
            if ($mejor === null || $candidata['puntos'] < $mejor['puntos']) {
                $mejor = $candidata;
            }
        }

        return $mejor + [
            'comidas' => \count($reparto),
            'platosDisponibles' => array_sum(array_map('count', $porComida)),
            'pocas' => $pocas,
        ];
    }

    private function crearDieta(Usuario $usuario, array $nec, array $d): array
    {
        $mejor = $this->planificarDieta($nec['calorias'], $nec['proteinas'], $d);
        $avisos = [];
        if ($mejor['pocas']) {
            $avisos[] = sprintf(
                'Con tus preferencias hay pocos platos de %s, así que se repetirán más. Puedes cambiarlos por platos tuyos.',
                implode(', ', $mejor['pocas'])
            );
        }

        $dieta = new Dieta();
        $dieta->setNombre(sprintf('Mi plan · %s (%s kcal)', $nec['objetivo'], number_format($nec['calorias'], 0, ',', '.')));
        $preferencias = $this->textoPreferencias($d);
        $descripcion = sprintf(
            'Generada automáticamente con tus datos: %d kcal al día, %d g de proteína, %d g de carbohidratos y %d g de grasas%s. '
            . 'Puedes cambiar cualquier plato. Es una guía orientativa y no sustituye el consejo de un profesional.',
            $nec['calorias'], $nec['proteinas'], $nec['carbohidratos'], $nec['grasas'], $preferencias ? " ({$preferencias})" : ''
        );
        if (\in_array('gluten', $d['intolerancias'], true) && $mejor['avena']) {
            $avisos[] = 'Algunos platos llevan avena: usa avena certificada sin gluten.';
        }
        $dieta->setEsPublica(false);
        $dieta->setFechaCreacion(new \DateTime());
        // Sin creador (entrenador) y asignada al usuario = dieta creada por él, como en «Mis dietas»
        $dieta->setAsignadoAUsuario($usuario);
        $this->em->persist($dieta);

        $orden = 1;
        $semana = ['calorias' => 0, 'proteinas' => 0, 'carbohidratos' => 0, 'grasas' => 0];
        foreach ($mejor['dias'] as $dia => $elegidos) {
            foreach ($elegidos as [$plato, $comida, $nota]) {
                $dp = new DietaPlato();
                $dp->setDieta($dieta);
                $dp->setPlato($plato);
                $dp->setDiaSemana($dia);
                $dp->setTipoComida($comida);
                $dp->setOrden($orden++);
                $dp->setNotas($nota);
                $this->em->persist($dp);

                $semana['calorias'] += (float) $plato->getCaloriasTotales();
                $semana['proteinas'] += (float) $plato->getProteinasTotales();
                $semana['carbohidratos'] += (float) $plato->getCarbohidratosTotales();
                $semana['grasas'] += (float) $plato->getGrasasTotales();
            }
        }

        // Totales = media diaria real de los platos elegidos
        $media = (int) round($semana['calorias'] / 7);
        $proteinaMedia = (int) round($semana['proteinas'] / 7);
        $dieta->setCaloriasTotales($media);
        $dieta->setProteinasTotales((string) round($semana['proteinas'] / 7, 2));
        $dieta->setCarbohidratosTotales((string) round($semana['carbohidratos'] / 7, 2));
        $dieta->setGrasasTotales((string) round($semana['grasas'] / 7, 2));

        if ($media < $nec['calorias'] * 0.9) {
            $avisos[] = sprintf(
                'Los platos suman unas %s kcal al día. Completa las %s kcal con extras fáciles como %s.',
                number_format($media, 0, ',', '.'), number_format($nec['calorias'], 0, ',', '.'), $this->extrasSugeridos($d)
            );
        }
        if ($proteinaMedia < $nec['proteinas'] * 0.85) {
            $avisos[] = sprintf(
                'Con tus preferencias los platos aportan unos %d g de proteína de los %d g que necesitas. Súmala con %s.',
                $proteinaMedia, $nec['proteinas'], $this->proteinaSugerida($d)
            );
        }
        $aviso = $avisos ? implode(' ', $avisos) : null;
        if ($aviso) {
            $descripcion .= ' ' . $aviso;
        }
        $dieta->setDescripcion($descripcion);

        return [
            'entidad' => $dieta,
            'aviso' => $aviso,
            'caloriasMedia' => $media,
            'proteinasMedia' => $proteinaMedia,
            // Qué tal encaja la semana elegida con lo que necesita (media de los 7 días)
            'ajusteCalorias' => max(0, (int) round(100 - $mejor['desvioMedio'])),
            'platosDisponibles' => $mejor['platosDisponibles'],
            'semanasProbadas' => self::CANDIDATAS_DIETA,
            'comidas' => $mejor['comidas'],
        ];
    }

    /** Una semana candidata: platos por día y su puntuación (menos = mejor) */
    private function planificarSemana(array $nec, array $porComida, array $reparto, bool $priorizarProteina): array
    {
        $usos = [];
        $ayer = [];
        $dias = [];
        $desvio = 0.0;
        $faltaProteina = 0.0;
        $sobraProteina = 0.0;
        $avena = false;

        foreach (self::DIAS as $dia) {
            $restante = $nec['calorias'];
            // Con objetivo de perder grasa o ganar músculo se busca llegar a la proteína; nunca pasarse de largo
            $proteinaRestante = $nec['proteinas'] * ($priorizarProteina ? 1 : 0.8);
            $pesoRestante = array_sum($reparto);
            $hoy = [];
            $elegidos = [];
            $kcalDia = 0.0;
            $protDia = 0.0;

            foreach ($reparto as $comida => $cuota) {
                $objetivoComida = $restante * $cuota / $pesoRestante;
                $pesoRestante -= $cuota;
                $plato = $this->elegirPlato($porComida[$comida], $objetivoComida, $usos, $ayer, $hoy, $proteinaRestante);
                if (!$plato) {
                    continue;
                }
                $elegidos[] = [$plato, $comida, null];
                $restante -= (float) $plato->getCaloriasTotales();
                $proteinaRestante -= (float) $plato->getProteinasTotales();
            }

            // Si el día se queda corto, se añaden hasta 3 platos extra que cubran lo que falta
            $extras = 0;
            foreach (['post_entreno', 'merienda', 'media_manana', 'post_entreno', 'merienda'] as $extra) {
                if ($extras >= 3 || $restante <= $nec['calorias'] * 0.08 || empty($porComida[$extra])) {
                    continue;
                }
                $plato = $this->elegirPlato($porComida[$extra], $restante, $usos, $ayer, $hoy, $proteinaRestante);
                if ($plato && (float) $plato->getCaloriasTotales() <= $restante * 1.3) {
                    $elegidos[] = [$plato, $extra, 'Extra para llegar a tus calorías'];
                    $restante -= (float) $plato->getCaloriasTotales();
                    $proteinaRestante -= (float) $plato->getProteinasTotales();
                    ++$extras;
                } elseif ($plato) {
                    // No se usa: se deshace la cuenta de usos
                    --$usos[$plato->getId()];
                    unset($hoy[$plato->getId()]);
                }
            }

            foreach ($elegidos as [$plato]) {
                $kcalDia += (float) $plato->getCaloriasTotales();
                $protDia += (float) $plato->getProteinasTotales();
                $avena = $avena || str_contains($this->normalizar($plato->getNombre() . ' ' . ($plato->getDescripcion() ?? '')), 'avena');
            }
            $desvio += abs($kcalDia - $nec['calorias']) / $nec['calorias'] * 100;
            $faltaProteina += max(0, ($nec['proteinas'] - $protDia) / max(1, $nec['proteinas'])) * 100;
            // Pasarse mucho de proteína tampoco aporta: se penaliza a partir de un 30 % por encima
            $sobraProteina += max(0, ($protDia - $nec['proteinas'] * 1.3) / max(1, $nec['proteinas'])) * 100;

            $dias[$dia] = $elegidos;
            $ayer = $hoy;
        }

        $desvioMedio = $desvio / 7;
        $repeticion = max(0, max($usos ?: [0]) - 3);

        return [
            'dias' => $dias,
            'desvioMedio' => $desvioMedio,
            'avena' => $avena,
            'puntos' => $desvioMedio + 0.6 * ($faltaProteina / 7) + 0.3 * ($sobraProteina / 7) + 4 * $repeticion,
        ];
    }

    /**
     * Plato más cercano a las calorías buscadas, evitando repetir. Mientras falte proteína
     * para el objetivo del día se favorecen los platos que la aportan (sin pasarse).
     */
    private function elegirPlato(array $candidatos, float $objetivo, array &$usos, array $ayer, array &$hoy, float $proteinaRestante): ?Plato
    {
        $mejor = null;
        $mejorPuntos = INF;
        foreach ($candidatos as $p) {
            $id = $p->getId();
            if (isset($hoy[$id])) {
                continue;
            }
            $kcal = (float) $p->getCaloriasTotales();
            $puntos = abs($kcal - $objetivo)
                + 90 * ($usos[$id] ?? 0)
                + (isset($ayer[$id]) ? 160 : 0)
                - 1.5 * min((float) $p->getProteinasTotales(), max(0, $proteinaRestante))
                + 2.5 * max(0, (float) $p->getProteinasTotales() - max(0, $proteinaRestante))
                + mt_rand(0, 60); // variación para que cada semana candidata sea distinta
            if ($puntos < $mejorPuntos) {
                $mejorPuntos = $puntos;
                $mejor = $p;
            }
        }
        if ($mejor) {
            $usos[$mejor->getId()] = ($usos[$mejor->getId()] ?? 0) + 1;
            $hoy[$mejor->getId()] = true;
        }

        return $mejor;
    }

    /** Platos públicos que respetan su alimentación e intolerancias, agrupados por comida */
    private function platosPermitidos(array $d): array
    {
        $ingredientes = [];
        foreach ($this->conn->fetchAllAssociative(
            'SELECT pa.plato_id, GROUP_CONCAT(a.nombre SEPARATOR \' | \') AS nombres
             FROM plato_alimentos pa JOIN alimentos a ON a.id = pa.alimento_id GROUP BY pa.plato_id'
        ) as $f) {
            $ingredientes[(int) $f['plato_id']] = $f['nombres'];
        }

        $prohibidas = match ($d['alimentacion']) {
            'sin_cerdo' => ['cerdo'],
            'pescetariana' => ['carne'],
            'vegetariana' => ['carne', 'pescado', 'marisco'],
            'vegana' => ['carne', 'pescado', 'marisco', 'huevo', 'lactosa', 'miel'],
            default => [],
        };
        $prohibidas = array_values(array_unique(array_merge($prohibidas, $d['intolerancias'])));

        $publicos = $this->em->getRepository(Plato::class)->findBy(['esPublico' => true]);
        // Se usan los platos del catálogo oficial (recetas revisadas); si aún no se ha cargado, todos los públicos
        $catalogo = $this->catalogo();
        $delCatalogo = array_filter($publicos, fn (Plato $p) => isset($catalogo[$this->normalizar($p->getNombre())]));
        if (\count($delCatalogo) >= 30) {
            $publicos = $delCatalogo;
        }

        $porComida = [];
        foreach ($publicos as $p) {
            if (!($p->getCaloriasTotales() > 0) || !$p->getTipoComida()) {
                continue;
            }
            $conIngredientes = isset($ingredientes[$p->getId()]);
            // Con restricciones, solo platos de los que se conocen los ingredientes
            if ($prohibidas && !$conIngredientes) {
                continue;
            }
            if (!$this->permitido($p->getNombre() . ' | ' . ($ingredientes[$p->getId()] ?? ''), $prohibidas)) {
                continue;
            }
            $porComida[$p->getTipoComida()][] = $p;
        }

        return $porComida;
    }

    /** ¿Un plato (nombre e ingredientes) respeta todas las restricciones? */
    public function permitido(string $texto, array $prohibidas): bool
    {
        $texto = $this->normalizar($texto);
        foreach ($prohibidas as $etiqueta) {
            $t = $etiqueta === 'gluten' ? preg_replace(self::SIN_GLUTEN, '', $texto) : $texto;
            if (preg_match(self::ETIQUETAS[$etiqueta], $t)) {
                return false;
            }
        }

        return true;
    }

    /** Nombres normalizados de los platos de datos/contenido_*.php */
    private function catalogo(): array
    {
        if ($this->catalogo !== null) {
            return $this->catalogo;
        }
        $this->catalogo = [];
        foreach (['contenido_inicial.php', 'contenido_ampliado.php'] as $fichero) {
            $ruta = $this->raiz . '/datos/' . $fichero;
            if ($this->raiz !== '' && is_file($ruta)) {
                $datos = require $ruta;
                foreach (array_keys($datos['platos'] ?? []) as $nombre) {
                    $this->catalogo[$this->normalizar($nombre)] = true;
                }
            }
        }

        return $this->catalogo;
    }

    private function textoPreferencias(array $d): string
    {
        $partes = [];
        $partes[] = match ($d['alimentacion']) {
            'sin_cerdo' => 'sin cerdo',
            'pescetariana' => 'pescetariana',
            'vegetariana' => 'vegetariana',
            'vegana' => 'vegana',
            default => null,
        };
        $nombres = ['lactosa' => 'lactosa', 'gluten' => 'gluten', 'frutos_secos' => 'frutos secos', 'marisco' => 'marisco', 'huevo' => 'huevo'];
        if ($d['intolerancias']) {
            $partes[] = 'sin ' . implode(', sin ', array_map(fn ($i) => $nombres[$i], $d['intolerancias']));
        }

        return implode('; ', array_filter($partes));
    }

    private function proteinaSugerida(array $d): string
    {
        $vegana = $d['alimentacion'] === 'vegana';
        $opciones = ['legumbres', 'tofu o tempeh'];
        if (!$vegana && !\in_array('huevo', $d['intolerancias'], true)) {
            $opciones[] = 'huevos o claras';
        }
        if (!$vegana && !\in_array('lactosa', $d['intolerancias'], true)) {
            $opciones[] = 'yogur griego, skyr o queso fresco batido';
        }
        if (!\in_array($d['alimentacion'], ['vegetariana', 'vegana'], true)) {
            $opciones[] = 'atún o pescado blanco';
        }
        $opciones[] = $vegana || \in_array('lactosa', $d['intolerancias'], true) ? 'un batido de proteína vegetal' : 'un batido de proteína';

        return implode(', ', $opciones);
    }

    private function extrasSugeridos(array $d): string
    {
        $extras = ['pan integral', 'aceite de oliva', 'fruta', 'arroz o patata extra'];
        if (!\in_array('frutos_secos', $d['intolerancias'], true)) {
            array_unshift($extras, 'frutos secos');
        }
        if (!\in_array('lactosa', $d['intolerancias'], true) && $d['alimentacion'] !== 'vegana') {
            $extras[] = 'un batido de leche y avena';
        } else {
            $extras[] = 'un batido de bebida de soja y avena';
        }
        if (\in_array('gluten', $d['intolerancias'], true)) {
            $extras = array_map(fn ($e) => $e === 'pan integral' ? 'pan sin gluten' : $e, $extras);
        }

        return implode(', ', $extras);
    }

    // ----------------------------------------------------------------- rutina

    /**
     * Puntúa los repartos posibles para sus días y devuelve [clave elegida, lista ordenada con motivos].
     */
    public function evaluarRepartos(array $d): array
    {
        $d = self::completar($d);
        $nivel = array_search($d['nivel'], self::NIVELES, true);
        $lista = [];
        foreach (self::REPARTOS[$d['dias']] as $clave => [$nombre, $tipo, , $sesiones]) {
            $puntos = 0.0;
            $motivos = [];

            // Experiencia: quien empieza aprende mejor repitiendo los básicos varias veces por semana
            $porNivel = [
                'fullbody' => [3, 1, 0], 'torso_pierna' => [1, 2.5, 2], 'ppl' => [-2, 1, 2.5],
                'enfoque_inf' => [0, 1.5, 1.5], 'enfoque_sup' => [0, 1.5, 1.5],
            ][$tipo][$nivel];
            $puntos += $porNivel;
            if ($porNivel >= 2.5) {
                $motivos[] = $nivel === 0
                    ? 'Al empezar, repetir los ejercicios básicos varias veces por semana es lo que más rápido mejora la técnica y la fuerza'
                    : 'Con tu experiencia rinde más dividir el cuerpo para dar más volumen a cada músculo';
            }

            // Enfoque
            $zonas = $this->zonas($sesiones);
            $pctInferior = $zonas['inf'] / max(1, $zonas['inf'] + $zonas['sup']);
            if ($d['enfoque'] === 'pierna_gluteo') {
                $puntos += ($pctInferior - 0.45) * 12;
                if ($tipo === 'enfoque_inf') {
                    $puntos += 2;
                    $motivos[] = 'Tiene un día específico de glúteo y más volumen de pierna, que es lo que quieres priorizar';
                }
            } elseif ($d['enfoque'] === 'tren_superior') {
                $puntos += (0.45 - $pctInferior) * 12;
                if ($tipo === 'enfoque_sup') {
                    $puntos += 2;
                    $motivos[] = 'Más sesiones de torso para priorizar pecho, espalda, hombro y brazos';
                }
            } else {
                $puntos -= abs($pctInferior - 0.45) * 6;
                if ($tipo === 'enfoque_inf' || $tipo === 'enfoque_sup') {
                    $puntos -= 1.5;
                }
            }

            // Tiempo: con sesiones cortas cunde más el fullbody; con largas, los repartos divididos
            if ($d['minutos'] <= 45 && $tipo === 'fullbody') {
                $puntos += 1;
                $motivos[] = 'Con sesiones cortas, entrenar todo el cuerpo cada día asegura trabajar cada músculo varias veces por semana';
            }
            if ($d['minutos'] >= 75 && \in_array($tipo, ['ppl', 'torso_pierna'], true)) {
                $puntos += 1;
            }

            // Objetivo
            if (\in_array($d['objetivo'], ['perdida_peso', 'cuidar_alimentacion'], true) && $tipo === 'fullbody') {
                $puntos += 1;
                $motivos[] = 'El trabajo de cuerpo completo mueve más músculo por sesión, lo que ayuda a gastar más energía';
            }
            if ($d['objetivo'] === 'ganancia_muscular' && $tipo !== 'fullbody' && $nivel > 0) {
                $puntos += 0.5;
            }

            // En casa sin material hay menos ejercicios: mejor repartos sencillos
            if ($d['lugar'] === 'casa' && \in_array($tipo, ['ppl', 'enfoque_sup'], true)) {
                $puntos -= 2;
            }

            $lista[] = [
                'clave' => $clave,
                'nombre' => $nombre,
                'tipo' => $tipo,
                'puntos' => round($puntos, 2),
                'motivos' => $motivos,
            ];
        }
        usort($lista, fn ($a, $b) => $b['puntos'] <=> $a['puntos']);

        // Encaje relativo (el mejor = 100) para enseñarlo de forma comprensible
        $max = $lista[0]['puntos'];
        $min = min(array_column($lista, 'puntos'));
        foreach ($lista as &$r) {
            $r['encaje'] = $max === $min ? 100 : (int) round(70 + 30 * ($r['puntos'] - $min) / ($max - $min));
            unset($r['puntos']);
        }
        unset($r);

        $elegida = $d['reparto'] && isset(self::REPARTOS[$d['dias']][$d['reparto']]) ? $d['reparto'] : $lista[0]['clave'];

        return [$elegida, $lista];
    }

    public static function repartoValido(int $dias, ?string $clave): bool
    {
        return $clave === null || isset(self::REPARTOS[$dias][$clave]);
    }

    private function zonas(array $sesiones): array
    {
        $z = ['inf' => 0, 'sup' => 0, 'core' => 0];
        foreach ($sesiones as $s) {
            foreach (\array_slice(self::SESIONES[$s], 0, 6) as $papel) {
                ++$z[self::PAPELES[$papel][1]];
            }
        }

        return $z;
    }

    /**
     * Semana de entrenamiento que mejor encaja con unas preferencias (días, nivel, lugar, minutos,
     * enfoque, molestias, objetivo). No guarda nada: la usan el plan automático y el catálogo oficial.
     *
     * @return array{clave: string, nombre: string, evaluados: array, duracion: int,
     *               dias: array<int, array{concepto: string, descanso: bool, ejercicios: list<array{0: Ejercicio, 1: int, 2: int, 3: int, 4: ?string}>}>}
     */
    public function planificarRutina(array $d): array
    {
        $d = self::completar($d);
        $nivel = array_search($d['nivel'], self::NIVELES, true);
        [$clave, $evaluados] = $this->evaluarRepartos($d);
        [$nombreReparto, , $diasEntreno, $sesiones] = self::REPARTOS[$d['dias']][$clave];

        $catalogo = [];
        foreach ($this->em->getRepository(Ejercicio::class)->findBy(['creadorUsuario' => null]) as $e) {
            $catalogo[$this->normalizar($e->getNombre())] ??= $e;
        }
        $esquema = $this->esquema($d['objetivo'], $nivel);

        $dias = [];
        $minutosSesion = 0;
        for ($dia = 1; $dia <= 7; ++$dia) {
            $indice = array_search($dia, $diasEntreno, true);
            if ($indice === false) {
                $dias[$dia] = ['concepto' => 'Descanso', 'descanso' => true, 'ejercicios' => []];
                continue;
            }
            $sesion = $sesiones[$indice];
            [$ejercicios, $segundos] = $this->montarSesion($sesion, $catalogo, $nivel, $d, $esquema);
            $minutosSesion = max($minutosSesion, $segundos / 60 + 10); // + calentamiento
            $dias[$dia] = ['concepto' => $sesion, 'descanso' => false, 'ejercicios' => $ejercicios];
        }

        return [
            'clave' => $clave,
            'nombre' => $nombreReparto,
            'evaluados' => $evaluados,
            'duracion' => (int) (round($minutosSesion / 5) * 5),
            'dias' => $dias,
        ];
    }

    private function crearRutina(Usuario $usuario, array $d): array
    {
        $lugar = $d['lugar'];
        $plan = $this->planificarRutina($d);
        ['clave' => $clave, 'evaluados' => $evaluados, 'nombre' => $nombreReparto] = $plan;

        $rutina = new Entrenamiento();
        $rutina->setNombre('Mi rutina · ' . $nombreReparto);
        $descripcion = sprintf('Plan automático: nivel %s, %d días de %d min %s', $d['nivel'], $d['dias'], $d['minutos'], self::NOMBRE_LUGAR[$lugar]);
        if ($d['molestias']) {
            $descripcion .= ', evitando cargar ' . implode(' y ', array_map(fn ($m) => str_replace('_', ' ', $m), $d['molestias']));
        }
        $rutina->setDescripcion($descripcion . '.');
        $rutina->setTipo($lugar === 'gym' ? 'gym' : 'casa');
        $rutina->setNivelDificultad($d['nivel']);
        $rutina->setEsPublico(false);
        $rutina->setCreadorUsuario($usuario);
        $this->em->persist($rutina);

        $resumen = [];
        foreach ($plan['dias'] as $dia => ['concepto' => $sesion, 'descanso' => $descansa, 'ejercicios' => $ejercicios]) {
            $de = new DiaEntrenamiento();
            $de->setEntrenamiento($rutina);
            $de->setDiaSemana($dia);
            $de->setOrden($dia);

            if ($descansa) {
                $de->setEsDescanso(true);
                $de->setConcepto('Descanso');
                $this->em->persist($de);
                $resumen[] = ['dia' => self::NOMBRE_DIA[$dia - 1], 'concepto' => 'Descanso', 'descanso' => true, 'ejercicios' => []];
                continue;
            }

            $de->setEsDescanso(false);
            $de->setConcepto($sesion);
            $this->em->persist($de);

            $nombres = [];
            foreach ($ejercicios as $orden => [$ejercicio, $series, $reps, $descanso, $nota]) {
                $dej = new DiaEjercicio();
                $dej->setDiaEntrenamiento($de);
                $dej->setEjercicio($ejercicio);
                $dej->setSeries($series);
                $dej->setRepeticiones($reps);
                $dej->setDescansoSegundos($descanso);
                $dej->setNotas($nota);
                $dej->setOrden($orden);
                $this->em->persist($dej);

                $unidad = str_contains($nota ?? '', 'minutos') ? ' min' : (str_contains($nota ?? '', 'segundos') ? ' s' : '');
                $nombres[] = $unidad === ' min'
                    ? sprintf('%s · %d min', $ejercicio->getNombre(), $reps)
                    : sprintf('%s · %d×%d%s', $ejercicio->getNombre(), $series, $reps, $unidad);
            }
            $resumen[] = ['dia' => self::NOMBRE_DIA[$dia - 1], 'concepto' => $sesion, 'descanso' => false, 'ejercicios' => $nombres];
        }

        $rutina->setDuracionMinutos($plan['duracion']);

        $elegido = array_values(array_filter($evaluados, fn ($r) => $r['clave'] === $clave))[0];

        return [
            'entidad' => $rutina,
            'nombre' => $rutina->getNombre(),
            'dias' => $resumen,
            'duracion' => $rutina->getDuracionMinutos(),
            'reparto' => $clave,
            'motivos' => $elegido['motivos'],
            'alternativas' => array_values(array_filter($evaluados, fn ($r) => $r['clave'] !== $clave)),
            'encaje' => $elegido['encaje'],
        ];
    }

    /**
     * Elige los ejercicios de una sesión: los papeles imprescindibles primero, los de su enfoque
     * antes, y añade hasta llenar los minutos que tiene. Devuelve [[ejercicio, series, reps, descanso, nota]], segundos
     */
    private function montarSesion(string $sesion, array $catalogo, int $nivel, array $d, array $esquema): array
    {
        $papeles = self::SESIONES[$sesion];
        $prioridad = [];
        foreach ($papeles as $i => $papel) {
            $zona = self::PAPELES[$papel][1];
            $bonus = match (true) {
                $d['enfoque'] === 'pierna_gluteo' && $zona === 'inf' => 2.5,
                $d['enfoque'] === 'tren_superior' && $zona === 'sup' => 2.5,
                default => 0,
            };
            $prioridad[] = [$papel, $i - $bonus];
        }
        // Extras del enfoque si queda tiempo
        $extras = match ($d['enfoque']) {
            'pierna_gluteo' => ['gluteo', 'hip'],
            'tren_superior' => ['laterales', 'biceps', 'triceps'],
            default => [],
        };
        // ...solo en sesiones que ya trabajan esa zona (nada de curls el día de pierna)
        $zonaExtra = $d['enfoque'] === 'pierna_gluteo' ? 'inf' : 'sup';
        $tocaZona = (bool) array_filter($papeles, fn ($p) => self::PAPELES[$p][1] === $zonaExtra);
        foreach ($tocaZona ? $extras : [] as $j => $papel) {
            $prioridad[] = [$papel, 6.5 + $j];
        }
        if (\in_array($d['objetivo'], ['perdida_peso', 'cuidar_alimentacion'], true)) {
            $prioridad[] = ['cardio', 9];
        }
        usort($prioridad, fn ($a, $b) => $a[1] <=> $b[1]);

        $presupuesto = ($d['minutos'] - 10) * 60; // menos calentamiento
        $usados = [];
        $elegidos = [];
        $segundos = 0;
        foreach ($prioridad as [$papel]) {
            if (\count($elegidos) >= 9) {
                break;
            }
            [$ejercicio, $papelReal] = $this->buscarEjercicio($catalogo, $papel, $nivel, $d, $usados);
            if (!$ejercicio) {
                continue;
            }
            $dosis = $this->dosis(self::PAPELES[$papelReal][0], $ejercicio->getNombre(), $esquema, $d['lugar']);
            $coste = $dosis[2] === 0 ? $dosis[1] * 60 + 60 : $dosis[0] * ($dosis[2] + 40) + 60;
            // Siempre al menos 4 ejercicios; después, solo si cabe en su tiempo
            if (\count($elegidos) >= 4 && $segundos + $coste > $presupuesto) {
                continue;
            }
            $usados[$ejercicio->getId()] = true;
            $elegidos[] = [$ejercicio, $papelReal, ...$dosis];
            $segundos += $coste;
        }

        // Orden lógico de la sesión: compuestos, aislamiento, core y cardio al final
        $peso = ['c' => 0, 'a' => 1, 'core' => 2, 'cardio' => 3];
        usort($elegidos, fn ($a, $b) => $peso[self::PAPELES[$a[1]][0]] <=> $peso[self::PAPELES[$b[1]][0]]);

        return [array_map(fn ($e) => [$e[0], $e[2], $e[3], $e[4], $e[5]], $elegidos), $segundos];
    }

    /** @return array{?Ejercicio, ?string} ejercicio y el papel que cubre (puede ser un sustituto) */
    private function buscarEjercicio(array $catalogo, string $papel, int $nivel, array $d, array $usados, int $profundidad = 0): array
    {
        $col = ['gym' => 2, 'casa' => 3, 'mancuernas' => 4][$d['lugar']];
        $opciones = self::PAPELES[$papel][$col];
        if ($opciones !== null) {
            // Primero el de su nivel; si no existe o no le conviene, el más cercano por debajo y luego por encima
            foreach (array_unique([$nivel, max(0, $nivel - 1), 0, min(2, $nivel + 1), 2]) as $i) {
                $e = $catalogo[$this->normalizar($opciones[$i])] ?? null;
                if ($e && !isset($usados[$e->getId()]) && !$this->evitar($e->getNombre(), $d['molestias'])) {
                    return [$e, $papel];
                }
            }
        }
        if ($profundidad < 2) {
            foreach (self::SUSTITUTOS[$papel] ?? [] as $otro) {
                $r = $this->buscarEjercicio($catalogo, $otro, $nivel, $d, $usados, $profundidad + 1);
                if ($r[0]) {
                    return $r;
                }
            }
        }

        return [null, null];
    }

    private function evitar(string $nombre, array $molestias): bool
    {
        $n = $this->normalizar($nombre);
        foreach ($molestias as $m) {
            if (preg_match(self::EVITAR[$m], $n)) {
                return true;
            }
        }

        return false;
    }

    /** Series, repeticiones y descanso base según objetivo y nivel */
    private function esquema(string $objetivo, int $nivel): array
    {
        $esquema = match ($objetivo) {
            'ganancia_muscular' => ['c' => [4, 8, 120], 'a' => [3, 12, 75]],
            'rendimiento' => ['c' => [4, 6, 150], 'a' => [3, 10, 90]],
            'perdida_peso', 'cuidar_alimentacion' => ['c' => [3, 12, 60], 'a' => [3, 15, 45]],
            default => ['c' => [3, 10, 90], 'a' => [3, 12, 60]],
        };
        if ($nivel === 0) {
            // Principiante: máximo 3 series y un poco más de repeticiones para aprender la técnica
            $esquema['c'] = [3, max(10, $esquema['c'][1]), $esquema['c'][2]];
        }

        return $esquema;
    }

    /** @return array{int,int,int,?string} series, repeticiones (segundos o minutos), descanso, nota */
    private function dosis(string $tipo, string $nombre, array $esquema, string $lugar): array
    {
        $porTiempo = (bool) preg_match('/plancha|hold|jumping|mountain|burpee|squat jumps/i', $nombre);
        if ($tipo === 'cardio') {
            return $lugar === 'gym'
                ? [1, 12, 0, '12 minutos a ritmo moderado para terminar']
                : [3, 40, 30, '40 segundos por serie'];
        }
        if ($tipo === 'core') {
            return $porTiempo ? [3, 30, 45, '30 segundos por serie'] : [3, 12, 45, null];
        }
        [$series, $reps, $descanso] = $esquema[$tipo];
        if ($porTiempo) {
            return [$series, 30, $descanso, '30 segundos por serie'];
        }
        // Sin material se compensa la falta de carga con más repeticiones
        if ($lugar === 'casa' && preg_match('/peso corporal|flexiones|puente|superman|zancadas|fondos|patada|elevacion de talones/i', $nombre)) {
            $reps = max($reps, 15);
        }

        return [$series, $reps, $descanso, preg_match('/zancada|bulgara|una pierna|step-up|unilateral|mancuerna$|concentrado|patada/i', $nombre) ? 'Por lado' : null];
    }

    private function normalizar(string $s): string
    {
        return strtr(mb_strtolower(trim($s)), ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n']);
    }
}
