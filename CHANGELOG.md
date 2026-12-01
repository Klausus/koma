# Registro de cambios

Cambios en la especificación, los esquemas y los datos de Koma. Mientras la versión sea 0.x, cualquier cambio puede romper la compatibilidad.

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]

### Herramientas

- Validador de referencia `koma-validate` (`validator/`): esquemas + reglas S1–S26 sobre CBZ, carpetas o `koma.json`, con manifiesto y traducciones externos.
- Batería de conformidad (`tests/conformance/`) y vectores de comportamiento (`tests/vectors/`) para cualquier implementación.
- Integración continua con GitHub Actions.
- Ejemplo con imágenes reales `examples/peppercarrot-ep01` (Pepper&Carrot, CC BY 4.0) y su generador `tools/peppercarrot/build_example.py`.
- Ejemplo de tira vertical `examples/peppercarrot-ep01-webtoon` (obra derivada), con desbordamiento real, y su generador `tools/peppercarrot/build_webtoon.py`.
- `koma-validate` lee los CBZ bajo demanda (lector ZIP propio, con ZIP64): ya no los carga enteros en memoria ni tiene el límite de 2 GiB. El tamaño de cada imagen se lee de su principio, también en entradas comprimidas. Con un CBZ de 476 MB: de 1,5 GB de memoria a 76 MB. `--fix` escribe la copia corregida entrada a entrada.
- `koma-validate --fix` (y `--dry-run`): corrige BOM, etiquetas de idioma (S19) y decimales (S17) con ediciones puntuales, sin reformatear. Un CBZ nunca se modifica: se genera `<nombre>.fixed.cbz`.

### Especificación

- **Datos de catálogo (D26)**, todos opcionales: `metadata.synopsis`, `metadata.series.synopsis` y `contents[].synopsis` (por idioma); `metadata.creators` (nombre por idioma o escritura y roles); `metadata.categories` (tipo de obra: tradición y formato); `metadata.genres` (vocabulario común con `other`); `metadata.tags` (etiquetas libres por idioma). En los ficheros de traducción, `synopsis`, `seriesSynopsis` y `contentsSynopsis`. Vocabularios normativos en `spec/data/vocabulary-0.1.json`, con etiquetas en español e inglés; solo crecen. `ComicInfo.xml` pasa a ser una copia derivada de `koma.json`.

- Selección de traducción (§6.3) precisada: tabla normativa de respaldo regional `spec/data/lang-fallback-0.1.json` (de Unicode CLDR 49), forma de comparación con la escritura implícita (`zh-TW` → `zh-Hant-TW`) y algoritmo en dos pasadas. Vectores en `tests/vectors/selection.json`.
- S18 resuelve las entidades XML de `ComicInfo.xml` (`Pepper&amp;Carrot`) antes de comparar.
- `style.background` admite `"none"`: texto pintado directamente sobre la imagen, sin tapar el original (onomatopeyas; equivale a `transparent="true"` de ACBF).
- `source.tool` con `type: "original"` indica el OCR que transcribió el texto de la imagen (p. ej. Mokuro).
- Apéndice B: importadores de Divina (con Guided Navigation), Mokuro y PDF descritos según su implementación en koma-js.
- **`koma.pack` (§2.5)**: los recursos de las extensiones van en un ZIP sin comprimir dentro del CBZ, o en `<nombre>.koma.pack` junto a él, para que los lectores clásicos no los muestren como páginas. Regla S24.
- **Primera extensión oficial, `depth` (§10.1)**: mapa de profundidad por página (`pages[].depth`, PNG gris dentro de `koma.pack`) para el efecto de paralaje. El lector deja quietos los bordes de las viñetas, las calles y los textos; si no conoce la extensión, la página se ve plana. Reglas S25 y S26. `extensions` admite `depth` además de los valores `x-`.
- §2.4: cómo leer los nombres de las entradas del ZIP. Los escritores usan UTF-8 con su marca; sin la marca, UTF-8 si los bytes lo son y, si no, CP437. Con ello, un manifiesto externo encuentra las imágenes de CBZ antiguos con nombres acentuados. `koma-validate` los leía como Latin-1, lo que no coincidía con koma-js.
- S9 compara las etiquetas de idioma en forma canónica: `es-la` en el manifiesto y `es-LA` en el fichero ya no son un error (solo el aviso S19).

### 0.1 (borrador inicial): 2026-11-29

Primera versión del perfil core.

**Contenedor**
- Archivo `.cbz` con `koma.json` en la raíz.
- Ficheros de traducción en `koma/`.
- Manifiesto y paquetes de traducción externos junto al CBZ (sidecar).

**Estructura**
- `metadata`:
  - `series` y `unit`, con los tipos `volume`, `chapter`, `issue`, `episode`, `season`, `oneshot` y `special`;
  - `title`, `readingDirection` y `layout` (`paged` o `scrolled`).
- `contents`: índice de capítulos, episodios y secciones, con rangos de `id` de página.

**Páginas y regiones**
- Páginas con `width`/`height`, `side` y `spread`.
- Viñetas y regiones de texto con formas `rect`, `ellipse` y `polygon`, en coordenadas normalizadas.
- Tipos de región de texto (`kind`) como vocabulario abierto.

**Traducciones**
- Varias traducciones por idioma, cada una con su `id`.
- `lettering: image | text`.
- Procedencia (`source`): original, humana o automática, con autoría, editorial, edición y fecha.

**Idiomas**
- Etiquetas BCP 47 en forma canónica.
- Tabla normativa de alias en `spec/data/lang-aliases-0.1.json` (`es-LA`→`es-419`, `en-UK`→`en-GB`, `jp`→`ja`...).
- Selección de traducción con herencia regional de CLDR.

**Tira vertical (webtoon)**
- Las páginas son tramos que el lector muestra pegados.
- Desbordamiento de viñetas entre tramos desde la página ancla.

**Comportamiento y validación**
- Lectores de nivel 1 (navegación) y nivel 2 (texto).
- Reglas semánticas S1–S23.
- Esquemas JSON (draft 2020-12) del manifiesto y de los ficheros de traducción.
- Ejemplos: mínimo, capítulo suelto, tomo de manga con 5 traducciones y episodio de webtoon.
