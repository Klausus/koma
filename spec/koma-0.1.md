# Koma 0.1: especificación del perfil core

- **Estado:** borrador de trabajo. Puede cambiar sin aviso mientras la versión sea 0.x.
- **Fecha:** 2026-11-29
- **Esquemas:**
  - [`schema/koma-0.1.schema.json`](../schema/koma-0.1.schema.json): manifiesto `koma.json`.
  - [`schema/koma-translation-0.1.schema.json`](../schema/koma-translation-0.1.schema.json): ficheros de traducción.
- **Ejemplos:** [`examples/`](../examples/)
- **Repositorio:** https://github.com/Klausus/koma
- **URL de los esquemas:** `https://klausus.github.io/koma/schema/<fichero>`
- **Licencia:** este texto, [CC BY 4.0](../LICENSE-CC-BY-4.0). Esquemas, datos y ejemplos, MIT o Apache-2.0 (ver [`LICENSE.md`](../LICENSE.md)).

> **Koma** (コマ) significa "viñeta" en japonés.

Las palabras **DEBE**, **NO DEBE**, **DEBERÍA**, **NO DEBERÍA** y **PUEDE** tienen el sentido de RFC 2119 (MUST, MUST NOT, SHOULD, SHOULD NOT, MAY).

---

## 1. Objetivo y principios

Koma cubre la narrativa gráfica en todas sus tradiciones: cómic occidental, manga (Japón), manhwa (Corea), manhua (China, Taiwán, Hong Kong) y webtoon (tira vertical continua). Añade a un CBZ normal la información que un lector necesita para:

- saber **qué es el archivo dentro de la obra** (un tomo, un capítulo...) y **qué capítulos contiene**;
- leer **viñeta a viñeta** en el orden correcto, con viñetas de cualquier forma;
- mostrar los **textos** en **varios idiomas y varias traducciones por idioma** (editoriales, ediciones, fansubs, variantes regionales), sabiendo cuál está rotulada en la imagen y cuáles hay que pintar;
- respetar la **dirección de lectura** (de derecha a izquierda en manga), las **dobles páginas** y la **tira vertical continua** (webtoon).

Principios que no se negocian:

1. **Un archivo Koma es un CBZ válido.** Cualquier lector de CBZ lo abre y muestra las páginas. Los extras solo se activan en lectores que entienden Koma.
2. **Solo datos.** Todo es JSON. No contiene XML, CSS, HTML, JavaScript ni código de ningún tipo. Es el lector quien decide cómo pintar.
3. **Coordenadas normalizadas** (0–1), nunca en píxeles absolutos.
4. **Todo elemento tiene un `id` estable.**
5. **El esquema es la fuente de verdad.** Si algo no está en este documento o en los esquemas, no existe. Las herramientas no pueden escribir campos que no estén especificados, salvo con el prefijo `x-` (§8.3).
6. **Toda función tiene definida su degradación** para los lectores que no la soportan.
7. **Una sola forma de hacer cada cosa.** Por ejemplo, los textos siempre van en ficheros de traducción; nunca dentro del manifiesto.
8. **El perfil core se puede implementar con un parser de JSON y aritmética de rectángulos.** Es la condición para que exista un plugin de KOReader en Lua.

Fuera del alcance de 0.1: capas o overlays, variantes de color/B&N, notas y glosario, transiciones, audio y ramificaciones. Están en la hoja de ruta (Apéndice A).

---

## 2. Contenedor

### 2.1 El archivo

```
mi-tomo.cbz
├── ComicInfo.xml          ← opcional, recomendado
├── koma.json              ← manifiesto: estructura, páginas, viñetas, regiones de texto
├── koma/
│   ├── ja.json            ← una traducción por fichero
│   ├── es-ES-2005.json
│   └── es-419-faro.json
├── koma.pack              ← opcional: recursos de las extensiones (§2.5)
├── 001.jpg
├── 002.jpg
└── ...
```

- Es un archivo ZIP con extensión **`.cbz`**. **NO DEBE** usarse otra extensión.
- Las páginas son imágenes JPEG, PNG o WebP. Así cualquier lector de CBZ puede mostrarlas.
- El manifiesto se llama **`koma.json`** y está en la **raíz** del ZIP.
- Los ficheros de traducción **DEBERÍAN** ir en la carpeta `koma/`. Su ruta exacta la da `translations[].href`.
- Todos los JSON van en UTF-8 sin BOM.
- Puede incluir `ComicInfo.xml` (recomendado), para los lectores que no conocen Koma. Si los dos traen el mismo dato, **manda `koma.json`** (§4.2), y quien escribe el CBZ **DEBERÍA** mantener `ComicInfo.xml` coherente con él.
- Las imágenes **DEBERÍAN** guardarse sin recomprimir (método *stored*), porque ya están comprimidas. Así el lector puede leer cualquier página directamente.
- `koma.json` **DEBERÍA** ser la primera entrada del ZIP. Esto facilita la lectura en streaming.

### 2.2 Compatibilidad con lectores de CBZ

Los lectores clásicos muestran las imágenes **en orden alfabético por nombre**. Por eso:

- el orden de `pages` **DEBERÍA** coincidir con el orden natural de los nombres de archivo (001.jpg, 002.jpg...). El validador avisa si no coincide;
- el archivo **NO DEBERÍA** contener imágenes que no sean páginas. Un lector clásico las mostraría como páginas. Las imágenes de las extensiones van en `koma.pack` (§2.5). Los ficheros JSON no les afectan.

### 2.3 Ficheros externos (sidecar)

Se pueden añadir datos Koma a un CBZ existente sin volver a empaquetarlo:

```
Mi tomo.cbz
Mi tomo.koma.json             ← manifiesto externo
Mi tomo.koma.fansub-x.json    ← paquete de traducción externo
Mi tomo.koma.pack             ← recursos de extensiones externos (§2.5)
```

- **Manifiesto externo:** `<nombre>.koma.json`, en la misma carpeta que el CBZ.
  - Las rutas que contiene (`image`, `href`) se resuelven **dentro del CBZ**.
  - Si también hay un manifiesto dentro del CBZ, **el externo tiene prioridad**.
- **Paquete de traducción externo:** `<nombre>.koma.<lo-que-sea>.json`. Es un fichero de traducción normal (§5).
  - El lector lo añade a la lista de traducciones como `lettering: "text"`, después de las del manifiesto.
  - Si su `id` coincide con el de una traducción interna, el paquete externo la sustituye.
  - Así se distribuye una traducción sin redistribuir las imágenes, como los subtítulos de una película.

### 2.4 Rutas

Las rutas (`image`, `href`) son relativas a la raíz del ZIP:

