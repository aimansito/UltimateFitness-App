# Vídeos y audios fuera del repo

Los vídeos, audios y renders de marketing **no están en git**: viven en `C:\ultimate-fitness-media`,
con la misma estructura de carpetas que aquí. Estas carpetas del repo son *junctions* (enlaces) a esa ubicación,
así que los scripts (`montar.mjs`, `preparar.mjs`, Remotion…) funcionan igual que antes:

| En el repo | Contenido |
| --- | --- |
| `marketing/clips` | clips propios (p. ej. `copy.mp4`) |
| `marketing/pierna` | clips de pierna y `piernaoriginal.mp4` |
| `marketing/rutinas/fuentes` | `fullbody.mp4`, `fullbody-corto.mp4` |
| `marketing/video-cambio/fuentes` | `video1.mp4`, locución, fotos antes/después |
| `marketing/*/fuentes` | audios de ElevenLabs |
| `marketing/*/build`, `marketing/*/salida`, `marketing/remotion/public` | intermedios y renders |
| `marketing/contenido/para-publicar/videos` | vídeos finales listos para subir |

## En otro ordenador

Copia `C:\ultimate-fitness-media` y vuelve a crear los enlaces (CMD, desde la raíz del repo):

```
mklink /J marketing\clips C:\ultimate-fitness-media\marketing\clips
```

(uno por cada carpeta de la tabla). Si no existen, los scripts que generan renders crean las carpetas de nuevo.
