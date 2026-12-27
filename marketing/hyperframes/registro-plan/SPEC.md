# Registro → plan gratis (tutorial vertical)

1080×1920, 30 fps, 44,4 s. Para TikTok / Reels / Shorts.

**Idea:** "Tu rutina y tu dieta, gratis, con solo registrarte. Da el paso ultimate." Tutorial con la
app real: registro → regalo de bienvenida → formulario (ya relleno con lo del registro) → plan.
Sin la cara de nadie: la marca es el logo y el monigote musculoso de los posts, con comida alrededor.

## Material

- `assets/grabaciones/registro.mp4`, `bienvenida.mp4`, `plan.mp4`: pantalla del móvil 390×844 @3x,
  grabadas con `marketing/contenido/lib/grabar-registro.mjs` (cuenta de prueba local; el registro se
  simula, no se crea cuenta ni se envía correo). Marcas de cada gesto en `*.marcas.json`.
- Persona ficticia: Alex Martín, 24 años, 78 kg, 178 cm, ganar músculo.
- Iconos de comida: los de la app (lucide-react), en línea.

## Escenas (tiempo del vídeo)

| Tramo | Inicio | Duración | Qué se ve | Texto |
|---|---|---|---|---|
| gancho | 0 | 4,0 | Monigote, 7 piezas de comida girando, sello 100 % gratis | Regalo de bienvenida · Tu rutina y tu dieta, *gratis* · con solo *registrarte* |
| paso1 | 4,0 | 9,18 | Registro: nombre y email, datos físicos, objetivo, "cuenta creada" | Regístrate gratis |
| paso2 | 13,18 | 6,8 | Iniciar sesión, "Accediendo", regalo de bienvenida, toque en Crear | Abre tu regalo |
| paso3 | 19,98 | 9,7 | Formulario ya relleno, entreno y alimentación, "Creando tu plan" | Cuéntale cómo eres |
| paso4 | 29,68 | 8,72 | Calorías, macros (punch-in 1,1), rutina día a día | Tu plan, listo |
| cierre | 38,4 | 6,0 | Logo, monigote con comida | Da el paso *ultimate* · Regístrate gratis · @ultimatefitness.utf |

El móvil (`compositions/movil.html`) va de 3,6 a 38,4; sus clips van en tiempo local (inicio − 3,6).
La espera de la generación del plan (≈ 30 s en local) se corta.

## Números

- Titulares Anton 88 px (pasos), 124 px (gancho), 150 px (cierre). Subtítulos Inter 700 42 px.
- Etiqueta "Paso N": Audiowide 30 px, dorado `#cc941a`.
- Entradas de texto: blur 8→0 en 0,18 s `expo.out`; salidas 0,15 s `power2.in`.
- Móvil: 600×1316 en (240, 596). Entrada y +280→0 en 0,55 s `expo.out`; salida escala 0,92 + fundido 0,36 s.

## Sonido

Sin sonido de momento. La voz en off se graba aparte (ElevenLabs) con el texto de `voz.txt`, y se
coloca como `<audio id="voz">` en `index.html` cuando esté.