- usan `/` como separador y distinguen mayúsculas de minúsculas;
- **NO DEBEN** empezar por `/`, contener segmentos `.` o `..`, contener `\`, ni ser URLs (`https:`, `file:`...);
- deben apuntar a un archivo que exista en el ZIP.

Los nombres de las entradas del ZIP se comparan ya decodificados:

- Los escritores **DEBEN** guardarlos en UTF-8 y activar la marca de UTF-8 del ZIP (bit 11 de los flags).
- Al leer una entrada sin esa marca, se toma como UTF-8 si sus bytes son UTF-8 válido (muchas herramientas no activan la marca) y, si no, como CP437, la codificación original de ZIP. Así un manifiesto externo (§2.3) encuentra las imágenes de CBZ antiguos con nombres como `Capítulo 1/01.png`.

### 2.5 Recursos de las extensiones (`koma.pack`)

Algunas extensiones necesitan imágenes que no son páginas, como los mapas de profundidad (§10.1). Si estuvieran sueltas en el ZIP, un lector clásico las mostraría como páginas (§2.2). Por eso van en **`koma.pack`**, un ZIP dentro del CBZ:

- Está en la raíz del CBZ y se llama exactamente `koma.pack`. Los lectores clásicos lo ignoran porque no es una imagen.
- **DEBE** guardarse sin comprimir (método *stored*). Así el lector lo lee directamente por desplazamiento, sin extraerlo.
- Sus entradas **DEBERÍAN** guardarse también sin comprimir, porque son imágenes ya comprimidas.
- Las rutas que apuntan dentro del pack siguen las reglas de §2.4, relativas a la raíz del pack. Cada campo que apunta al pack lo dice expresamente (por ejemplo, `pages[].depth`).
- Solo contiene recursos. Un `koma.json` o un `koma.pack` dentro del pack no tienen ningún efecto.
- **Pack externo:** `<nombre>.koma.pack`, junto al CBZ (§2.3). Si existe, las rutas se buscan primero en él y después en el `koma.pack` interno. Así se pueden añadir recursos a un CBZ sin volver a empaquetarlo.
- Un lector que no usa ninguna extensión puede ignorar el pack.

---

## 3. Sistema de coordenadas

- Cada coordenada se refiere a la **imagen de su página**. `(0, 0)` es la esquina superior izquierda y `(1, 1)` la inferior derecha.
- Única excepción: en la tira vertical (`layout: "scrolled"`), las coordenadas verticales pueden pasar de 1 para que una viñeta continúe en los tramos siguientes (§6.5.1).
- `x` y los anchos se miden en proporción al **ancho** de la imagen. `y` y las alturas, en proporción a su **alto**.
- Como las coordenadas no dependen de la resolución, siguen siendo válidas si la imagen se reescala o se recomprime.
- Las coordenadas **DEBERÍAN** escribirse con un máximo de 4 decimales. En una página de 2000 px eso son 0,2 px de precisión, y mantiene pequeño el manifiesto.
- `width` y `height` de la página son informativos: permiten conocer la proporción antes de decodificar la imagen. Para pintar, el lector **DEBE** usar el tamaño real de la imagen decodificada.

### 3.1 Formas

| `type` | Campos | Uso típico |
|---|---|---|
| `rect` | `x`, `y` (esquina superior izquierda), `w`, `h` | La mayoría de viñetas |
| `ellipse` | `cx`, `cy` (centro), `rx`, `ry` (semiejes) | Viñetas circulares, bocadillos |
| `polygon` | `points`: lista de `[x, y]`, mínimo 3 puntos, en orden | Viñetas inclinadas, bocadillos irregulares |

El polígono se cierra solo (el último punto se une con el primero) y **NO DEBERÍA** cruzarse consigo mismo.

### 3.2 Rectángulo contenedor (bounding box)

Todo lector **DEBE** saber calcular el rectángulo que contiene cada forma. Es la degradación mínima de cualquier forma:

- `rect`: el propio rectángulo.
- `ellipse`: `x = cx − rx`, `y = cy − ry`, `w = 2·rx`, `h = 2·ry`.
- `polygon`: mínimo y máximo de las `x` y de las `y` de sus puntos.

En todos los casos se recorta a [0, 1]. Excepción: un lector que soporte el desbordamiento de la tira vertical (§6.5.1) no recorta por abajo.

Este recorte es también la **degradación** del desbordamiento: un lector que no lo soporte muestra la parte de la viñeta que cae en su página, y nada se rompe.

---

## 4. Manifiesto (`koma.json`)

### 4.1 Raíz

| Campo | Obligatorio | Descripción |
|---|---|---|
| `koma` | sí | Versión de la especificación. En este documento, `"0.1"`. |
| `id` | recomendado | Identificador estable de **esta publicación** (URN UUID, ISBN...). |
| `extensions` | no | Extensiones que usa el archivo (§8.2): `depth` (§10.1) o privadas con `x-`. |
| `metadata` | no | Identidad y presentación (§4.2). |
| `contents` | no | Índice de capítulos y secciones (§4.3). |
| `translations` | no* | Traducciones disponibles (§4.4). *Obligatorio si alguna página tiene `texts`. |
| `pages` | sí | Páginas en orden de lectura (§4.5). |

### 4.2 `metadata`

| Campo | Valores | Por defecto | Descripción |
|---|---|---|---|
| `series` | objeto | — | La obra a la que pertenece este archivo (ver abajo). |
| `unit` | objeto | — | Qué es este archivo dentro de la obra (ver abajo). |
| `title` | `{ "idioma": "texto" }` | — | Título propio de esta publicación (de un tomo o capítulo), si lo tiene. |
| `readingDirection` | `ltr`, `rtl` | `ltr` | Sentido del paso de página y del emparejado de dobles páginas. |
| `layout` | `paged`, `scrolled` | `paged` | `scrolled` = tira vertical continua (webtoon). Las páginas son tramos consecutivos de la tira (§6.5). |
| `synopsis` | `{ "idioma": "texto" }` | — | Sinopsis de esta publicación (el texto de su contraportada). |
| `creators` | lista | — | Autoría, en el orden en que se acredita (ver abajo). |
| `categories` | lista | — | Qué tipo de obra es (ver abajo). |
| `genres` | lista | — | Géneros, de un vocabulario común (ver abajo). |
| `tags` | `{ "idioma": ["texto", …] }` | — | Etiquetas libres por idioma: subgéneros, temas o lo que el vocabulario de géneros no recoge. |

**`series`**

| Campo | Descripción |
|---|---|
| `id` | Identificador estable de la **obra**: el mismo en todos sus tomos y capítulos, y en todas sus ediciones. Permite agrupar archivos y conservar preferencias (por ejemplo, la traducción elegida) por obra. |
| `title` | `{ "idioma": "texto" }` |
| `synopsis` | `{ "idioma": "texto" }`: sinopsis de la obra. |

**`unit`**

| Campo | Descripción |
|---|---|
| `type` | `volume` (tomo), `chapter` (capítulo suelto), `issue` (grapa o número de cómic occidental), `episode` (episodio de webtoon), `season` (temporada de webtoon completa), `oneshot` (historia autoconclusiva), `special`. Vocabulario abierto: valores propios con `x-`. |
| `number` | Número como **texto**: `"3"`, `"12.5"`, `"0"`, `"Extra"`. |
| `volume` | Solo para `type: "chapter"`: tomo al que pertenece, si ya se conoce. En obras que salen por entregas puede faltar. |
| `season` | Solo para `type: "episode"`: temporada a la que pertenece, si la obra se organiza en temporadas. |

`readingDirection` **no cambia el orden de las viñetas**. Ese orden siempre es explícito (§4.6).

**Datos de catálogo** (`synopsis`, `creators`, `categories`, `genres`, `tags`). Todos son opcionales. Sirven para que un lector o una biblioteca muestren y busquen la obra. Los vocabularios de roles, categorías y géneros, con su etiqueta en varios idiomas para mostrarlos, están en [`spec/data/vocabulary-0.1.json`](data/vocabulary-0.1.json). Las versiones futuras solo añaden valores; nunca los quitan ni cambian su significado. Los valores propios llevan el prefijo `x-`. Un lector **DEBERÍA** mostrar como "otro" los valores que no conoce.

- **`creators`**: cada entrada tiene `name` (`{ "idioma": "texto" }`, que admite escrituras: `{ "ja": "尾田栄一郎", "ja-Latn": "Eiichiro Oda" }`; con `und` si no se sabe) y `roles`. Roles:
  - autoría: `story-and-art` (guion y dibujo, autor íntegro), `story` (guion), `art` (dibujo);
  - acabado: `pencils`, `inks`, `colors`, `letters`, `cover`;
  - otros: `assistant`, `editor`, `original-work` (autor de la obra adaptada, por ejemplo una novela) y `other`.

  Quien traduce no va aquí: está en la procedencia de cada traducción (`source.by`, §5).
- **`categories`**: tipo de obra, en dos ejes que se combinan. Tradición: `comic`, `american`, `european` (BD, fumetti…), `manga`, `manhwa`, `manhua`. Formato: `graphic-novel`, `webtoon`, `webcomic`, `4koma`, `strip` (tira de prensa), `doujinshi` (autoedición). Además, `other`. Ejemplo: un manhwa en tira vertical es `["manhwa", "webtoon"]`. No sustituye a `layout`: `layout` dice cómo se muestra; `categories`, qué es.
- **`genres`**: `action`, `adventure`, `biography`, `comedy`, `crime`, `drama`, `fantasy`, `gourmet`, `historical`, `horror`, `isekai`, `martial-arts`, `mecha`, `medical`, `music`, `mystery`, `non-fiction`, `psychological`, `romance`, `school-life`, `science-fiction`, `slice-of-life`, `sports`, `superhero`, `supernatural`, `thriller`, `war`, `western` y `other`. Lo que no esté en la lista va en `tags` (o como valor propio `x-`).
- **Sinopsis**: de la obra (`series.synopsis`), de esta publicación (`metadata.synopsis`) y de cada entrada del índice (`contents[].synopsis`, §4.3). Cada traducción puede traer las suyas (§5).

**Relación con `ComicInfo.xml`:**

- Si `koma.json` no trae `readingDirection` y `ComicInfo.xml` tiene `<Manga>YesAndRightToLeft</Manga>`, el lector **DEBERÍA** usar `rtl`.
- Si `koma.json` no trae `unit` ni `series`, el lector **PUEDE** deducirlos de `<Series>`, `<Volume>` y `<Number>`.
- Si los dos ficheros traen el mismo dato, manda `koma.json`. El validador avisa si se contradicen.
- Al importar, los datos de catálogo de `ComicInfo.xml` pasan a Koma: `Writer` → `story`, `Penciller` → `art` (los dos en la misma persona → `story-and-art`), `Inker`, `Colorist`, `Letterer`, `CoverArtist`, `Editor`; `Summary` → `synopsis`; `Genre` y `Tags` → `genres`, `categories` o `tags` según estén o no en el vocabulario (reconocido en español e inglés); `Manga` `Yes` o `YesAndRightToLeft` → `categories: ["manga"]`.
- Quien escribe el CBZ **DEBERÍA** generar o actualizar `ComicInfo.xml` a partir de `koma.json`: `Title`, `Series`, `Volume`/`Number`, `Summary`, autoría por roles (`Writer`, `Penciller`, `Inker`, `Colorist`, `Letterer`, `CoverArtist`, `Editor`), `Translator`, `Genre`, `Tags`, `LanguageISO`, `Manga` y `Pages` (portada, dobles páginas, capítulos). Así los lectores que no conocen Koma muestran los mismos datos.

### 4.3 `contents`

Índice de la publicación. Cada entrada es un rango de páginas:

| Campo | Obligatorio | Descripción |
|---|---|---|
| `id` | sí | Identificador **estable entre archivos**: el capítulo 13 tiene el mismo `id` en su CBZ suelto y en el tomo que lo recopila. Junto con `series.id`, permite al lector reconocer que es el mismo capítulo. |
| `type` | sí | `cover`, `chapter`, `episode`, `extra`, `preface`, `afterword`, `credits`, `toc`, `preview`, `ad`, `other`, o valor propio con `x-`. |
| `number` | no | Número como texto (`"12"`, `"12.5"`). |
| `title` | no | `{ "idioma": "texto" }`. Cada traducción puede dar el suyo (§5). |
| `synopsis` | no | `{ "idioma": "texto" }`: sinopsis de esta entrada (capítulo, episodio…). Cada traducción puede dar la suya (§5). |
| `start` | sí | `id` de la primera página (incluida). |
| `end` | sí | `id` de la última página (incluida). |

- Los rangos se expresan con **`id` de página, no con números de página**. Así no se rompen al insertar o quitar páginas.
- Las entradas van en orden y **no se solapan**.
- **Pueden quedar huecos**: portadillas, anuncios o créditos no tienen por qué estar en el índice.
- En un archivo con `unit.type: "chapter"`, `contents` es opcional: el archivo entero es el capítulo.

### 4.4 `translations`

Una **traducción** es un conjunto completo de textos con una sola procedencia: el original, la edición de una editorial, una reedición, un fansub, una traducción automática... Puede haber **varias traducciones del mismo idioma**.

#### 4.4.1 Etiquetas de idioma

El idioma se indica con una etiqueta BCP 47: un idioma y, opcionalmente, una región o una escritura.

| Etiqueta | Significado |
|---|---|
| `es` | Español sin región concreta. Se usa cuando la traducción no distingue variante. |
| `es-ES` | Español de España |
| `es-419` | Español de Latinoamérica en general (419 es el código ONU de la región) |
| `es-MX`, `es-AR`, `es-US`... | Español de un país concreto |
| `en`, `en-GB`, `en-US` | Inglés genérico, británico, estadounidense |
| `pt-BR`, `pt-PT` | Portugués de Brasil, de Portugal |
| `zh-Hans`, `zh-Hant` | Chino simplificado, tradicional |
| `ja`, `ko` | Japonés, coreano |

- **La primera subetiqueta es siempre el idioma** y la segunda, la región o la escritura. Por eso `pt-br` es portugués de Brasil y nunca bretón: el bretón sería `br` o `br-FR`, con `br` en primera posición.
- Las etiquetas no distinguen mayúsculas, pero la **forma canónica** es:
  - idioma en minúsculas: `es`;
  - región en mayúsculas: `MX`, `BR`, o `419` si es numérica;
  - escritura con la inicial en mayúscula: `Hant`.

  Ejemplos: `pt-br`, `PT-BR` y `pt-Br` → `pt-BR`; `es-mx` → `es-MX`; `zh-hant-tw` → `zh-Hant-TW`.
- Los lectores normalizan las mayúsculas siempre, antes de aplicar los alias (§4.4.2). Los editores e importadores **DEBEN** escribir la forma canónica.

#### 4.4.2 Alias de errores comunes

Hay errores muy extendidos en internet que el esquema no puede rechazar, porque son sintácticamente válidos. Por ejemplo, `es-LA` significaría "español de **Laos**".

Para que todas las implementaciones los traten igual, la tabla normativa de alias está en [`spec/data/lang-aliases-0.1.json`](data/lang-aliases-0.1.json):

| Escrito | Se interpreta como | Motivo |
|---|---|---|
| `es-LA` | `es-419` | `LA` es Laos. Se usa por error para "Latinoamérica". |
| `en-UK` | `en-GB` | `UK` no es un código de país; el Reino Unido es `GB`. |
| `jp`, `cn`, `ua`, `vn`, `gr`, `dk`, `cz` (como idioma) | `ja`, `zh`, `uk`, `vi`, `el`, `da`, `cs` | Son códigos de **país**, no de idioma, y no corresponden a ningún idioma. |

- El alias de idioma se aplica también con región: `jp-JP` → `ja-JP`.
- Las comparaciones no distinguen mayúsculas: `es-la`, `ES-LA` y `es-LA` son el mismo alias.

Reglas:

- **Lectores:** **DEBEN** aplicar los alias al leer cualquier etiqueta: en `translations`, en los ficheros de traducción, en los paquetes externos, en `localizedText` y en las preferencias del usuario.
- **Validador:** un alias es un **aviso**, no un error (S19). El validador **DEBERÍA** ofrecer corregirlo automáticamente.
- **Editores e importadores:** **DEBEN** escribir siempre la forma canónica.
- **Códigos válidos pero sospechosos** (`kr` es kanuri pero suele querer decir coreano; `se` es sami pero suele querer decir sueco; `br` es bretón pero suele querer decir portugués de Brasil):
  - **no** tienen alias, porque podrían ser correctos;
  - el validador avisa (S20), pero solo si aparecen **sueltos** (`br`). Con región (`br-FR`) se entiende que el autor sabe lo que escribe;
  - en posición de región no son sospechosos: en `pt-BR`, `BR` es Brasil.

#### 4.4.3 Entradas de `translations`

Cada entrada del manifiesto es un índice ligero. El contenido y la procedencia completa están en su fichero (§5).

| Campo | Obligatorio | Descripción |
|---|---|---|
| `id` | sí | Identificador de la traducción (`es-ES-2005`, `es-419-fansub-x`). |
| `lang` | sí | Etiqueta BCP 47. |
| `lettering` | sí | **`image`**: es la traducción que está rotulada en las imágenes de página. **`text`**: el lector tiene que pintar sus textos sobre la imagen. |
| `label` | recomendado | Nombre para el selector: `"Editorial X (1995)"`, `"Editorial X, reedición (2005)"`, `"Fansub Y"`. |
| `href` | sí si `lettering: "text"` | Ruta del fichero de traducción. |

Reglas:

- **Como mucho una** traducción tiene `lettering: "image"`. Las imágenes solo pueden mostrar una.
- **El orden del array es el orden de preferencia** entre traducciones del mismo idioma. La primera es la recomendada.
- La traducción `image` **DEBERÍA** tener también fichero (`href`). Aunque no se pinte, su texto sirve para buscar, para leer en voz alta, para accesibilidad y como base de la traducción automática. Esta idea viene del atributo `show="False"` de ACBF.

### 4.5 `pages`

| Campo | Obligatorio | Descripción |
|---|---|---|
| `id` | sí | Identificador único. |
| `image` | sí | Ruta de la imagen en el ZIP (§2.4). |
| `width`, `height` | sí | Tamaño en píxeles de la imagen original (informativo, §3). |
| `side` | no | `left`, `right` o `center`: posición forzada en modo doble página. |
| `spread` | no | `true` si la imagen ya contiene dos páginas enfrentadas. |
| `panels` | no | Viñetas **en orden de lectura** (§4.6). |
| `texts` | no | Regiones de texto **en orden de lectura** de la página (§4.7). |
| `depth` | no | Extensión `depth`: ruta del mapa de profundidad dentro de `koma.pack` (§10.1). |

### 4.6 `panels`

| Campo | Obligatorio | Descripción |
|---|---|---|
| `id` | sí | Identificador único. |
| `shape` | sí | Forma (§3.1). |

El **orden del array es el orden de lectura**. En manga, el editor guarda las viñetas de derecha a izquierda. El lector no reordena nada.

Las viñetas pueden solaparse, y no hace falta que cubran toda la página.

### 4.7 `texts`

Cada entrada es una **región** de texto: bocadillo, cartela, onomatopeya, cartel... El manifiesto solo guarda **dónde está y qué es**. **Lo que dice** está en cada fichero de traducción, con el `id` de la región como clave.

| Campo | Obligatorio | Descripción |
|---|---|---|
| `id` | sí | Identificador único. Clave en los ficheros de traducción. |
| `kind` | sí | Tipo semántico (ver abajo). |
| `shape` | sí | Zona que ocupa el texto (§3.1). Es también la zona que se tapa al pintar otra traducción. |
| `panel` | no | `id` de la viñeta (de la misma página) a la que pertenece. |
| `rotation` | no | Giro del texto en grados, sentido horario. |
| `style` | no | Pistas para pintar (ver abajo). |

El **orden del array es el orden de lectura** de los textos en la página: el que se usa para la lectura en voz alta y la navegación accesible.

**`kind`** es un vocabulario abierto. Valores definidos:

| Valor | Significado |
|---|---|
| `speech` | Diálogo |
| `thought` | Pensamiento |
| `shout` | Grito |
| `whisper` | Susurro |
| `caption` | Cartela |
| `narration` | Narrador |
| `sfx` | Onomatopeya |
| `sign` | Texto del escenario (carteles, pantallas...) |
| `other` | Otro |

Para valores propios se usa el prefijo `x-` (`x-telepathy`). Los lectores **DEBEN** tratar los valores que no conocen como `other`.

**`style`** no es CSS. Solo da pistas:

| Campo | Por defecto | Descripción |
|---|---|---|
| `background` | `#FFFFFF` | Color con el que se rellena la forma antes de pintar el texto, para tapar el rotulado original. `"none"`: no se rellena y el texto se pinta directamente sobre la imagen (onomatopeyas, texto sobre el dibujo). |
| `color` | `#000000` | Color del texto. |

