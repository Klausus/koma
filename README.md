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
| [`spec/data/lang-aliases-0.1.json`](spec/data/lang-aliases-0.1.json) | Tabla normativa de alias de idioma (`es-LA` → `es-419`, `jp` → `ja`...) |
| [`examples/minimal/`](examples/minimal/koma.json) | Mínimo: una página con viñetas |
| [`examples/chapter/`](examples/chapter/koma.json) | Capítulo suelto de una obra en curso |
| [`examples/webtoon/`](examples/webtoon/koma.json) | Episodio de webtoon (manhwa) en tira vertical: tramos, episodio y temporada, coreano original + traducción |
| [`examples/manga-rtl/`](examples/manga-rtl/koma.json) | Tomo 3 de un manga de derecha a izquierda: índice de capítulos, viñetas rect/elipse/polígono, doble página, japonés original rotulado + dos ediciones `es-ES` (1995 y 2005) + fansub `es-419` + inglés automático |

## Estado

Borrador 0.1. Siguientes pasos previstos:

1. Validador (esquemas + reglas semánticas de la spec §7) y batería de pruebas.
2. Librería de referencia en TypeScript: lectura del CBZ, validación y geometría.
3. Importadores ACBF → Koma y Divina → Koma.
4. Editor web con detección automática de viñetas.
5. Lector web/escritorio/móvil y plugin de KOReader.

## Contribuir

Lee [`CONTRIBUTING.md`](CONTRIBUTING.md). Todo cambio en el formato se propone primero en un issue, y llega en un solo pull request con la especificación, el esquema y los ejemplos.

## Licencia

- Texto de la especificación y la documentación: [CC BY 4.0](LICENSE-CC-BY-4.0).
- Esquemas, datos, ejemplos y código: [MIT](LICENSE-MIT) o [Apache-2.0](LICENSE-APACHE), a tu elección.
- Detalles en [`LICENSE.md`](LICENSE.md).
- Implementar el formato (leer o escribir archivos Koma) es libre y no requiere ninguna licencia.
