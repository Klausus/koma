# Koma

Formato abierto para narrativa gráfica digital (cómic, manga, manhwa, manhua y webtoon) **compatible con CBZ**. Un archivo Koma es un `.cbz` normal con un `koma.json` dentro:

- **en cualquier lector de CBZ** se ve como siempre;
- **en un lector Koma** añade:
  - qué es el archivo dentro de la obra (tomo, capítulo...) y su índice de capítulos;
  - lectura viñeta a viñeta, con viñetas rectangulares, elípticas o poligonales;
  - varias traducciones por idioma (editoriales, ediciones, fansubs, variantes regionales);
  - dirección de lectura (de derecha a izquierda en manga), dobles páginas y tira vertical continua (webtoon).

```
mi-tomo.cbz
├── ComicInfo.xml          ← metadatos clásicos (opcional, recomendado)
├── koma.json              ← estructura: tomo/capítulos, páginas, viñetas, regiones de texto
├── koma/
│   ├── ja.json            ← una traducción por fichero
│   ├── es-ES-2005.json
│   └── es-419-faro.json
├── 001.jpg
└── ...
```

## Principios

- **CBZ válido siempre.** Los extras solo existen para los lectores que los entienden.
- **Solo datos en JSON.** Nada de XML, CSS, HTML ni JavaScript. El lector hace la magia.
- **Coordenadas normalizadas (0–1)** e **`id` estables** en todo.
- **El esquema manda.** Nada existe si no está especificado. Cada función define su degradación.
- **Una sola forma de hacer cada cosa.** Por ejemplo, los textos siempre van en ficheros de traducción.
- **El perfil core cabe en un plugin de KOReader en Lua.**

## Contenido

| Ruta | Qué es |
|---|---|
| [`docs/PROYECTO.md`](docs/PROYECTO.md) | **Visión, análisis y plan**: estado del arte, análisis de ACBF y Divina, qué adoptamos y qué evitamos, decisiones, arquitectura, hoja de ruta, riesgos |
| [`spec/koma-0.1.md`](spec/koma-0.1.md) | Especificación del perfil core (borrador) |
| [`schema/koma-0.1.schema.json`](schema/koma-0.1.schema.json) | JSON Schema del manifiesto `koma.json` |
| [`schema/koma-translation-0.1.schema.json`](schema/koma-translation-0.1.schema.json) | JSON Schema de los ficheros de traducción |
| [`validator/`](validator/) | Validador de referencia `koma-validate` (esquemas + reglas S1–S23 sobre CBZ, carpetas o `koma.json`) |
| [`tests/`](tests/) | Batería de conformidad y vectores de comportamiento, comunes a todas las implementaciones |
| [`spec/data/lang-aliases-0.1.json`](spec/data/lang-aliases-0.1.json) | Tabla normativa de alias de idioma (`es-LA` → `es-419`, `jp` → `ja`...) |
| [`spec/data/lang-fallback-0.1.json`](spec/data/lang-fallback-0.1.json) | Tabla normativa de respaldo regional para elegir traducción (`es-MX` → `es-419` → `es`), de Unicode CLDR 49 |
| [`examples/minimal/`](examples/minimal/koma.json) | Mínimo: una página con viñetas |
| [`examples/chapter/`](examples/chapter/koma.json) | Capítulo suelto de una obra en curso |
| [`examples/peppercarrot-ep01/`](examples/peppercarrot-ep01/) | **Con imágenes reales**: episodio 1 de *Pepper&Carrot* (David Revoy, CC BY 4.0), con bocadillos y onomatopeyas sacados de los SVG del proyecto, el inglés rotulado en la imagen y español, francés y japonés como traducciones. Se genera con [`tools/peppercarrot/`](tools/peppercarrot/) |
| [`examples/peppercarrot-ep01-webtoon/`](examples/peppercarrot-ep01-webtoon/) | **Con imágenes reales**: el mismo episodio en tira vertical (8 tramos), con un **desbordamiento real** de viñeta entre tramos y los mismos ficheros de traducción que la versión por páginas |
| [`examples/webtoon/`](examples/webtoon/koma.json) | Episodio de webtoon (manhwa) en tira vertical: tramos, episodio y temporada, coreano original + traducción |
| [`examples/manga-rtl/`](examples/manga-rtl/koma.json) | Tomo 3 de un manga de derecha a izquierda: índice de capítulos, viñetas rect/elipse/polígono, doble página, japonés original rotulado + dos ediciones `es-ES` (1995 y 2005) + fansub `es-419` + inglés automático |

## Ecosistema

| Repositorio | Qué es | Estado |
|---|---|---|
| **[Klausus/koma](https://github.com/Klausus/koma)** (este) | Especificación, esquemas, ejemplos, pruebas de conformidad y validador de referencia | Borrador 0.1 |
| Klausus/koma-js | Librería TypeScript para aplicaciones e importadores (ACBF, Divina, ComicInfo.xml, Mokuro, carpetas de imágenes, CBZ y CBR sin `koma.json` de cómic, manga y webtoon) | 0.1.0 en desarrollo (lectura); importadores pendientes |
| Klausus/koma-studio | Editor web | Por crear |
| Klausus/koma-reader | Lector web, escritorio y móvil | Por crear |
| Klausus/koma-koplugin | Plugin de KOReader | Por crear |

## Estado

Borrador 0.1. Siguientes pasos (detalle en [`docs/PROYECTO.md`](docs/PROYECTO.md), §12):

1. Validador de referencia, pruebas de conformidad y vectores de comportamiento, en este repositorio.
2. Importadores en `koma-js` (la lectura ya está hecha).
3. Editor web (`koma-studio`).
4. Lector (`koma-reader`) y plugin de KOReader (`koma-koplugin`).

## Contribuir

Lee [`CONTRIBUTING.md`](CONTRIBUTING.md). Todo cambio en el formato se propone primero en un issue, y llega en un solo pull request con la especificación, el esquema y los ejemplos.

## Licencia

- Texto de la especificación y la documentación: [CC BY 4.0](LICENSE-CC-BY-4.0).
- Esquemas, datos, ejemplos y código: [MIT](LICENSE-MIT) o [Apache-2.0](LICENSE-APACHE), a tu elección.
- Detalles en [`LICENSE.md`](LICENSE.md).
- Implementar el formato (leer o escribir archivos Koma) es libre y no requiere ninguna licencia.