Tipografía, tamaño, ajuste de líneas y alineación **los decide el lector**, a partir de `kind` y `writingMode`.

Con `background: "none"` el rotulado original sigue visible debajo. El lector **PUEDE** añadir un contorno o un halo de otro color para que el texto se lea sobre el dibujo.

---

## 5. Ficheros de traducción

Cada traducción vive en su propio fichero JSON. El fichero es **autodescriptivo**: tiene sentido por sí solo, y por eso también vale como paquete externo (§2.3).

```json
{
  "koma": "0.1",
  "id": "es-ES-2005",
  "lang": "es-ES",
  "label": "Editorial Ejemplo, reedición (2005)",
  "source": { "type": "human", "from": "ja", "publisher": "Editorial Ejemplo", "edition": "Reedición", "date": "2005" },
  "seriesTitle": "El faro de noche",
  "contents": { "ch-012": "La tormenta" },
  "texts": { "p1-t1": "Aquella noche, la luz del faro se apagó.", "p1-t2": "¿Hay alguien ahí?" }
}
```

| Campo | Obligatorio | Descripción |
|---|---|---|
| `koma` | sí | Versión. |
| `id`, `lang` | sí | Iguales a los de su entrada en `translations`. |
| `label` | no | Igual que en `translations`. Para paquetes externos, es el nombre que se muestra. |
| `writingMode` | no | `horizontal-tb` (por defecto) o `vertical-rl`. Modo para pintar esta traducción. |
| `source` | recomendado | Procedencia (ver abajo). |
| `title` | no | Título de la publicación en esta traducción. Sustituye a `metadata.title`. |
| `seriesTitle` | no | Título de la obra en esta traducción. Sustituye a `metadata.series.title`. |
| `contents` | no | `id` de entrada del índice → título en esta traducción. Sustituye a `contents[].title`. |
| `synopsis` | no | Sinopsis de la publicación en esta traducción. Sustituye a `metadata.synopsis`. |
| `seriesSynopsis` | no | Sinopsis de la obra en esta traducción. Sustituye a `metadata.series.synopsis`. |
| `contentsSynopsis` | no | `id` de entrada del índice → sinopsis en esta traducción. Sustituye a `contents[].synopsis`. |
| `texts` | sí | `id` de región de texto → texto plano. Los saltos de línea se escriben `\n`. |

