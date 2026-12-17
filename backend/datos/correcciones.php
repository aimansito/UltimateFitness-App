<?php

/**
 * Correcciones de datos que aplica `php bin/console app:reparar-datos`.
 * Todas se buscan por contenido (no por id), así que sirven igual en local y en producción,
 * y solo cambian lo que está mal: se pueden aplicar las veces que haga falta.
 */

return [

    /*
     * Palabras que en español siempre llevan tilde (o eñe) y aparecen escritas sin ella en el catálogo.
     * Se cambian como palabra completa y respetando mayúsculas: "Maquina" → "Máquina".
     * Además, las palabras terminadas en -cion / -sion / -xion (singular) llevan siempre tilde.
     * No se incluyen palabras ambiguas (esta/está, practica/práctica, publica/pública, limite/límite…).
     */
    'palabras' => [
        // Anatomía y ejercicios
        'abdomenes' => 'abdómenes', 'biceps' => 'bíceps', 'triceps' => 'tríceps', 'cuadriceps' => 'cuádriceps',
        'gluteo' => 'glúteo', 'gluteos' => 'glúteos', 'soleo' => 'sóleo', 'musculo' => 'músculo', 'musculos' => 'músculos',
        'muneca' => 'muñeca', 'munecas' => 'muñecas', 'menton' => 'mentón', 'torax' => 'tórax', 'toracica' => 'torácica',
        'toracicas' => 'torácicas', 'toracico' => 'torácico', 'escapulas' => 'escápulas', 'escapula' => 'escápula',
        'maquina' => 'máquina', 'maquinas' => 'máquinas', 'jalon' => 'jalón', 'tiron' => 'tirón', 'cajon' => 'cajón',
        'pajaros' => 'pájaros', 'frances' => 'francés', 'bulgara' => 'búlgara', 'bulgaras' => 'búlgaras', 'patron' => 'patrón',
        'angulo' => 'ángulo', 'angulos' => 'ángulos', 'ergometro' => 'ergómetro', 'aisla' => 'aísla', 'aislan' => 'aíslan',
        'enfasis' => 'énfasis', 'tecnica' => 'técnica', 'tecnicas' => 'técnicas', 'tecnico' => 'técnico', 'tecnicos' => 'técnicos',
        'basico' => 'básico', 'basica' => 'básica', 'basicos' => 'básicos', 'basicas' => 'básicas',
        'clasico' => 'clásico', 'clasica' => 'clásica', 'clasicos' => 'clásicos', 'clasicas' => 'clásicas',
        'isometrico' => 'isométrico', 'isometrica' => 'isométrica', 'isometricos' => 'isométricos',
        'dinamico' => 'dinámico', 'dinamica' => 'dinámica', 'dinamicos' => 'dinámicos', 'dinamicas' => 'dinámicas',
        'estatico' => 'estático', 'estatica' => 'estática', 'estaticos' => 'estáticos', 'aerobico' => 'aeróbico',
        'aerobica' => 'aeróbica', 'anaerobico' => 'anaeróbico', 'pliometrico' => 'pliométrico', 'balistico' => 'balístico',
        'ritmico' => 'rítmico', 'tipico' => 'típico', 'tipica' => 'típica', 'fisico' => 'físico', 'fisica' => 'física',
        'especifica' => 'específica', 'especifico' => 'específico', 'elastica' => 'elástica', 'elasticas' => 'elásticas',
        'elastico' => 'elástico', 'minima' => 'mínima', 'minimo' => 'mínimo', 'maximo' => 'máximo', 'maxima' => 'máxima',
        'maximos' => 'máximos', 'ultimo' => 'último', 'ultima' => 'última', 'ultimos' => 'últimos', 'ultimas' => 'últimas',
        'util' => 'útil', 'utiles' => 'útiles', 'facil' => 'fácil', 'faciles' => 'fáciles', 'dificil' => 'difícil',
        'debil' => 'débil', 'rapido' => 'rápido', 'rapida' => 'rápida', 'rapidos' => 'rápidos', 'rapidas' => 'rápidas',
        'metodo' => 'método', 'metodos' => 'métodos',
        'detras' => 'detrás', 'despues' => 'después', 'tambien' => 'también', 'ademas' => 'además', 'aqui' => 'aquí',
        'segun' => 'según', 'mas' => 'más', 'anadir' => 'añadir', 'anade' => 'añade', 'anadiendo' => 'añadiendo',
        'anadido' => 'añadido', 'anadida' => 'añadida', 'pequeno' => 'pequeño', 'pequena' => 'pequeña',
        'pequenos' => 'pequeños', 'pequenas' => 'pequeñas', 'dia' => 'día', 'dias' => 'días', 'miercoles' => 'miércoles',
        'sabado' => 'sábado', 'manana' => 'mañana', 'region' => 'región',
        // Nutrición
        'proteina' => 'proteína', 'proteinas' => 'proteínas', 'caloria' => 'caloría', 'calorias' => 'calorías',
        'energia' => 'energía', 'azucar' => 'azúcar', 'azucares' => 'azúcares', 'platano' => 'plátano', 'platanos' => 'plátanos',
        'limon' => 'limón', 'jamon' => 'jamón', 'atun' => 'atún', 'salmon' => 'salmón', 'melon' => 'melón', 'cafe' => 'café',
        'brocoli' => 'brócoli', 'calabacin' => 'calabacín', 'champinon' => 'champiñón', 'champinones' => 'champiñones',
        'arandanos' => 'arándanos', 'maiz' => 'maíz', 'cuscus' => 'cuscús', 'kefir' => 'kéfir', 'requeson' => 'requesón',
        'curcuma' => 'cúrcuma', 'oregano' => 'orégano', 'pimenton' => 'pimentón', 'seitan' => 'seitán', 'rucula' => 'rúcula',
        'esparragos' => 'espárragos', 'judias' => 'judías', 'sandia' => 'sandía', 'pina' => 'piña', 'lacteo' => 'lácteo',
        'lacteos' => 'lácteos',
    ],

    /*
     * Alimentos con valores que no seguían el criterio del catálogo (por 100 g, carnes en crudo)
     * o con nombres poco claros. nombre actual => [nombre, kcal, proteínas, hidratos, grasas]
     */
    'alimentos' => [
        'Pechuga de pollo' => ['Pechuga de pollo', 120, 22.5, 0, 2.6],
        'Pechuga de pavo' => ['Pechuga de pavo', 110, 24.0, 0, 1.5],
        'Lomo de cerdo' => ['Lomo de cerdo', 143, 21.0, 0, 6.5],
        'Huevo' => ['Huevo', 143, 12.6, 0.7, 9.5],
        'Mejillones' => ['Mejillones cocidos', 172, 23.8, 7.4, 4.5],
        'Cacahuetes Tostados' => ['Cacahuetes tostados', 585, 24.4, 21.3, 49.7],
        'Leche desnatada' => ['Leche desnatada', 34, 3.4, 4.9, 0.1],
        'Leche Semidesnatada' => ['Leche semidesnatada', 46, 3.3, 4.8, 1.6],
        'Leche Entera' => ['Leche entera', 61, 3.2, 4.8, 3.3],
        'Tomate' => ['Tomate', 18, 0.9, 3.9, 0.2],
        'Lechuga' => ['Lechuga', 15, 1.4, 2.9, 0.2],
        'Zanahoria' => ['Zanahoria', 41, 0.9, 9.6, 0.2],
        'Pimiento rojo' => ['Pimiento rojo', 31, 1.0, 6.0, 0.3],
        'Calabacín' => ['Calabacín', 17, 1.2, 3.1, 0.3],
        'Fresas' => ['Fresas', 32, 0.7, 7.7, 0.3],
        'Naranja' => ['Naranja', 47, 0.9, 11.8, 0.1],
        'Plátano' => ['Plátano', 89, 1.1, 22.8, 0.3],
        'Manzana' => ['Manzana', 52, 0.3, 13.8, 0.2],
        'Arándanos' => ['Arándanos', 57, 0.7, 14.5, 0.3],
        'Claras de Huevo' => ['Claras de huevo', 52, 10.9, 0.7, 0.2],
        'Lentejas Cocidas' => ['Lentejas cocidas', 116, 9.0, 20.1, 0.4],
        'Garbanzos Cocidos' => ['Garbanzos cocidos', 164, 8.9, 27.4, 2.6],
        'Yogur Griego Light' => ['Yogur griego light', 59, 10.2, 3.6, 0.4],
        'Brócoli' => ['Brócoli', 34, 2.8, 6.6, 0.4],
        'Espinacas' => ['Espinacas', 23, 2.9, 3.6, 0.4],
        'Cebolla' => ['Cebolla', 40, 1.1, 9.3, 0.1],
        'Champiñones' => ['Champiñones', 22, 3.1, 3.3, 0.3],
        'Almendras' => ['Almendras', 579, 21.2, 21.6, 49.9],
        'Nueces' => ['Nueces', 654, 15.2, 13.7, 65.2],
        'Anacardos' => ['Anacardos', 553, 18.2, 30.2, 43.9],
    ],

    /*
     * Platos de ejemplo cuyos ingredientes no correspondían con el nombre (o que no tenían ninguno).
     * Se reponen solo si el plato no tiene ingredientes o tiene como mucho la mitad de los de la receta.
     * nombre del plato => [alimento => gramos]
     */
    'recetas' => [
        'Avena con plátano' => ['Avena' => 60, 'Plátano' => 120, 'Leche semidesnatada' => 200],
        'Tostadas integrales con aguacate y huevo' => ['Pan Integral' => 80, 'Aguacate' => 60, 'Huevo' => 60, 'Aceite de Oliva' => 3],
        'Bol de avena con frutas y miel' => ['Avena' => 60, 'Leche desnatada' => 200, 'Plátano' => 80, 'Fresas' => 80, 'Miel' => 10],
        'Yogur griego con frutos secos' => ['Yogur griego light' => 200, 'Almendras' => 10, 'Nueces' => 10],
        'Fruta variada (manzana y naranja)' => ['Manzana' => 150, 'Naranja' => 150],
        'Ensalada de pollo y quinoa' => ['Quinoa' => 60, 'Pechuga de pollo' => 130, 'Tomate' => 100, 'Lechuga' => 50, 'Aceite de Oliva' => 8],
        'Bowl de salmón y arroz integral' => ['Salmón' => 130, 'Arroz integral' => 70, 'Brócoli' => 100, 'Aceite de Oliva' => 5],
        'Merluza al horno con verduras' => ['Merluza' => 200, 'Brócoli' => 150, 'Zanahoria' => 80, 'Aceite de Oliva' => 8],
        'Tortilla francesa con ensalada' => ['Huevo' => 120, 'Lechuga' => 80, 'Tomate' => 100, 'Aceite de Oliva' => 8],
        'Smoothie post-entreno de plátano y whey' => ['Leche desnatada' => 250, 'Plátano' => 120, 'Proteína whey vainilla' => 30],
        'Requesón con miel y nueces' => ['Requesón light' => 200, 'Miel' => 15, 'Nueces' => 15],
        'Wrap integral de pollo y verduras' => ['Tortilla de trigo integral' => 60, 'Pechuga de pollo' => 120, 'Pimiento rojo' => 50, 'Lechuga' => 30, 'Tomate' => 50, 'Aceite de Oliva' => 5],
        'Ensalada de garbanzos y atún' => ['Garbanzos cocidos' => 200, 'Atún en Agua' => 80, 'Tomate' => 100, 'Pimiento rojo' => 60, 'Aceite de Oliva' => 8],
        // Platos de ejemplo de un entrenador que se guardaron sin ingredientes: se completan según su descripción
        'Desayuno Campeón Hugo' => ['Avena' => 60, 'Huevo' => 110, 'Plátano' => 100, 'Leche semidesnatada' => 150],
        'Media Mañana Proteica' => ['Proteína whey vainilla' => 30, 'Leche desnatada' => 250, 'Nueces' => 15],
        'Almuerzo Pollo y Arroz' => ['Pechuga de pollo' => 180, 'Arroz blanco' => 100, 'Pimiento rojo' => 60, 'Cebolla' => 50, 'Aceite de Oliva' => 8],
        'Merienda Yogur' => ['Yogur griego light' => 250, 'Arándanos' => 80, 'Nueces' => 10],
        'Cena Pescado' => ['Merluza' => 250, 'Patata Cocida' => 150, 'Judías verdes' => 150, 'Aceite de Oliva' => 8],
        'Post-Entreno' => ['Proteína whey vainilla' => 35, 'Plátano' => 120, 'Tortitas de Arroz' => 25],
    ],
];