Así dos traducciones al mismo idioma pueden titular (y resumir) distinto la obra y los capítulos, como suele pasar entre ediciones.

**`source`**

| Campo | Descripción |
|---|---|
| `type` | `original` (textos de creación), `human` (traducción humana), `machine` (traducción automática). |
| `from` | **`id` de la traducción** de partida (no un idioma). Así queda claro si se tradujo del japonés original o de la edición española de 2005. Obligatorio si `type = machine`. |
| `by` | Persona o equipo (traductor, fansub). |
| `publisher` | Editorial. |
| `edition` | Edición: `"Primera edición"`, `"Reedición kanzenban"`... |
| `date` | `AAAA`, `AAAA-MM` o `AAAA-MM-DD`. |
| `tool` | Herramienta automática y versión. Con `type: "machine"` (obligatorio), el motor de traducción automática. Con `type: "original"`, el OCR que transcribió el texto de la imagen (`"mokuro 0.2.5"`): el texto puede tener errores. |

Una traducción **puede no cubrir todas las regiones**. Es habitual, por ejemplo, que una edición antigua deje las onomatopeyas sin traducir. Las regiones que faltan se tratan según §6.3.

---

## 6. Comportamiento del lector

### 6.1 Niveles de soporte

| Nivel | El lector DEBE... |
|---|---|
| **1. Navegación** | Respetar el orden de `pages`, `readingDirection`, `side` y `spread`. Mostrar `contents` como índice si existe. Ofrecer lectura viñeta a viñeta usando, como mínimo, el rectángulo contenedor de cada viñeta. |
| **2. Texto** | Además: permitir elegir traducción y pintar los textos de las traducciones con `lettering: "text"` (§6.3). |

Un plugin de KOReader puede limitarse al nivel 1 y aun así es un lector Koma válido.

Un lector **solo carga los ficheros de traducción que necesita**: el de la traducción activa y, si hace falta, el de la traducción de respaldo.

### 6.2 Lectura viñeta a viñeta

- La secuencia de una página es su `panels` en orden. Una página sin `panels` es un único paso que muestra la página completa.
- Para cada viñeta, el lector encuadra **como mínimo** su rectángulo contenedor. **PUEDE**:
  - añadir margen;
  - oscurecer o difuminar lo que queda fuera de la forma real (máscara con elipse o polígono).
- Al terminar la última viñeta, el lector pasa a la página siguiente según `readingDirection`.
- En `layout: "scrolled"` la lectura viñeta a viñeta es opcional. Si se ofrece, consiste en desplazamientos de una viñeta a la siguiente.

### 6.3 Selección de traducción y pintado de texto

**Selección:**

La selección usa la tabla normativa [`spec/data/lang-fallback-0.1.json`](data/lang-fallback-0.1.json), derivada de Unicode CLDR 49. Todas las implementaciones **DEBEN** usar esa tabla tal cual, y no su propia copia de CLDR, para que todas elijan la misma traducción. Los casos de prueba están en [`tests/vectors/selection.json`](../tests/vectors/selection.json).

*Definiciones:*

- **Forma de comparación** de una etiqueta:
  1. se pasa a su forma canónica (§4.4.1 y §4.4.2);
  2. si la etiqueta resultante aparece en `scripts`, se sustituye por su valor. Así se hace explícita la escritura que implica: `zh-TW` → `zh-Hant-TW`, `zh` → `zh-Hans`.

  Cuando se comparan etiquetas, siempre se comparan sus formas de comparación.
- **Cadena de respaldo** de una etiqueta `T`: la lista que empieza en `T` y continúa así:
  - si `T` aparece en `parents` con un valor, el siguiente es ese valor;
  - si aparece con `null`, la cadena termina;
  - si no aparece, el siguiente es `T` sin su última subetiqueta;
  - la cadena termina tras la subetiqueta de idioma.

  Ejemplos:
  - `es-MX` → `es-419` → `es`;
  - `en-DE` → `en-150` → `en-001` → `en`;
  - `en-CA` → `en`;
  - `pt-AO` → `pt-PT` → `pt`;
  - `zh-Hant-MO` → `zh-Hant-HK` → `zh-Hant` (y termina: el chino tradicional no hereda del simplificado).

*Algoritmo:*

1. Si el usuario ya eligió una traducción para esta obra (`series.id`) y existe, se usa esa.
2. Si no, **primera pasada**: para cada idioma preferido del usuario, en orden, con `P` su forma de comparación:
   1. **Cadena de respaldo:** para cada etiqueta de la cadena de `P`, en orden, gana la primera traducción de `translations` cuya etiqueta sea igual.
   2. **Mismo idioma y escritura, otra región:** gana la primera traducción con el mismo idioma que `P` y la misma escritura (o ninguna en ambas). Por ejemplo, un usuario que pide `es-MX` y solo encuentra `es-ES` prefiere eso antes que otro idioma.
3. **Segunda pasada**, solo si la primera no eligió nada: para cada idioma preferido, en orden, gana la primera traducción con el mismo idioma aunque tenga **otra escritura** (`zh-Hant` ↔ `zh-Hans`). Va en una pasada aparte para respetar el orden del usuario: quien pide `zh-Hant, en` recibe inglés antes que chino simplificado.
4. Si nada coincide, se usa la traducción `image`, o se muestran las imágenes tal cual si no hay ninguna.
5. El lector **DEBERÍA** permitir cambiar de traducción en cualquier momento, mostrando `label`, `lang` y `source`.

**Pintado:**

- Si la traducción activa tiene `lettering: "image"`, el lector muestra las imágenes tal cual.
- Si tiene `lettering: "text"`, para cada región de `texts`:
  - **si la traducción tiene texto para ella**:
    1. rellena la forma con `style.background` (salvo si es `"none"`);
    2. pinta el texto dentro de la forma, ajustando el tamaño para que no se salga, con su `writingMode` y `rotation`.
  - **si no tiene texto**: la región se deja como está, y se ve el rotulado original.

**Traducción automática (opcional):**

- Un lector con traducción automática **PUEDE** generar una traducción que no existe en el archivo.
- Debe partir de la mejor disponible: `original` > `human` > `machine`, sin encadenar traducciones automáticas si puede evitarlo.
- Si guarda el resultado, **DEBE** hacerlo como un fichero de traducción más (dentro del CBZ o como paquete externo), con `source.type: "machine"`, `from` (id de la traducción de partida) y `tool`.

### 6.4 Doble página

- En modo doble página el lector empareja páginas consecutivas. Con `rtl`, la primera de cada par va a la **derecha**.
- `side` fuerza la posición de una página. `center` la muestra sola.
- Una página con `spread: true` ocupa ella sola las dos posiciones.
- En modo de una sola página, el lector **PUEDE** mostrar una `spread` girada, ajustada al ancho o recorrida por mitades. Las viñetas siguen funcionando porque sus coordenadas se refieren a la imagen completa.

### 6.5 Tira vertical (webtoon)

Con `layout: "scrolled"`:

- Las páginas son **tramos consecutivos de una misma tira**. Los webtoons se publican troceados en varias imágenes porque una sola sería demasiado alta.
- El lector los muestra **pegados**, sin márgenes ni separación, escalados al mismo ancho. El desplazamiento es continuo, siempre de arriba abajo.
- No se aplican `side`, `spread` ni el emparejado de dobles páginas. `readingDirection` no afecta al desplazamiento, pero sigue indicando el sentido de lectura dentro de cada viñeta (útil para manhua o manga en formato vertical).
- Todos los tramos **DEBERÍAN** tener el mismo ancho en píxeles (S22).
- Los editores e importadores **DEBERÍAN** cortar los tramos en el espacio entre viñetas, para que ninguna viñeta ni región de texto quede partida entre dos imágenes. Esto también mejora la lectura en los lectores de CBZ clásicos, donde cada tramo es una página.
- La lectura viñeta a viñeta es opcional (§6.2).

#### 6.5.1 Viñetas que cruzan tramos (desbordamiento)

A veces no se puede cortar entre viñetas:

- **manifiestos externos** sobre un CBZ que ya existe, cuyas imágenes no se pueden volver a cortar;
- **viñetas más altas** que un tramo razonable;
- **escenas sin borde** ni separación entre viñetas.

Para esos casos, con `layout: "scrolled"`:

- Una forma (de viñeta o de región de texto) pertenece a la página donde **empieza**, su **página ancla**. El borde superior de la forma está dentro de esa página: `y`, `cy − ry` o la menor `y` de los puntos es menor que 1.
- Las coordenadas verticales (`y`, `h`, `cy`, `ry` y la `y` de los puntos de un polígono) **PUEDEN pasar de 1**. Se miden en **alturas de la página ancla**. `y = 1.15` significa un 15 % de la altura de la página ancla por debajo de su borde inferior, es decir, dentro del tramo siguiente.
- Las coordenadas horizontales siguen entre 0 y 1.
- El lector calcula la posición en la tira así:

  ```
  posición en la tira = inicio de la página ancla en la tira + y × altura de la página ancla
  ```

  Las dos medidas se toman con la imagen ya escalada al ancho común. Por eso, con desbordamiento, todos los tramos **DEBEN** tener el mismo ancho (S22).
- Una forma **NO DEBE** pasar del final de la tira (S7).
- La forma se lista en la página ancla, así que el orden de lectura no cambia. Las traducciones tampoco: siguen usando el `id` de la región.
- **Degradación:** un lector que no soporte el desbordamiento recorta la forma a [0, 1] en su página ancla (§3.2).

Ejemplo (tramos de 800×3200): la viñeta empieza al 80 % del tramo `s1` y acaba un 15 % de altura dentro de `s2`.

```json
{ "id": "s1-c", "shape": { "type": "rect", "x": 0.05, "y": 0.80, "w": 0.90, "h": 0.35 } }
```

### 6.6 Tolerancia

- El lector **DEBE ignorar** los campos que no conoce, incluidos los `x-*`. Así los archivos de versiones menores posteriores siguen abriéndose.
- Si `koma.json` no se puede leer, o la versión mayor no está soportada, el lector **DEBE** abrir el archivo como un CBZ normal en vez de fallar.
- Si un fichero de traducción no se puede leer, el lector **DEBE** quitarlo de la lista de traducciones y seguir funcionando.
- En un fichero de traducción, las claves de `texts` o de `contents` que no existan en el manifiesto se ignoran.

---

## 7. Reglas semánticas

Son reglas que JSON Schema no puede expresar. Un validador Koma **DEBE** comprobarlas.

| # | Regla | Nivel |
|---|---|---|
| S1 | Todos los `id` del manifiesto (páginas, viñetas, regiones de texto, entradas de `contents`, traducciones) son únicos. | error |
| S2 | `texts[].panel` apunta a una viñeta de la **misma** página. | error |
| S3 | Las claves de `texts` de cada fichero de traducción son `id` de regiones de texto del manifiesto. Las de `contents` y `contentsSynopsis`, `id` de entradas del índice. | error (aviso en paquetes externos) |
| S4 | Como mucho una traducción tiene `lettering: "image"`. | error |
| S5 | Cada `image` y cada `href` existe en el ZIP (o en el CBZ asociado, si es un manifiesto externo). | error |
| S6 | Ninguna imagen aparece en dos páginas, y ningún `href` en dos traducciones. | error |
| S7 | Límites de las formas (tolerancia 0,001). En `rect`, `x + w ≤ 1`, y lo mismo en horizontal para elipses y polígonos. En vertical: fuera de `scrolled`, `y + h ≤ 1`; en `scrolled`, la forma empieza dentro de su página ancla y no pasa del final de la tira (§6.5.1). | error |
| S8 | `source.from` apunta a otra traducción existente (no a sí misma), y las cadenas `from` no forman ciclos. | error |
| S9 | Cada fichero de traducción tiene el mismo `id` y `lang` que su entrada en `translations`. Las etiquetas se comparan en forma canónica (§4.4): `es-la` y `es-419` son la misma; que no estén en forma canónica lo avisa S19. | error |
| S10 | `contents`: `start` y `end` son páginas existentes, `start` no va después de `end`, las entradas están en orden de páginas y no se solapan. | error |
| S11 | `unit.volume` solo aparece con `unit.type: "chapter"`, y `unit.season` solo con `unit.type: "episode"`. | error |
| S12 | El orden de `pages` coincide con el orden natural de los nombres de imagen. | aviso |
| S13 | El ZIP no contiene imágenes que no estén en `pages`. | aviso |
| S14 | Los polígonos no se cruzan consigo mismos. | aviso |
| S15 | `width`/`height` coinciden con el tamaño real de la imagen, al menos en proporción (±1 %). | aviso |
| S16 | La traducción `image`, si tiene fichero, cubre todas las regiones de texto. | aviso |
| S17 | Las coordenadas tienen como mucho 4 decimales. | aviso |
| S18 | `unit` y `series` no contradicen a `ComicInfo.xml` (`Volume`, `Number`, `Series`). | aviso |
| S19 | Las etiquetas de idioma están en forma canónica: sin alias (§4.4.2) y con las mayúsculas correctas (`es-MX`, no `es-mx`). Se puede corregir automáticamente. | aviso |
| S20 | Etiqueta válida pero sospechosa: `kr`, `se` o `br` sueltos, sin región (ver §4.4.2). | aviso |
| S21 | Dos traducciones con el mismo `lang` tienen `label` distintos. Sin `label` el usuario no puede distinguirlas. | aviso |
| S22 | Con `layout: "scrolled"`, todas las páginas tienen el mismo `width`. Es aviso en general y **error** si alguna forma desborda a otro tramo (§6.5.1). | aviso / error |
| S23 | Con `layout: "scrolled"`, ninguna página usa `side` ni `spread` (se ignorarían). | aviso |
| S24 | `koma.pack` es un ZIP válido y está guardado sin comprimir dentro del CBZ (§2.5). | error |
| S25 | Si alguna página usa `depth`, `extensions` incluye `"depth"`. Cada `pages[].depth` existe en `koma.pack`. | error |
| S26 | Cada mapa de profundidad es un PNG en escala de grises con la proporción de su página (±1 %). | aviso |

---

## 8. Versiones y extensiones

### 8.1 Versiones

- `koma` tiene el formato `MAYOR.MENOR`.
- Un cambio menor solo **añade** campos opcionales. Un lector 0.1 abre un archivo 0.2 ignorando lo que no conoce.
- Mientras la versión mayor sea 0, cualquier versión puede romper la compatibilidad.

### 8.2 Extensiones

- Las funciones que no son core (overlays, notas, transiciones, audio...) se definen como **extensiones con nombre**. Cada una tiene su propia sección en la especificación, su esquema y su regla de degradación.
- Un archivo declara en `extensions` las que usa.
- Un lector que no conoce una extensión **DEBE** comportarse como si no existiera. Por eso ninguna extensión puede romper la lectura core.
- Extensiones oficiales en 0.1: `depth` (§10.1).

### 8.3 Campos privados `x-`

- Cualquier objeto admite campos que empiecen por `x-` (por ejemplo, el estado de bloqueo de una viñeta en un editor). Las extensiones privadas se declaran también con `x-` en `extensions`.
- Los lectores los ignoran.
- Cualquier otro campo que no esté en el esquema es un **error de validación**. Así una errata (`panlels`) se detecta en vez de ignorarse en silencio.

---

## 9. Seguridad

- **Ningún contenido ejecutable.** Koma no tiene ningún mecanismo para incluir scripts, y los lectores **NO DEBEN** interpretar como código ningún campo de texto.
- **Rutas:** aplicar §2.4 antes de abrir nada. Las rutas fuera del ZIP o con URL se rechazan.
- **ZIP:** los lectores **DEBERÍAN** limitar:
  - el tamaño descomprimido de cada entrada y el total;
  - la proporción de compresión (protección contra *zip bombs*);
  - el número de entradas.
- **Imágenes:** limitar las dimensiones máximas antes de decodificar, usando `width`/`height` y la cabecera de la imagen.
- **Paquetes de traducción externos:** son datos de terceros. Se validan igual que los internos, y su texto nunca se interpreta como marcado.
- **Texto:** el contenido es texto plano. Nunca se interpreta como HTML ni como marcado.

---

## 10. Extensiones

### 10.1 Profundidad (`depth`)

Cada página puede llevar un mapa de profundidad. Con él, el lector desplaza el dibujo de cada viñeta según la profundidad, al inclinar el dispositivo, al mover el puntero o en un movimiento automático (efecto de paralaje).

**En el archivo:**

- El manifiesto declara `"depth"` en `extensions`.
- Cada página que tenga mapa lo indica en **`pages[].depth`**: la ruta del mapa **dentro de `koma.pack`** (§2.5). Las páginas sin `depth` se muestran planas.
- El mapa es un **PNG en escala de grises** de 8 o 16 bits, sin alfa. Blanco es lo más cercano y negro lo más lejano. Los valores son relativos y no tienen unidades.
- Tiene la misma proporción que su página (±1 %). El tamaño es libre, porque el lector lo escala. Se **RECOMIENDAN** 768 px en el lado largo; en `layout: "scrolled"`, unos 540 px de ancho.
- La profundidad **DEBERÍA** normalizarse en cada viñeta por separado, de modo que cada viñeta use todo el rango. Los valores fuera de las viñetas no se usan.

**En el lector:**

- El efecto es opcional. El usuario **DEBE** poder desactivarlo, y el lector **DEBERÍA** desactivarlo si el sistema pide reducir el movimiento. En tinta electrónica no se aplica.
- Solo se mueve el interior de las viñetas. Quedan quietos, con una transición suave, los bordes de cada viñeta, el espacio entre viñetas y las regiones de `texts`, para que el texto se lea sin moverse. Una página sin viñetas es una sola región.
- Una viñeta nunca muestra píxeles de otra.
- **Degradación:** la página se muestra plana.

---

## Apéndice A (informativo): hoja de ruta de extensiones

| Extensión | Qué añade | Degradación |
|---|---|---|
| `variants` | Versiones alternativas de cada página por *tags* abiertos y combinables (`color: bw`, `resolution`). Generaliza el `alternate` de Divina. | Se usa la imagen base. |
| `overlays` | Imágenes superpuestas en posiciones concretas: rotulado ya maquetado por traducción (`lettering: "overlay"`), partes redibujadas, condiciones por traducción o variante. | Se ignoran. |
| `notes` | Notas, glosario y referencias enlazadas desde textos o regiones. Las notas de traductor van dentro de cada fichero de traducción. | Se ignoran. |
| `motion` | Transiciones entre viñetas (`cut`, `fade`, `slide`, `push`, `pan-zoom`), con entrada y salida separadas. Animaciones ligadas al scroll para webtoon. | Siempre `cut`. En tinta electrónica y en doble página, `cut` obligatorio. |
| `audio` | Pistas por obra, página o viñeta: ambiente en bucle o efecto puntual. | Silencio. |
| `branching` | Saltos ("elige tu aventura") por `id`, nunca por número de página. | Lectura lineal. |
| `rich-text` | Énfasis y estilos dentro de los textos, como spans con rangos (no marcado). | Texto plano. |

## Apéndice B (informativo): importadores

### ACBF → Koma

| ACBF | Koma |
|---|---|
| `<frame points="x,y ...">` (píxeles) | `panels[]` con `polygon` normalizado por el tamaño de la imagen. Se convierte a `rect` si son 4 puntos alineados con los ejes. |
| `<text-layer lang>` con `show="False"` | Traducción `lettering: "image"`, `source.type: "original"` |
| `<text-layer lang>` con `show="True"` | Traducción `lettering: "text"`. Si hay dos capas del mismo idioma, se generan dos traducciones con `id` distintos. |
| `<text-area points type>` | Una región en `texts[]` (forma y tipo) + una entrada en cada fichero de traducción. La misma zona en varias capas se fusiona en una sola región si las formas coinciden. `type` se traduce: `speech`→`speech`, `thought`→`thought`, `commentary`/`formal`→`caption`, `sign`→`sign`, `sound`→`sfx`, el resto→`x-acbf-<tipo>`. |
| `bgcolor` (heredado de página o capa) | `style.background` |
| `inverted="true"` | Se intercambian `style.color` y `style.background`. |
| `text-rotation` | `rotation` |
| `<p>` con marcado interno | Texto plano (el marcado se descarta y se avisa). |
| `<reading-direction>` (no estándar, editor 3.0) | `metadata.readingDirection` |
| `<book-title lang>` | `metadata.title` |
| `<sequence title volume>` | `metadata.series.title` y `metadata.unit` (`volume` + `number`). |
| `<author activity="Translator">` | `source.by` de la traducción correspondiente, si se puede asociar. |
| `<author activity>` (salvo Translator), `<annotation lang>`, `<genre>`, `<keywords>` | `creators` (Writer → `story`, Artist → `art`, Penciller → `pencils`, Inker → `inks`, Colorist → `colors`, Letterer → `letters`, CoverArtist → `cover`, Editor → `editor`; guion y dibujo de la misma persona → `story-and-art`), `synopsis` por idioma, `genres` (`humor` → `comedy`, `military` → `war`…; `manga` → `categories`; los que no tienen equivalente, a `tags`) y `tags`. |
| `references`, `jump`, `transition` | Se guardan para las futuras extensiones `notes`, `branching` y `motion`. En 0.1 se avisa y se descartan. |
| Imágenes en base64 dentro de `<data>` | Se extraen como archivos de página del CBZ, numerados en el orden de las páginas (`000-portada.png`...) para que el orden natural de los nombres coincida (S12). |
| `<languages>` con el mismo idioma en `show="False"` y `show="True"` | Las páginas solo tienen una capa por idioma, así que ambas apuntan al mismo texto: una sola traducción `lettering: "image"`, con aviso. |
| Zonas con el mismo `points` en varias capas | Una sola región, con el texto de cada idioma. Las zonas que solo existen en un idioma son regiones propias. |
| `<title lang>` de página | Entradas de `contents`, desde esa página hasta la anterior a la siguiente con título. La portada, si va antes, es una entrada `cover`. |
| `<coverpage>` | Página `p0`, para que el índice pueda usar el id `cover`. |
| `transparent="true"` | `style.background: "none"`. |

### Divina → Koma

| Divina | Koma |
|---|---|
| `readingOrder[]` (imágenes) | `pages[]`, con el tamaño real de cada imagen (`width`/`height` del manifiesto solo son una pista; si no coinciden, se avisa). Las páginas remotas y los recursos que no son imágenes (vídeo) no se importan. |
| `readingOrder[0]` con `rel: "cover"` | Página `p0`, para que el índice pueda usar el id `cover`. |
| `metadata.identifier` | `id` |
| `metadata.title` (texto o mapa por idioma) | `metadata.title` |
| `metadata.readingProgression: "rtl"` | `metadata.readingDirection: "rtl"` |
| `author`, `writer`, `artist`, `illustrator`, `penciler`, `inker`, `colorist`, `letterer`, `editor`, `contributor`; `description`; `subject` | `creators` (`author` sin más detalle: `story-and-art` si nadie más dibuja, `story` si alguien dibuja), `synopsis` y `genres`/`tags`. |
| `metadata.layout: "scrolled"` (o `readingProgression: "ttb"`) | `metadata.layout: "scrolled"` |
| `readingProgression: "btt"` | No existe en Koma: se avisa y se lee de izquierda a derecha. |
| `belongsTo.series` (`name`, `position`) | `metadata.series.title` y `metadata.unit.number`. Divina no dice qué es la unidad: `issue` por páginas y `episode` en tira vertical. |
| `metadata.translator` | `source.by` de la traducción rotulada en la imagen. |
| `toc` con `rel` `chapter` / `episode` / `cover` | `contents[]`, cada entrada desde su página hasta la anterior a la siguiente. Sin `rel`, el tipo y el número se deducen del título. |
| `toc` anidado (`volume` → `chapter`...) | Koma 0.1 no anida el índice: se conservan las entradas finales y se avisa. Otros `rel` (`issue`, `part`, `season`, `volume`) pasan a `x-<rel>`. |
| `properties.page: left/right/center` | `side` (solo con `layout: "paged"`, S23) |
| Documento Guided Navigation (en `links` o en `alternate` de las páginas) | Viñetas y regiones de texto. |
| `imgref` con `#xywh=percent:x,y,w,h` o `#xywh=x,y,w,h` (píxeles) | `rect` normalizado, recortado a la imagen. |
| rol `panel` | `panels[]` |
| roles `bubble` / `speechBubble` / `shoutBubble` / `thoughtBubble` / `sound` / `caption` | `texts[]` con `kind` `speech` / `speech` / `shout` / `thought` / `sfx` / `caption`. Las regiones de la viñeta se asocian a ella. |
| `text` (texto o `plain` / `ssml` + `language`) | Texto de la región en el fichero de traducción de ese idioma. El idioma de las imágenes es `lettering: "image"`; los demás, `"text"`. La misma región en varios idiomas es una sola región. |
| `text` sin `imgref` con `#xywh` | Koma necesita la forma de cada región: no se importa y se avisa. |
| `language: "jp"` | Se corrige a `ja`. |
| `description`, `character` (accesibilidad) | No se importan en 0.1 (ver Apéndice C). |
| `metadata.presentation` (salvo `continuous`) y otros `properties` del reproductor (`fit`, `clipped`, `overflow`, `viewportRatio`...) | No se usan: el lector decide cómo encajar la página. Se avisa de cuáles había. |
| `alternate` por idioma, formato o resolución; `transitionForward/Backward`; `audioref` / `videoref` | Se guardan para `variants`, `motion` y `audio`. En 0.1 se avisa y se descartan. |
| Carpeta, `.divina` o CBZ con `manifest.json` | Se reempaqueta como CBZ con solo las páginas. Si el orden natural de los nombres no es el de lectura, se renombran (`images/000-…`, S12). El `manifest.json` y los documentos Guided Navigation no se incluyen. |

### Mokuro → Koma

[Mokuro](https://github.com/kha-white/mokuro) es una herramienta de OCR de manga. Guarda en `<volumen>.mokuro`, junto a la carpeta o el CBZ del volumen, las cajas de texto de cada página y su transcripción.

| Mokuro | Koma |
|---|---|
| Carpeta o CBZ del volumen | Páginas, como en el importador de imágenes (orden natural, tamaño real, dobles páginas). Lectura `rtl` salvo que `ComicInfo.xml` indique otra cosa. |
| `title`, `title_uuid` | `metadata.series.title`, `metadata.series.id` (`urn:uuid:…`) |
| `volume`, `volume_uuid` | `metadata.title`, `id` (`urn:uuid:…`). El número de tomo se deduce del nombre (`Vol 03` → `unit` `volume` 3). |
| `pages[].img_path` | Página correspondiente. Mokuro quita la carpeta raíz duplicada al descomprimir un CBZ, así que también vale la coincidencia por final de ruta. |
| `blocks[].box` (píxeles de `img_width` × `img_height`) | Región `rect` normalizada con el tamaño de la imagen que procesó Mokuro, que puede ser otra resolución. `kind: "other"`: el OCR no distingue diálogo, cartela u onomatopeya. Las regiones siguen el orden de Mokuro: su detector las ordena para manga japonés (por zonas de la página, de derecha a izquierda); sin viñetas es aproximado. |
| `blocks[].lines` | Texto de la región, en una traducción `lettering: "image"` con `source: { "type": "original", "tool": "mokuro <versión>" }`. En japonés y chino las líneas se unen sin separador (son cortes de maquetación); en otros idiomas, con un espacio. |
| `vertical`, `font_size`, `lines_coords` | No se usan: el texto ya está rotulado en la imagen y el lector decide cómo pintarlo. |
| Páginas sin entrada en el `.mokuro` | Se importan sin textos, con aviso. |

### EPUB → Koma

Cómics y mangas en EPUB, sobre todo de diseño fijo (`rendition:layout pre-paginated`), como los que generan KCC y muchas editoriales. El EPUB solo es una entrada: el resultado es un CBZ.

| EPUB | Koma |
|---|---|
| Documentos del spine, cada uno con su imagen (`<img>` o `<svg><image>`) | `pages[]`, con la imagen copiada sin recomprimir. Si un documento trae varias imágenes, cada una es una página. Las repetidas se omiten (S6). Si el orden natural de los nombres no es el de lectura, se renumeran (S12). |
| `spine page-progression-direction="rtl"` (o `primary-writing-mode` `*-rl`, de KCC) | `metadata.readingDirection: "rtl"` |
| `page-spread-left` / `page-spread-right` / `page-spread-center` (con o sin `rendition:`) | `side` |
| Índice: `nav epub:type="toc"` (EPUB 3) o NCX (EPUB 2) | `contents[]`, desde la primera página de cada documento enlazado; tipo y número deducidos del título. Solo las entradas finales (Koma 0.1 no anida). |
| `dc:title`, `dc:language` | `metadata.title`; traducción rotulada en la imagen con ese idioma. |
| `dc:creator` con rol MARC (`opf:role` o `meta refines … property="role"`), `dc:description`, `dc:subject` | `creators` (`aut` como el `author` de Divina, `art`/`ill` → `art`, `edt` → `editor`, `clr` → `colors`, `cov` → `cover`, `ant` → `original-work`; el traductor `trl` no, va en la traducción), `synopsis` (texto plano) y `genres`/`categories`/`tags`. |
| `belongs-to-collection` + `group-position` (EPUB 3), o `calibre:series` + `calibre:series_index` | `metadata.series.title` y `metadata.unit` (`volume` + número). |
| Portada (`properties="cover-image"` o `<meta name="cover">`) que no está en el spine | Primera página, con aviso. |
| "Panel View" de Kindle que añade KCC (`app-amzn-magnify`) | No se importa: es una rejilla fija de zoom (cuartos o mitades de página), no viñetas. |
| Texto fuera de las imágenes | No se importa; se avisa. Un EPUB sin imágenes de página (un libro de texto) no se importa. |
| Imágenes cifradas (`META-INF/encryption.xml`, DRM) | No se admite. El cifrado de fuentes sí es normal y se ignora. |
| EPUB Region-Based Navigation | Todavía no se importa; se avisa. |

### PanelReader → Koma

[PanelReader](https://github.com/Kaito0/panelreader.koplugin) es un plugin de KOReader que lee las viñetas de un JSON junto al cómic. Su formato es un subconjunto de Koma.

| PanelReader | Koma |
|---|---|
| `<nombre>.json` junto al CBZ, CBR o carpeta (sus scripts lo dejan en `panel_result/`) | Manifiesto del CBZ resultante. |
| `reading_direction` | `metadata.readingDirection` |
| `pages[]` con `page` (desde 1), `image` y `panels` | Página con el nombre de `image` o, si no lo trae, la `page`-ésima en orden natural (el orden de KOReader). También se aceptan `pages` como diccionario (por nombre o por número) y una lista `panels` suelta (primera página). |
| `panels[]` `{x, y, w, h}` (0–1) | `panels[]` con `rect`, en el mismo orden (es el orden de lectura). Se recortan al borde de la página. |
| Índice con `chapters[]` (`name`, `total_pages`, `json_file`) | Un JSON por capítulo, con las páginas numeradas dentro de cada uno. Cada capítulo es una entrada de `contents`, con tipo y número deducidos de su nombre. |

### PDF → Koma

Muchos cómics se distribuyen en PDF cuyas páginas son imágenes. El PDF solo es una entrada: el resultado es un CBZ.

| PDF | Koma |
|---|---|
| Página que dibuja una sola imagen JPEG (`DCTDecode`) | Página con esa imagen copiada byte a byte (`.jpg`), sin recomprimir. |
| Página que dibuja una sola imagen sin pérdida (`FlateDecode`, `LZWDecode`...: gris, RGB, paleta, máscara de 1 bit) | Página PNG con las mismas muestras. CMYK se convierte a RGB, con aviso. |
| Imagen centrada en una hoja de otra proporción, sin nada más pintado | La imagen es la página; los márgenes de la hoja son relleno y se descartan. |
| Páginas con varias imágenes, dibujo vectorial, texto visible encima de la imagen, giradas (`/Rotate`) o volteadas | Se renderizan a la resolución de las demás páginas. Si no se puede renderizar, se usa la imagen principal o se omite la página, con aviso. Una capa de texto invisible (OCR, `3 Tr`) no cuenta. |
| JPEG 2000 (`JPXDecode`) | Se convierte a PNG (no es un formato de página de CBZ), con aviso. |
| `/Info /Title` | `metadata.title` |
| `/ViewerPreferences /Direction /R2L` | `metadata.readingDirection: "rtl"` |
| `/Author` (uno o varios), `/Keywords` | `creators` (como el `author` de Divina) y `genres`/`tags`. |
| Marcadores (`/Outlines`) | `contents[]`, cada entrada desde su página hasta la anterior a la siguiente; tipo y número deducidos del título. Koma 0.1 no anida el índice: se conservan los marcadores finales. |
| PDF cifrado | No se admite. |

## Apéndice C (informativo): preguntas abiertas

1. **Recursos de las extensiones sin romper lectores clásicos.** Resuelto de forma provisional con `koma.pack` (§2.5), que ya usa `depth`. Queda abierto si los recursos pesados (variantes de página completas, audio) deben ir también ahí o en ficheros aparte.
2. **Encuadre explícito de viñeta** (`view`) para viñetas muy grandes o para centrar un detalle.
3. **Huellas de las imágenes** (`sha256`) en los manifiestos y paquetes externos, para detectar que el CBZ ya no coincide (por ejemplo, otra edición con distinta paginación).
4. Si hace falta un orden de lectura de textos **por viñeta** además del orden global de la página.
5. **Traducciones que redibujan regiones distintas.** Por ejemplo, una edición que reescribe un cartel que la otra deja en japonés. En 0.1, el manifiesto debe incluir la unión de todas las regiones. ¿Basta con eso?
6. **Accesibilidad: descripciones y transcripción.** Guided Navigation describe cada viñeta para lectores de pantalla (`description`, `character`) y puede dar el texto de un bocadillo sin su posición. Koma 0.1 no tiene dónde guardarlo: cada texto necesita su región. ¿Un campo `description` en viñetas y páginas, y textos de transcripción sin forma?
