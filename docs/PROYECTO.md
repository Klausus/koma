# Koma: visión, análisis y plan del proyecto

Este documento reúne todo lo que hay detrás de Koma:

- por qué existe;
- qué hay ya hecho por otros y qué aprendimos de ello;
- qué decisiones hemos tomado y por qué;
- qué falta por hacer.

El *qué* exacto del formato está en la [especificación](../spec/koma-0.1.md). Aquí está el *porqué* y el *después*.

- **Última actualización:** 2026-11-29
- **Estado del proyecto:** especificación 0.1 en borrador, esquemas y ejemplos validados. Aún no hay código.

---

## Índice

1. [Qué es Koma](#1-qué-es-koma)
2. [Punto de partida: el análisis inicial y en qué lo corregimos](#2-punto-de-partida-el-análisis-inicial-y-en-qué-lo-corregimos)
3. [Estado del arte](#3-estado-del-arte)
4. [Análisis de ACBF](#4-análisis-de-acbf)
5. [Análisis de Readium Divina](#5-análisis-de-readium-divina)
6. [Qué adoptamos y de dónde](#6-qué-adoptamos-y-de-dónde)
7. [Errores que no vamos a cometer](#7-errores-que-no-vamos-a-cometer)
8. [Principios de diseño](#8-principios-de-diseño)
9. [Registro de decisiones](#9-registro-de-decisiones)
10. [Datos medidos](#10-datos-medidos)
11. [Arquitectura técnica prevista](#11-arquitectura-técnica-prevista)
12. [Hoja de ruta](#12-hoja-de-ruta)
13. [Extensiones futuras](#13-extensiones-futuras)
14. [Preguntas abiertas](#14-preguntas-abiertas)
15. [Riesgos](#15-riesgos)
16. [Referencias](#16-referencias)

---

## 1. Qué es Koma

**Koma** (コマ, "viñeta" en japonés) es un formato abierto para narrativa gráfica digital (cómic, manga, manhwa, manhua y webtoon) que **sigue siendo un CBZ**:

- **en cualquier lector de CBZ** el archivo se ve como siempre: las imágenes en orden;
- **en un lector Koma** se activan los extras.

| Extra | Estado |
|---|---|
| Qué es el archivo dentro de la obra (tomo, capítulo...) e índice de capítulos | En la spec 0.1 |
| Lectura viñeta a viñeta con viñetas de cualquier forma (rectángulo, elipse, polígono) | En la spec 0.1 |
| Textos de bocadillos en varios idiomas y **varias traducciones por idioma** (editoriales, ediciones, fansubs, variantes regionales) | En la spec 0.1 |
| Dirección de lectura (de derecha a izquierda en manga), dobles páginas y tira vertical continua (webtoon) | En la spec 0.1 |
| Traducción automática en lectores con conexión | Comportamiento opcional del lector: [spec §6.3, "Selección de traducción y pintado de texto"](../spec/koma-0.1.md#63-selección-de-traducción-y-pintado-de-texto) |
| Variantes color/B&N, overlays (imágenes superpuestas), notas y glosario, transiciones, audio, ramificaciones | Extensiones futuras |

**Tradiciones que cubre:**

| Tradición | Origen | Lectura habitual | Particularidades | Cómo lo cubre Koma |
|---|---|---|---|---|
| Cómic occidental | EE. UU., Europa | Izquierda a derecha, por páginas | Grapas, álbumes y tomos recopilatorios; color | `unit.type`: `issue` o `volume` |
| Manga | Japón | **Derecha a izquierda**, por páginas | Blanco y negro, tomos que recopilan capítulos de revista, texto vertical, dobles páginas | `readingDirection: "rtl"`, `contents`, `writingMode: "vertical-rl"`, `spread` |
| Manhwa | Corea | Izquierda a derecha; impreso por páginas, en digital sobre todo como webtoon | Texto horizontal | `layout`: `paged` o `scrolled` |
| Manhua | China, Taiwán, Hong Kong | **China continental**: izquierda a derecha, texto horizontal. **Taiwán y Hong Kong**: tradicionalmente de derecha a izquierda, con texto vertical; el horizontal se ha extendido desde los años 90. Es una tendencia, no una regla fija: depende de la editorial y de la plataforma | Chino simplificado (continental) o tradicional (Taiwán, Hong Kong); en digital se publica mucho en tira vertical | `zh-Hans` / `zh-Hant`, `rtl` + `vertical-rl` cuando proceda, `scrolled` |
| Webtoon | Corea, hoy global | **Desplazamiento vertical continuo** | Color, episodios y temporadas, tira troceada en varias imágenes | `layout: "scrolled"`, `unit.type`: `episode` o `season`; [spec §6.5, "Tira vertical (webtoon)"](../spec/koma-0.1.md#65-tira-vertical-webtoon) |

**Plataformas objetivo:** web, escritorio, móvil y e-readers (Kobo, PocketBook y Kindle con jailbreak) mediante un plugin de KOReader.

**Modelo:** proyecto open source para la comunidad. Sin DRM.

**Público natural:**

- lectores de manga, manhwa, manhua y cómic digital que usan e-readers;
- lectores de webtoon en móvil, el formato dominante en Corea y cada vez más fuera;
- equipos de scanlation y traducción, que ya trabajan separando el texto por bocadillos e idiomas;
- creadores de webcómic;
- bibliotecas digitales personales: Komga, Kavita y similares.

---

## 2. Punto de partida: el análisis inicial y en qué lo corregimos

El proyecto arrancó con un análisis preliminar. Lo revisamos sin tomar sus decisiones técnicas como punto de partida.

**Lo que sí era acertado:**

- mantener la compatibilidad con CBZ;
- usar un manifiesto con viñetas en coordenadas normalizadas;
- separar los datos del renderizado;
- tener un modo "E Ink" que convierta las transiciones en cortes;
- que el editor visual sea imprescindible para que el formato se adopte.

**Lo que corregimos:**

| Propuesta inicial | Problema | Qué hacemos |
|---|---|---|
| Extensión `.cbzx` | Ningún lector existente la abre sin renombrar. Se pierde la ventaja principal. | Se mantiene `.cbz`. El lector detecta `koma.json` dentro. |
| Páginas en la raíz + `/pages/bw/` + `/pages/color/` | Triplica el tamaño del archivo. Además, un lector clásico mostraría todas esas imágenes como páginas. | Páginas base en la raíz. El B/N lo genera el lector, salvo versiones dibujadas a propósito (extensión `variants`, con el problema del almacenamiento por resolver). |
| Traducción automática con ML Kit como parte del diseño | ML Kit solo existe en Android. La traducción es una función del lector, no del formato. | El formato guarda textos y procedencia. Cada lector traduce con lo que tenga. |
| Empezar por una app nativa de Android | El editor va a ser web de todas formas, y Android solo cubre una plataforma. | Web primero, con una librería TypeScript compartida ([§11, "Arquitectura técnica prevista"](#11-arquitectura-técnica-prevista)). |
| Muchas funciones al mismo nivel (viñetas, overlays, transiciones, audio...) | Riesgo de acabar en un motor de presentaciones tipo Flash. | Un núcleo pequeño más extensiones opcionales, cada una con su degradación definida. |
| No mencionaba manga ni lectura de derecha a izquierda, dobles páginas, webtoon ni texto vertical | Son imprescindibles en manga. | Están en el núcleo. |
| No mencionaba formatos existentes | ACBF y Divina ya cubren buena parte de la idea. | Los analizamos a fondo ([§4, "Análisis de ACBF"](#4-análisis-de-acbf), [§5, "Análisis de Readium Divina"](#5-análisis-de-readium-divina)) e importamos desde ellos. |

---

## 3. Estado del arte

| Proyecto | Qué cubre | Situación |
|---|---|---|
| **ComicInfo.xml** (Anansi Project) | Metadatos de catálogo dentro del CBZ: serie, tomo, número, autores, `Manga=YesAndRightToLeft`. | Estándar *de facto*. Koma lo **genera** a partir de `koma.json` para los lectores que no conocen Koma (D26). No tiene índice de capítulos (solo el atributo `Bookmark` por página, que algunas herramientas usan como marca). |
| **ACBF** | Viñetas como polígonos, capas de texto por idioma, tipos de bocadillo, notas, saltos, transiciones de página. | Activo de forma intermitente, con muy poca adopción. Ver [§4, "Análisis de ACBF"](#4-análisis-de-acbf). |
| **Readium Divina** + Guided Navigation | Manifiesto JSON, vocabulario de presentación, imágenes alternativas, lectura guiada por rectángulos. | Especificación con poca adopción y reproductor abandonado. Ver [§5, "Análisis de Readium Divina"](#5-análisis-de-readium-divina). |
| **EPUB 3 Region-Based Navigation** (W3C) | Navegación por regiones en EPUB de diseño fijo. | Apenas implementado por los lectores. |
| **Panel View de Kindle / Guided View de Comixology** | Lectura guiada. | Propietarios y cerrados. |
| **Mokuro** | OCR de manga con texto superpuesto y seleccionable. | Herramienta, no formato. Su comunidad (estudiantes de japonés) es un público natural. |
| **Kumiko** | Detección automática de viñetas. | Librería Python. La usa el editor de ACBF. Candidata para nuestro editor. |
| **manga-image-translator** y similares | Detección de bocadillos, OCR, traducción y borrado del texto original de la imagen. | Herramientas. Inspiración para el flujo de trabajo del editor. |
| **KOReader** | Lector de código abierto para e-readers (Kobo, PocketBook, Kindle), con plugins en Lua. | Destino del plugin. *Pendiente de verificar:* creemos que ya tiene un zoom de viñeta con detección automática y un parser JSON nativo (rapidjson). |

**Conclusión:** buena parte de lo que queremos ya existe en algún sitio. Lo que falta es un formato sencillo con **herramientas para crear archivos** y **lectores en todas las plataformas**. El reto principal de Koma está en el ecosistema, no en el formato.

---

## 4. Análisis de ACBF

**Advanced Comic Book Format.** Es XML con su propio espacio de nombres. Se puede meter dentro de un CBZ.

### 4.1 Situación (verificado el 2026-11-29)

- Creado por una sola persona en 2011. Versiones: 1.0 (2012-04-02) y 1.1 (2017-08-17). La 1.2 es un borrador en la wiki que añade el tipo de texto `sound`.
- Se trasladó de Launchpad a GitHub el 2024-11-06, con Viewer 3.0 y Editor 3.0 entre diciembre de 2024 y enero de 2025.
- Últimos commits: especificación 2025-01-03, editor 2025-01-27, visor 2025-01-03, visor Android 2024-12-26.
- Muy poca adopción: 13 estrellas el repositorio de la especificación y 2 cada herramienta. La web `acbf.info` está "en construcción".
- Herramientas: visor en Python + GTK, visor Android en Python + Kivy, editor GTK con Kumiko. Licencia GPL-3.0.

### 4.2 Puntos fuertes

- **Valida la idea central de Koma:** el `.acbf` va dentro del CBZ y los lectores antiguos lo abren como un cómic normal.
- **Viñetas como polígonos** en orden de lectura; pueden solaparse.
- **Capas de texto por idioma** (`<text-layer lang>`), con la forma de cada bocadillo, su rotación, texto invertido y color de fondo heredable.
- **Tipos semánticos de bocadillo:** `speech`, `thought`, `commentary`, `formal`, `letter`, `code`, `heading`, `audio`, `sign` (y `sound` en 1.2).
- **Truco barato para traducir:** un polígono de color tapa el texto original y la traducción se pinta encima, sin borrar nada de la imagen.
- **Atributo `show`:** `show="False"` significa que el idioma ya está rotulado en la imagen, así que se guarda el texto pero no se pinta. *Verificado en el documento "ACBF Creation – How To" y en el código del editor.* Es el origen de nuestro `lettering: "image" | "text"`.
- **Notas** (`<references>`) enlazadas desde el texto, y **saltos** (`<jump>`) para historias de "elige tu aventura".
- **Metadatos ricos:** autores con su rol, títulos traducidos, personajes, serie.
- **Detección automática de viñetas** en el editor (Kumiko).

### 4.3 Puntos débiles

- **Coordenadas en píxeles absolutos.** Se rompen al reescalar o al tener versiones de la imagen con otra resolución. Alguien pidió porcentajes en 2019 y no se hizo.
- **Ni viñetas ni bocadillos tienen `id`.** No se puede decir que un bocadillo pertenece a una viñeta, ni sincronizar las traducciones. Hay un bug abierto desde 2021.
- **No hay superposición de imágenes por idioma.** El texto se pinta con CSS y queda peor que un rotulado profesional. La propuesta lleva abierta desde 2018.
- **Tres formas de empaquetar el archivo**, una de ellas con las imágenes en base64 dentro del XML (unos 33 % más de tamaño). Cada lector tiene que soportarlas todas.
- **Esquema permisivo y documentación que lo contradice:**
  - `points` es un texto libre sin validar;
  - la wiki y el XSD no coinciden en las etiquetas de formato del texto;
  - la wiki escribe `"True"`, el XSD exige `"true"` y los visores comparan con `"False"`;
  - algunos ejemplos usan comillas tipográficas que rompen el XML si se copian.
- **El estilo depende de CSS** (`<style>` o una hoja externa), lo que obliga al lector a tener un motor de CSS.
- **Lista cerrada de 26 géneros.**
- **Los saltos apuntan a un número de página**, así que se rompen al reordenar.
- **No guarda de dónde viene una traducción:** ni quién la hizo ni si es automática.
- **La dirección de lectura no existe en la especificación.** *Verificado en el código:*
  - el Editor 3.0 se inventó una etiqueta `<reading-direction>LTR|RTL</reading-direction>` que no está en el esquema, así que esos archivos no validan;
  - **el visor no la lee**, y un manga se sigue mostrando de izquierda a derecha;
  - además, el editor llama a Kumiko con `"rtl": False` fijo, así que en manga detecta las viñetas en el orden equivocado.
- **Las herramientas van por delante de la especificación**, y los archivos se vuelven incompatibles entre programas.
- **Una sola persona mantiene el proyecto**, y los lectores están en tecnologías minoritarias (GTK, Kivy).

---

## 5. Análisis de Readium Divina

Es un perfil JSON del manifiesto de publicaciones web de Readium. Lo editan Hadrien Gardeur y Laurent Le Meur (EDRLab). La lectura guiada se describe en otra especificación, **Guided Navigation**.

### 5.1 Situación (verificado el 2026-11-29)

- La especificación no tiene una versión publicada clara. El reproductor de referencia es `edrlab/divina-player-js`: BSD-3, unas 11.500 líneas de JavaScript sobre PixiJS, 34 commits y 6 estrellas. **Último commit: 2021-09-02.**
- Según su README está integrado en Thorium Reader. Readium Mobile y Readium Web lo anuncian como "futuro".
- Formato empaquetado: `.divina`, tipo MIME `application/divina+zip`. **No es un CBZ.**

### 5.2 Puntos fuertes

- **JSON**, dentro de un ecosistema serio (Readium).
- **Vocabulario de presentación bien pensado:**
  - `readingProgression: "rtl"`;
  - `layout: "scrolled"` para webtoon;
  - `properties.page: left | right | center` para dobles páginas;
  - índice con `rel`: `chapter`, `volume`, `episode`, `issue`, `season`, `part`.
- **`width` y `height` de cada imagen en el manifiesto**, para maquetar antes de decodificar.
- **Imágenes alternativas** (`alternate`) por formato, resolución o idioma.
- **Coordenadas en porcentaje** en Guided Navigation: `#xywh=percent:x,y,w,h`.
- **Jerarquía de viñeta y bocadillos** con roles (`panel`, `speechBubble`, `shoutBubble`, `sound`), texto con idioma y SSML, `audioref` para narración y `description` para accesibilidad.
- **Distribución web sin empaquetar**, útil para webcómics.

### 5.3 Puntos débiles

- **Solo rectángulos.** No hay polígonos ni elipses.
- **Las regiones son cadenas de texto dentro de la URL** (*media fragments*), y la propia especificación reconoce "issues abiertos". Es más frágil que un objeto estructurado.
- **No tiene un buen modelo multidioma por bocadillo.** Lo resuelve sobre todo con imágenes alternativas por idioma.
- **No es CBZ.**
- **Demasiado abstracto:** pensado para la industria editorial en general, con mucha indirección (manifiesto → imagen alternativa → documento de navegación guiada).
- **Errores en los ejemplos:** usa `"jp"` en lugar de `ja`.
- **Lo interesante solo existe en el código del reproductor, no en la especificación.** *Verificado leyendo el código:*
  - **Transiciones:** `cut`, `dissolve`, `slide-in`, `slide-out`, `push` (con dirección) y `animation` (un vídeo o una secuencia de imágenes). Cada una se divide en entrada y salida.
  - **Sonido:** pistas globales y por segmento, con `looping`, que se activan por tiempo, por progreso de scroll o al llegar a un punto.
  - **Capas** (`layers`) y **animaciones** con fotogramas clave sobre `alpha`, `x`, `y`, `scale` y `rotation`, ligadas al tiempo, al scroll o a un punto. Es un mini motor de webtoon animado.
  - **Versiones:** el único "tag" admitido es `language` (lista fija en el código). No hay forma de elegir color o B/N.
  - **Estilo de texto** con propiedades propias en el JSON (`fontFamily`, `fontSize`, `lineHeight`, `letterSpacing`, `fillColor`), no con CSS.
  - **En doble página** desactiva animaciones y sonidos y fuerza `cut`. Es una degradación razonable, pero no está documentada.
  - **No encontramos soporte de ZIP en el código:** el reproductor carga una carpeta con `manifest.json`. El reproductor de referencia no abre el formato empaquetado de su propia especificación.

---

## 6. Qué adoptamos y de dónde

| Idea | Origen | Dónde está en Koma |
|---|---|---|
| Manifiesto dentro del CBZ y compatibilidad con lectores clásicos | ACBF | [spec §2, "Contenedor"](../spec/koma-0.1.md#2-contenedor) |
| JSON con esquema | Divina | `schema/` |
| Coordenadas en proporción, no en píxeles | Divina | [spec §3, "Sistema de coordenadas"](../spec/koma-0.1.md#3-sistema-de-coordenadas) |
| Viñetas poligonales | ACBF | [spec §3.1, "Formas"](../spec/koma-0.1.md#31-formas) |
| Nombres de presentación (`readingDirection`, `layout: scrolled`, `side`) | Divina (adaptados) | [spec §4.2, "`metadata`"](../spec/koma-0.1.md#42-metadata), [§4.5, "`pages`"](../spec/koma-0.1.md#45-pages) |
| `width`/`height` de cada página en el manifiesto | Divina | [spec §4.5, "`pages`"](../spec/koma-0.1.md#45-pages) |
| Índice por tipos (capítulo, tomo...) | Divina (`toc` con `rel`) | [spec §4.3, "`contents`"](../spec/koma-0.1.md#43-contents) |
| Jerarquía página → viñeta → región de texto, con tipos | Divina + ACBF | [spec §4.6, "`panels`"](../spec/koma-0.1.md#46-panels), [§4.7, "`texts`"](../spec/koma-0.1.md#47-texts) |
| Tipos de bocadillo semánticos | ACBF | `kind` ([spec §4.7, "`texts`"](../spec/koma-0.1.md#47-texts)) |
| Rotulado en la imagen frente a texto pintado por el lector | ACBF (`show`) | `lettering` ([spec §4.4, "`translations`"](../spec/koma-0.1.md#44-translations)) |
| Tapar el original con un color y pintar la traducción encima | ACBF (`bgcolor`) | `style.background` ([spec §4.7, "`texts`"](../spec/koma-0.1.md#47-texts)) |
| Texto + accesibilidad + lectura en voz alta | Divina | Orden de `texts`; ficheros de traducción |
| Estilo como propiedades acotadas, no CSS | Divina (reproductor) | `style` ([spec §4.7, "`texts`"](../spec/koma-0.1.md#47-texts)) |
| Imágenes alternativas por *tags* | Divina, generalizado | Extensión `variants` (futura) |
| Transiciones con entrada y salida separadas; animación ligada al scroll | Divina (reproductor) | Extensión `motion` (futura) |
| Notas enlazadas; saltos | ACBF | Extensiones `notes` y `branching` (futuras), siempre por `id` |
| Detección automática de viñetas en el editor | ACBF (Kumiko) | Editor (futuro) |

---

## 7. Errores que no vamos a cometer

| # | Error | Quién lo cometió | Cómo lo evitamos |
|---|---|---|---|
| 1 | Coordenadas en píxeles absolutos | ACBF | Siempre proporciones 0–1 ([spec §3, "Sistema de coordenadas"](../spec/koma-0.1.md#3-sistema-de-coordenadas)). |
| 2 | Varias formas de empaquetar; imágenes en base64 | ACBF | Una sola forma: CBZ con `koma.json`, más manifiestos y traducciones externas con reglas fijas ([spec §2, "Contenedor"](../spec/koma-0.1.md#2-contenedor)). |
| 3 | Elementos sin `id` | ACBF | Todo tiene `id` estable y único (regla S1). |
| 4 | La especificación vive en el código del reproductor | Divina | Nada existe si no está en la especificación y en el esquema. Cada función nueva llega con ejemplos que la prueban. |
| 5 | Documentación que contradice al esquema | ACBF | El esquema manda y los ejemplos se validan automáticamente (CI, pendiente). |
| 6 | Las herramientas inventan campos (`<reading-direction>`) | ACBF | Esquema estricto: un campo desconocido es error. Lo propio, con prefijo `x-`. |
| 7 | Listas cerradas (géneros) | ACBF | Vocabularios abiertos con `x-` (`kind`, `unit.type`, `contents.type`). |
| 8 | Códigos de idioma incorrectos (`jp`) | Divina | Etiquetas BCP 47 + tabla normativa de alias + avisos del validador ([spec §4.4, "`translations`"](../spec/koma-0.1.md#44-translations)). |
| 9 | Depender de CSS, HTML o JS para pintar | ACBF (CSS) | Solo datos. El lector decide tipografía y maquetación. |
| 10 | Solo rectángulos; regiones como texto dentro de la URL | Divina | Formas estructuradas: `rect`, `ellipse`, `polygon` ([spec §3.1, "Formas"](../spec/koma-0.1.md#31-formas)). |
| 11 | Referencias por número de página | ACBF (`jump`) | Siempre por `id` (`contents`, futuro `branching`). |
| 12 | Traducciones sin procedencia | ACBF, Divina | `source` con `type`, `by`, `publisher`, `edition`, `date`, `from`, `tool` ([spec §5, "Ficheros de traducción"](../spec/koma-0.1.md#5-ficheros-de-traducción)). |
| 13 | Degradación no documentada | Divina | Cada extensión define su degradación en la especificación ([spec §8.2, "Extensiones"](../spec/koma-0.1.md#82-extensiones), [Apéndice A, "Hoja de ruta de extensiones"](../spec/koma-0.1.md#apéndice-a-informativo-hoja-de-ruta-de-extensiones)). |
| 14 | Formato que no es CBZ | Divina | `.cbz` obligatorio. |
| 15 | Dirección de lectura fija en la detección (`rtl: False`) | Editor de ACBF + Kumiko | El orden de viñetas es explícito, y el editor tendrá en cuenta `readingDirection` al detectar. |
| 16 | Lectores en tecnologías minoritarias | ACBF | Lector web y multiplataforma, más plugin de KOReader. |
| 17 | Un solo mantenedor y ninguna herramienta para crear archivos | ACBF, Divina | Gobernanza mínima desde el principio. El editor y los importadores son prioritarios ([§12, "Hoja de ruta"](#12-hoja-de-ruta)). |
| 18 | Abstracción excesiva | Divina | Formato centrado solo en narrativa gráfica: cómic, manga, manhwa, manhua y webtoon. |

---

## 8. Principios de diseño

Resumen (versión normativa en [spec §1, "Objetivo y principios"](../spec/koma-0.1.md#1-objetivo-y-principios)):

1. **Un archivo Koma es un CBZ válido.** Los extras solo existen para quien los entiende.
2. **Solo datos en JSON.** Nada de XML, CSS, HTML ni JS. El lector hace la magia.
3. **Coordenadas normalizadas** e **`id` estables**.
4. **El esquema es la fuente de verdad.**
5. **Toda función define su degradación.**
6. **Una sola forma de hacer cada cosa.**
7. **El núcleo cabe en un plugin de KOReader en Lua**: un parser JSON y aritmética de rectángulos.
8. **Validación estricta, lectura tolerante.** El validador rechaza erratas; el lector ignora lo que no conoce y, ante cualquier fallo, abre el archivo como un CBZ normal.

---

## 9. Registro de decisiones

D1–D25 se tomaron el 2026-11-29. Las posteriores llevan su fecha.

| # | Decisión | Por qué |
|---|---|---|
| D1 | Nombre: **Koma**. Manifiesto `koma.json` en la raíz del CBZ. | Corto, ligado al manga y a las viñetas. |
| D2 | Extensión `.cbz` obligatoria. | Compatibilidad total con los lectores existentes. |
| D3 | **Importadores** desde ACBF y Divina. No exportadores. | Lo útil es poder abrir los archivos que ya existen. Exportar a formatos casi sin uso aporta poco. |
| D4 | Manifiesto y traducciones pueden ir fuera del CBZ (sidecar). El externo tiene prioridad. | Añadir datos o traducciones a un CBZ sin tocarlo, como los subtítulos de una película. |
| D5 | Tres formas: `rect`, `ellipse` y `polygon`, con un rectángulo contenedor obligatorio como degradación. | Cubre las viñetas y bocadillos reales y sigue siendo implementable en Lua. |
| D6 | El orden de viñetas y textos es el orden del array. `readingDirection` no lo altera. | Evita el error de ACBF + Kumiko. El lector no tiene que adivinar nada. |
| D7 | ~~`ComicInfo.xml` se mantiene para el catálogo. Koma no duplica sus datos, salvo lo imprescindible (`unit`, `series`), y manda si se contradicen.~~ **Corregida por D26.** | No reinventar lo que ya funciona. |
| D8 | El archivo indica si es tomo o capítulo (`metadata.unit`) y tiene índice (`contents`) por rangos de `id` de página. Los `id` de serie y capítulo son estables entre archivos. | Un CBZ suele ser un tomo, pero en obras en curso hay CBZ por capítulo. El lector puede reconocer el mismo capítulo en distintos archivos. |
| D9 | Los números de tomo y capítulo son texto. | `"12.5"`, `"0"`, `"Extra"`. |
| D10 | Los textos van fuera del manifiesto: **un fichero JSON por traducción**. | Solo se carga la traducción activa, añadir traducciones es añadir ficheros, permite paquetes externos y trabajo en paralelo. Medido en [§10, "Datos medidos"](#10-datos-medidos). |
| D11 | La unidad es la **traducción**, no el idioma. Puede haber varias del mismo idioma, cada una con su `id`, su nombre visible (`label`) y su procedencia. | Fansub A frente a fansub B, editorial frente a fansub, edición de 1995 frente a reedición de 2005. |
| D12 | Variantes regionales con etiquetas BCP 47 (`es`, `es-ES`, `es-419`, `es-MX`, `en-GB`...). | Es el estándar, y permite herencia regional (`es-MX` → `es-419` → `es`). |
| D13 | Tabla normativa de alias (`es-LA`→`es-419`, `en-UK`→`en-GB`, `jp`→`ja`...) como fichero de datos. Las mayúsculas se normalizan siempre (`pt-br`→`pt-BR`). Los códigos válidos pero sospechosos (`kr`, `se`, `br` sueltos) solo generan aviso. | Errores muy extendidos. Todas las implementaciones deben tratarlos igual. |
| D14 | La traducción automática se guarda como una traducción más, con `from` apuntando a la traducción de partida. | Se sabe si viene del original o de otra traducción. |
| D15 | Rotulado en la imagen o texto pintado por el lector (`lettering: image | text`). Como mucho una traducción `image`. | Las imágenes solo muestran un idioma. El texto rotulado sigue sirviendo para buscar y para accesibilidad. |
| D16 | Dos niveles de lector: **1. Navegación** y **2. Texto**. | KOReader puede ser un lector válido solo con el nivel 1. |
| D17 | Esquema estricto, con `x-` para campos propios. Lectores tolerantes. | Detectar erratas sin romper la compatibilidad hacia delante. |
| D18 | Coordenadas con un máximo de 4 decimales (recomendado). | 0,2 px de precisión en 2000 px, y menos tamaño. |
| D19 | Especificación redactada en español durante el borrador. | Revisión cómoda. Se traducirá al inglés antes de publicarla ([§12, "Hoja de ruta"](#12-hoja-de-ruta)). |
| D20 | Alcance: cómic, manga, manhwa, manhua y webtoon. Se añaden los tipos `episode` y `season`. En la tira vertical, las páginas son tramos que el lector muestra pegados, y conviene cortarlos entre viñetas ([spec §6.5, "Tira vertical (webtoon)"](../spec/koma-0.1.md#65-tira-vertical-webtoon)). | El webtoon y el manhwa digital son hoy una parte enorme de la lectura, y tienen otra estructura: episodios y tira troceada. |
| D21 | Viñetas que cruzan tramos en webtoon: **desbordamiento desde la página ancla**. Solo con `layout: "scrolled"`, las coordenadas verticales pueden pasar de 1, medidas en alturas de la página donde empieza la forma. Lo primero sigue siendo cortar los tramos entre viñetas ([spec §6.5, "Tira vertical (webtoon)"](../spec/koma-0.1.md#65-tira-vertical-webtoon)). | Cubre los casos que no se pueden recortar (manifiestos externos sobre CBZ existentes, viñetas muy altas, escenas sin borde) con una sola forma y el mismo cálculo de rectángulo, sin tocar el orden ni las traducciones. Si un lector no lo soporta, recorta la forma a [0, 1], como ya preveía la especificación. Descartadas: coordenadas relativas a la tira completa (cambian todo el sistema y pierden precisión en tiras de decenas de miles de píxeles) y viñetas partidas en trozos enlazados (más estructura, dudas sobre a qué trozo va el texto). |
| D22 | Licencias: **CC BY 4.0** para el texto de la especificación y la documentación; **MIT o Apache-2.0** (a elección) para esquemas, datos, ejemplos y código. | El texto se puede traducir y adaptar citando la fuente. Lo que se incrusta en software se puede usar en cualquier proyecto, comercial o libre, incluido KOReader (AGPL) y proyectos GPLv2 (vía MIT). Apache-2.0 aporta además cesión de patentes. |
| D23 | El repositorio está en la cuenta personal **`github.com/Klausus/koma`**, y los esquemas se sirven en `https://klausus.github.io/koma/schema/`. | Es lo más rápido de montar. Mover el proyecto a una organización más adelante reduce el riesgo de depender de una sola persona, aunque obligaría a cambiar los `$id` (aceptable mientras la versión sea 0.x). Se valoró un dominio propio (`koma.klausus.dev`) y se descartó para no añadir configuración. Convive con el sitio personal `klausus.github.io` (sin dominio propio): ese sitio no debe crear una ruta `/koma`. Si algún día recibe un dominio propio, GitHub redirigirá también `klausus.github.io/koma/...` a ese dominio. |
| D24 | Varios repositorios. **`koma`** (este): especificación, esquemas, datos, ejemplos, pruebas de conformidad, vectores de comportamiento y **validador de referencia**. **`koma-js`**: librería TypeScript e importadores. **`koma-studio`**: editor. **`koma-reader`**: lector. **`koma-koplugin`**: plugin de KOReader. Todos con guion como separador. | El validador es la especificación hecha ejecutable: tiene que cambiar en el mismo PR que ella. Las aplicaciones tienen ciclos propios y no deben arrastrar a la especificación. Los vectores compartidos garantizan que TypeScript y Lua se comporten igual sin compartir código. |
| D25 | La selección de traducción usa una **tabla normativa propia** (`spec/data/lang-fallback-0.1.json`), generada a partir de Unicode CLDR 49: los *parent locales* completos más las escrituras implícitas del chino (`zh-TW` → `zh-Hant-TW`, `zh` → `zh-Hans`). El algoritmo tiene dos pasadas: primero cadena de respaldo y mismo idioma y escritura; después, solo si nada coincide, mismo idioma con otra escritura. | El plugin de KOReader no puede incluir CLDR entero, y sin datos comunes cada implementación elegiría distinto. Fijar la tabla y la versión de CLDR hace la selección reproducible y comprobable con vectores. La segunda pasada respeta el orden del usuario: quien pide `zh-Hant, en` recibe inglés antes que chino simplificado. Datos de CLDR verificados que contradicen la intuición: `en-CA` no hereda de `en-001`; `zh-Hant` no hereda de `zh`. |
| D26 | (2026-11-30) **Koma también guarda el catálogo**, todo opcional: sinopsis de la obra, de la publicación y de cada capítulo (por idioma, y cada traducción puede traer las suyas); autoría con roles (`story-and-art`, `story`, `art`, `pencils`…, con el nombre en varias escrituras); categorías (`manga`, `manhwa`, `european`, `webtoon`, `4koma`…, combinables); géneros de un vocabulario común con `other`; y etiquetas libres por idioma. Los vocabularios están en `spec/data/vocabulary-0.1.json`, con etiquetas en español e inglés, y solo crecen. `ComicInfo.xml` pasa a ser una copia derivada que el escritor genera o actualiza. | ComicInfo no puede expresar lo que pide una obra de varios idiomas: una sola sinopsis y en un idioma, roles cerrados (sin autor íntegro ni asistentes), nombres solo en una escritura, géneros como texto libre y ningún tipo de obra más allá de `Manga`. Desde que `koma-js` genera `ComicInfo.xml` a partir de `koma.json`, Koma es la fuente y no hay dos verdades. Los vocabularios cerrados permiten traducir y filtrar; `tags` y `x-` cubren lo demás. |
| D27 | (2026-11-30) **Editor `koma-studio`**: Svelte 5, Vite y TypeScript; **local primero**, sin servidor (aplicación web instalable y, más adelante, escritorio con Tauri). Usa el código de `koma-js` directamente y el validador de referencia de este repositorio (el del submódulo de `koma-js`), en vivo mientras se edita. Al abrir un cómic, un asistente lee todos los metadatos y pide confirmar o completar lo esencial. | Los cómics no salen nunca del equipo, y la misma aplicación sirve en el navegador, instalada y, después, en escritorio. Con el validador de referencia, lo que el editor da por bueno es lo que la especificación exige. |
| D28 | (2026-12-01) **OCR con PaddleOCR** (modelos PP-OCRv5 de reconocimiento, versión ONNX oficial de PaddlePaddle) sobre ONNX Runtime Web, en el equipo del usuario. Las líneas de cada región las separa el editor, sin modelo de detección. Motor e idiomas **no van incluidos**: se ofrecen al arrancar y, si falta algo, al usar el OCR, y en Ajustes se elige qué instalar. En español, los signos de apertura (¡ ¿) se reconocen por su forma y la ortografía repone los que faltan. Para manga japonés en vertical, **manga-ocr** en la aplicación de escritorio, siempre como descarga voluntaria. | Buen equilibrio entre calidad y peso para alfabeto latino, chino, coreano y cirílico (motor de 15 MB y de 8 a 17 MB por idioma), con licencias libres. Quien no usa el OCR no descarga nada. manga-ocr es mucho mejor en manga, pero pesa demasiado para imponerlo. Descartados: Tesseract (sin datos de su calidad con rotulado de cómic, y su documentación avisa de malos resultados con letra a mano) y el SDK oficial de PaddleOCR para navegador (añade OpenCV.js: unos 24 MB más). |
| D29 | (2026-12-01) Nombres de las entradas del ZIP ([spec §2.4](../spec/koma-0.1.md#24-rutas)): los escritores usan UTF-8 con su marca; al leer una entrada sin ella, UTF-8 si los bytes lo son y, si no, CP437. | Es lo que dice la norma ZIP y lo que hacen las herramientas. Sin una regla común, un manifiesto externo no encontraba las imágenes de un CBZ antiguo con nombres acentuados (el validador las leía como Latin-1 y `koma-js` como CP437). |
| D30 | (2026-12-01) **Paralaje por profundidad: primera extensión oficial, `depth`** ([spec §10.1](../spec/koma-0.1.md#101-profundidad-depth)), y **recursos de las extensiones en `koma.pack`** ([spec §2.5](../spec/koma-0.1.md#25-recursos-de-las-extensiones-komapack)), un ZIP sin comprimir dentro del CBZ, o `<nombre>.koma.pack` junto a él. Cada página puede llevar un mapa de profundidad: PNG gris, blanco cerca, unos 768 px en el lado largo, normalizado en cada viñeta. El editor lo calcula en el equipo con **Depth Anything V2 Small** cuantizado a int8 (27 MB, Apache-2.0), con WebGPU si lo hay y, si no, en la CPU. Se calcula viñeta a viñeta con los polígonos del manifiesto. El modelo se instala aparte, como el OCR. El lector no usa ningún modelo: pinta con **WebGL2** la página y el mapa, y deja quietos los bordes, las calles y los textos. Se controla con el giroscopio, el puntero o en automático; el seguimiento de la cara con la cámara, al final. | Probado con Akira, Evangelion y Solo Leveling: el modelo separa bien las figuras del fondo incluso en blanco y negro. Por viñeta queda mucho mejor que con la página entera, y conocer los textos permite que no se muevan, algo que no pueden hacer las herramientas existentes. Cuesta unos 50–75 KB por página (unos 25 MB en un tomo de 350 páginas) y, en el navegador sin GPU, unos 6 s por página; por debajo de 392 px de entrada por viñeta la calidad cae a la vista. El int8 da mapas prácticamente iguales al fp32 (99 MB). WebGL2 funciona en todos los navegadores actuales; WebGPU solo aporta velocidad al calcular. Inspiración: `antfu/img-auto-parallax` (MIT) y ParaReader; no se usan como dependencias. Descartado el detector de viñetas YOLO de ParaReader: es AGPL y está entrenado con Manga109-s, de uso no comercial. `koma.pack` es una solución provisional: queda por comprobar con lectores reales. |
| D31 | (2026-12-02) **Dónde se calcula la profundidad según el equipo** (detalle en [§11, "Cálculo de la profundidad por equipo"](#cálculo-de-la-profundidad-por-equipo)). En la web y la PWA: **GPU con WebGPU** y el modelo fp16 si la GPU admite `shader-f16`, fp32 si no; si no hay GPU útil, **CPU con varias páginas en paralelo** (un worker de un hilo por página, sin necesidad de aislamiento COOP/COEP) y el modelo int8. En la aplicación de escritorio: en Mac con Apple Silicon, el **Neural Engine con Core ML** y el modelo de Apple; en Windows, la GPU desde la webview (WebView2, el mismo código que en la web); en Linux, ONNX Runtime nativo con WebGPU (Vulkan) o la CPU, porque su webview no tiene WebGPU. Por defecto se elige solo según el equipo y si es web o escritorio; en Ajustes el usuario ve qué admite su equipo y puede cambiarlo. La NPU de Windows y Linux queda como posible mejora futura. El móvil solo lee: no calcula mapas. | Medido en un Mac con A18 Pro sobre 20 páginas de Akira (94 viñetas): CPU en el navegador con 1 hilo, 6,4 s por página; con 5 hilos, 3,1 s; WebGPU fp16, 0,61 s con la misma calidad que fp32; Neural Engine, unos 0,15 s. Varios hilos para una página escalan mal (solo hay 2 núcleos de rendimiento); varias páginas a la vez, mejor. q4f16 sale borroso e int8 en la GPU es lento: descartados. CoreML a través de ONNX Runtime rechaza el modelo de onnx-community (sus formas internas son variables), así que en Mac se usa directamente el modelo Core ML que publica Apple. La NPU de Windows y Linux exige un proveedor y un modelo preparado por fabricante (Qualcomm, Intel, AMD), que no podemos probar sin ese hardware, para poco público: la GPU ya da 10 veces la velocidad de la CPU. Un mismo camino (WebGPU) en todas partes reduce el código que no podemos probar: la CI es solo Linux y Windows no tiene. |
| D32 | (2026-12-02) **El OCR se calcula siempre en la CPU, en workers y con varias páginas a la vez** (el mismo número que la profundidad en la CPU). Sin GPU ni Neural Engine. Para manga-ocr, en la aplicación de escritorio, se volverá a medir. | Medido en un Mac con A18 Pro sobre 20 páginas de Akira (72 textos, unas 340 líneas): en el navegador con 1 hilo, 0,43 s por página; con 4 hilos, 0,29 s; con WebGPU, 0,31 s; en nativo con 4 páginas a la vez, 0,22 s. El modelo es diminuto (unos 14 ms por línea) y la mitad del tiempo es la separación de líneas en JavaScript, que solo se acelera repartiendo páginas. La GPU ahorra un 30 % a cambio de 29 MB de motor. Core ML lee mal (14 % de caracteres erróneos) y fijar el ancho de las líneas para GPU o NPU también estropea la lectura (12,8 %). En el hilo principal, además, el editor se nota pesado mientras lee. |
| D33 | (2026-12-02) **OCR en español: reglas del rotulado y diccionario opcional.** Reglas siempre aplicadas: letras A-Z, Ñ y Ç; acentos agudos solo en las cinco vocales y uno por palabra; sin diéresis (Ü → U) ni marcas en consonantes; signos . , ; : ! ? ¡ ¿, comillas, cifras y guion interior («¡S-SÍ!»); sin paréntesis; palabras partidas con guion unidas; «¡» o «¿» añadidos a toda frase que acaba en «!» o «?» (leídos a menudo como I, L o 1). Diccionario opcional (en Ajustes): Hunspell de LibreOffice del país de la transcripción (RLA-ES, 23 países, unos 0,9 MB cada uno) y las 50.000 palabras más usadas en subtítulos (FrequencyWords, 0,7 MB), los dos en la web y la PWA. Corrige lo claro y lo marca para revisar; lo desconocido solo se marca. | Reglas del usuario para el rotulado en español. El diccionario de LibreOffice es correcto y completo (conjugaciones), pero le faltan coloquialismos («ponme», «flipo»); la lista de subtítulos los tiene, da la frecuencia para elegir la corrección más probable, pero trae ruido (palabras en inglés). Juntos: una palabra vale si está en cualquiera de los dos; salvo los acentos, solo se corrige hacia palabras de uso común, porque cambiar una letra hacia una palabra rara estropea más que arregla (probado con 20 páginas de Akira: «OLTIMO» → «ÚLTIMO», «MOGOLLON» → «MOGOLLÓN», la «¿» leída como «Z»; sin cambios dañinos). Los nombres propios valen si se repiten. Con nspell (MIT) carga en 0,4 s y ocupa unos 80 MB: no hace falta dejarlo para la aplicación de escritorio. |
| D34 | (2026-12-02) **Volver a cortar la tira vertical en el editor.** La lógica va en koma-js, sin píxeles (`stripCuts`, `stripGaps`, `cutCrosses`, `fitCuts`, `autoCuts`, `planRecut`), para que la use también una futura orden de la línea de órdenes; el editor compone las imágenes. Reglas: un corte parte una viñeta solo si pasa por dentro (cortar por su borde no parte nada); los inicios de capítulo son siempre cortes y no se mueven; los tramos que no cambian conservan su imagen tal cual; viñetas y textos conservan `id`, orden y traducciones, y se anclan donde empiezan (si un corte los parte, desbordan, §6.5.1); ids `p1…` e imágenes `001…` se renumeran para mantener el orden natural (S12); los mapas de profundidad de los tramos que cambian se quitan. Formato de los tramos nuevos: PNG con el codificador de koma-js (RGB o gris, mejor filtro por fila), en workers, porque el del navegador guarda RGBA y comprime poco (un 54 % más que los originales, frente a un 5 %); con originales JPEG o WebP, por defecto su formato al 95 %, o PNG si se pide. Un solo paso del historial; las imágenes nuevas van también en la copia local. | Cortar entre viñetas lo pide la spec (§6.5) y mejora la lectura en los lectores de CBZ clásicos. Recomprimir solo lo que cambia y con un PNG bien comprimido evita perder calidad o inflar el archivo. Descartadas: recortar JPEG sin pérdida (por bloques de 8–16 px, como jpegtran), que exige un códec de coeficientes propio y no sirve para unir tramos con tablas distintas; y PNG del navegador, por el tamaño. |
| D35 | (2026-12-03) **Traducción automática solo como sugerencia, con varios motores a elegir.** Nunca se escribe sola: una sugerencia bajo cada texto, que se acepta (Ctrl+Intro), o «Sugerir todo», que rellena los que faltan y los marca para revisar (en la sesión; el fichero de traducción no cambia de `source.type`). Motores: en el equipo, Firefox Translations (Bergamot de Mozilla en WebAssembly, `@browsermt/bergamot-translator` 0.4.9 con los modelos actuales de Mozilla, «base-memory», 25–38 MB por sentido, instalados como los del OCR; directo con el inglés y, si no, pasando por él; funciona en Chrome, Firefox y Safari), el traductor de Chrome (Translator API, solo Chrome y Edge de escritorio) y la IA local (Ollama, LM Studio, llama.cpp, por su API compatible con OpenAI); en la nube, Claude (SDK oficial, Opus 5.5 por defecto, respaldo automático si un filtro rechaza la petición), OpenAI (o, cambiando la dirección, otro servicio compatible como OpenRouter) y Gemini, con clave de API o, solo en la aplicación de escritorio, con la sesión de su CLI (`ant auth login` en Claude, la CLI de OpenAI, la de Antigravity en Gemini), y DeepL y Google con clave. Las claves se guardan solo en el navegador; los modelos de OpenAI, Gemini y la IA local se eligen de la lista que da el propio servicio. Los LLM reciben la página entera, de qué obra se trata y las 30 traducciones revisadas anteriores, y responden en JSON (salida estructurada en Claude). DeepL no admite llamadas desde el navegador (CORS): en la web, con un proxy del usuario; en Tauri, directo. | En cómic la calidad depende del contexto: las frases se parten entre bocadillos, y el tono y los nombres deben seguir igual en todo el tomo; un LLM con la página y lo ya traducido acierta mucho más que un traductor frase a frase. Cada motor cubre un caso: gratis y privado (Chrome, Ollama), la mejor calidad (Claude) o lo que el usuario ya paga (DeepL, Google). Los motores en la nube son opcionales y solo envían texto. Bergamot es la opción gratis y sin conexión para Firefox, Safari y Tauri, donde no hay traductor integrado (en Tauri: WebView2 en Windows, WKWebView en Mac, WebKitGTK en Linux). Los traductores frase a frase (Bergamot, Chrome) reciben el texto en minúsculas, porque las mayúsculas del rotulado los confunden («WHAT'S WRITING, UNCLE?» frente a «what's up, man?»), y la traducción vuelve en mayúsculas. El motor de Bergamot de npm (2022) solo admite dos modelos cargados a la vez. Descartado: Opus-MT, por calidad y tamaño. |
| D36 | (2026-12-03) **Un servidor MCP para que una IA prepare cómics, y el OCR en `koma-js`.** `koma mcp` (entrada y salida estándar, SDK oficial de MCP) da a una IA con visión (Claude Desktop, Claude Code…) herramientas para todo el proceso: abrir (`abrir_comic`), ver una página o una zona con las viñetas (rojo) y los textos (azul) dibujados y numerados en orden de lectura (`ver_pagina`, JPEG reducido más la lista de ids y formas), detectar y corregir viñetas y bocadillos (`detectar_vinetas`, `fijar_vinetas`, `detectar_textos`, `fijar_textos`), OCR (`leer_ocr`, con la seguridad de cada texto), revisar y escribir textos (`ver_textos`, `escribir_textos`), traducciones (`anadir_traduccion`; traduce la propia IA), ficha e índice, `validar` (validador de referencia) y `guardar`. Lo pesado (detectar, OCR) lo hace koma-js de una vez y la IA revisa a ojo y corrige, que es lo que hace bien un modelo con visión. Páginas numeradas desde 1, coordenadas 0–1 como en la especificación, ids estables (nunca se reutiliza el de una región borrada), errores devueltos como texto, y nada se escribe en el disco hasta `guardar` (que no sobrescribe sin pedirlo). El OCR pasa de koma-studio a koma-js (`readRegion`, reglas del español) junto con la revisión con diccionario (catálogo de diccionarios, léxico con nspell y revisión de textos; en `koma ocr` por defecto en español, en el MCP al leer y con `revisar_textos` para cualquier texto en español): una sola implementación para el navegador, `koma ocr` en la terminal y el MCP; en Node, con ONNX Runtime para Node y los modelos PP-OCRv5 descargados la primera vez a la caché de koma (fijados por commit y huella). `onnxruntime-node`, el SDK de MCP y zod son dependencias opcionales: la librería en el navegador no las necesita. | Preparar un cómic es sobre todo revisar lo detectado y corregirlo, y eso lo hace bien una IA que ve la página. Empezar por un MCP sin interfaz en koma-js se puede usar ya y sirve para procesar por lotes; la aplicación Tauri expondrá después las mismas herramientas sobre el cómic abierto en el editor, con deshacer y viendo los cambios en directo. Medido en Akira: el OCR de 32 regiones, 3,4 s en Node. Pendiente: medir cuánto acierta una IA revisando y cuánto cuesta por página (hecho en D38); la tira vertical (volver a cortar, hecho en D39) y la profundidad por MCP (hecho en D37); comprobar ChatGPT, que parece pedir un servidor accesible por internet. |
| D37 | (2026-12-03) **La profundidad y el paralaje, también en `koma-js`.** Pasan a koma-js los modelos (Depth Anything V2 Small int8, fp16 y fp32, fijados por commit y huella), la huella de viñetas y textos que dice si un mapa está al día, el nombre del mapa en `koma.pack` y el dibujo del paralaje con WebGL2 (`createParallax`, sin efecto goma). En Node, el cálculo con ONNX Runtime (int8 en la CPU), `koma depth` y, en el servidor MCP, `calcular_profundidad` y `ver_profundidad` (la página junto a su mapa). El espacio de trabajo de Node lee y escribe `koma.pack`, también el externo. También la elección de dónde calcular (GPU con fp16 o fp32, o CPU con int8; las GPU que fallaron; páginas a la vez), con la detección por WebGPU del navegador y, en Node, la GPU que ofrezca ONNX Runtime (WebGPU, DirectML o CUDA), pasando a la siguiente vía si falla. koma-studio usa todo esto desde koma-js; se queda con los workers del navegador, lo que se guarda de Ajustes y la interfaz. | Así cualquier lector web pinta el paralaje igual que koma-studio, sin copiar sus sombreadores, y la IA puede dejar el cómic completo, paralaje incluido, sin abrir el editor. En Node, en un Mac con A18 Pro: 0,5 s por página en la GPU y 0,9 s en la CPU (varios hilos; 3,3 s en el navegador). Con int8 en la CPU, los mapas quedan a 2–6 niveles de gris de los del editor. La NPU no llega por ONNX Runtime: Core ML (el Neural Engine) a través de ONNX Runtime va a 1–6 s por página con este modelo, peor que la CPU. El Neural Engine pide el modelo Core ML de Apple desde código nativo (aplicación de escritorio, ya previsto); en el navegador, WebNN cuando sea estable. El efecto goma venía de ampliar sin más un mapa de 768 px: el borde de una figura quedaba como una rampa y, al moverse, estiraba su contorno. Ahora la rampa se convierte en un corte limpio (sin guiarse por los colores, que rompían rótulos y tramas, y sin contar las calles entre viñetas) y el hueco se rellena con el fondo. |
| D38 | (2026-12-04) **El MCP, medido con varios modelos; la transcripción, letra a letra.** Se probó `koma mcp` sin intervención (Claude Code, Codex y Antigravity en modo no interactivo) con 25 páginas interiores de muestra en español: 5 de Akira, Evangelion y Marvel (manga y cómic) y 5 tramos de Solo Leveling y Torre de Dios (webtoon), con el mismo encargo (viñetas, bocadillos, OCR y transcripción revisada; sin traducir). Resultado en §10. Las instrucciones del MCP piden ahora transcribir lo que pone en la imagen letra a letra y signo a signo, sin corregir al rotulista; revisar cada texto de cerca con la zona de `ver_pagina`; un bocadillo por región, separando los pegados; y, en las onomatopeyas con la traducción rotulada al lado, marcar la traducción (la original solo si no la tiene, en su escritura). Los puntos de los polígonos ya no se describen como tupla en el esquema: Codex descartaba las herramientas que los usan (`fijar_vinetas`, `fijar_textos`). | Sin IA, la detección se deja onomatopeyas y bocadillos pequeños, marca caras como bocadillos y parte mal las viñetas inclinadas; cualquiera de los modelos lo arregla. Lo que los separa es la transcripción: los errores de los modelos más baratos son casi todos de signos y fidelidad («¿¡» por «¡¿», puntuación inventada, «SÍ» donde el rotulista puso «SI», «LITERALMENTE» por «LITERATURA»), y desaparecen al mirar el texto de cerca (Sonnet corrigió 10 de 11 cuando se le señalaron). Recomendado, con las instrucciones nuevas: para volumen, Sonnet 5.5 con esfuerzo alto (la calidad de Opus a menos de la mitad de coste) o Codex con el plan de ChatGPT, parecidos por euro de suscripción; para letra a mano o páginas difíciles, Codex u Opus. Falta probar ChatGPT en sí (escritorio o web), que parece pedir un servidor accesible por internet; Codex, de OpenAI, usa el servidor local. |
| D39 | (2026-12-04) **Volver a cortar la tira también desde la línea de órdenes y el MCP.** La composición de los tramos nuevos, que solo estaba en el editor (canvas del navegador), pasa también a koma-js en JavaScript puro: `composeTramo` copia las filas de los tramos originales y, si alguno tiene otro ancho, las escala al de la tira (por áreas al reducir, bilineal al ampliar). En Node, `recutStrip` aplica el plan (D34) sobre un cómic abierto: compone y codifica solo los tramos que cambian, en el formato de los originales o en PNG si se pide, y quita los mapas de profundidad de esos tramos. Para que no engorden, koma-js tiene ahora su propio codificador JPEG (`encodeJpeg`: submuestreo del color 4:2:0 y Huffman optimizado) y recomprime cada tramo con las tablas de cuantización y el submuestreo de su original (`jpegInfo`), y el PNG va con la compresión máxima; el editor usa los mismos codificadores en sus workers (WebP sigue con el del navegador, al 90 %). Encima, `koma recut` (cortar de nuevo por los huecos, `--fit` para mover solo los cortes que parten algo, `--cuts` para darlos; `--dry-run`) y, en el servidor MCP, `ver_tira` (los cortes y qué parte cada uno, y lo que harían los dos modos) y `cortar_tira` (ajustar, automático o cortes dados; también simular). El editor sigue componiendo con el canvas, que es más rápido. | Una IA que prepara un webtoon por MCP tiene que poder dejarlo cortado entre viñetas, como pide la spec (§6.5), sin abrir el editor, y lo mismo un proceso por lotes. Con las mismas reglas que el editor (planRecut), el resultado es el mismo en los tres. Probado con dos muestras de webtoon ya revisadas (5 tramos de 4.400–6.700 px): Sonnet 5.5 alto las dejó en 12 tramos de 560–2.730 px sin partir nada, en ~20 s y ~0,10 $ cada una; Codex (gpt-6.2-sol medio), en 30–45 s. Codex eligió PNG la primera vez y la tira, de originales JPEG, pasó de 2,5 a 10 MB: la herramienta lo desaconseja ahora salvo que lo pida el usuario. Con jpeg-js al 95 % (sin submuestreo y con las tablas de Huffman estándar), la muestra de JPEG al 90 % pasaba de 2,5 a 4,1 MB; con las tablas del original y el codificador propio, 2,55 MB (como cjpeg con -optimize, 2,57). En dos capítulos comerciales (en local): en JPEG, 39 tramos cortados en 91, un 1,7 % más, en 9 s; en PNG, 37 en 84, un 4,7 % más, en 72 s (con la compresión normal, un 3 % más que al máximo y cuatro veces más rápido). Descartado: usar cjpeg u otro programa del sistema (no está en todos) y recortar el JPEG sin recomprimir (D34). |
| D40 | (2026-12-07) **Detección de texto con un modelo, en la GPU o la CPU según el equipo.** Además del detector clásico (zonas claras cerradas con letras dentro), el modelo de detección de texto de PaddleOCR (PP-OCRv5 mobile det, 4,8 MB, Apache-2.0, fijado por commit y huella, `TEXT_DET_MODEL`) busca las líneas de texto de la página con cualquier fondo: posproceso DB con cajas alineadas, a 1280 px de lado y por trozos en las tiras altas. Las líneas se agrupan en regiones y se combinan con los bocadillos: un bocadillo sin ninguna línea dentro se descarta (caras, ropa); las regiones fuera de los bocadillos se añaden como rectángulos, salvo las de menos de 30 px de ancho o puntuación por debajo de 0,75 (trocitos de trama y pelo), y las dudosas (puntuación por debajo de 0,95 o menos de 60 px) se comprueban con el OCR si está su idioma. Donde hay que ejecutarlo, «automático» mide la primera vez en el equipo la GPU y la CPU con una página típica y se queda con la más rápida (en Node, en la caché de koma; en el navegador, en sus ajustes), con vuelta a la CPU si la GPU falla. En koma-js (`detectTextLines`, `detectTextRegions`; en Node, `textDetEngine`), `koma ocr` (`--classic`, `--device`), el MCP (`detectar_textos` con `metodo` y `dispositivo`, `ver_motores`) y koma-studio (paquete instalable, worker WebGPU o WASM, ajustes con lo medido y «Volver a medir»). | El detector clásico se dejaba el texto claro sobre fondo oscuro (cartelas y pensamientos de muchos webtoons), el texto suelto y las onomatopeyas, y marcaba caras: en 25 páginas encontraba el 78 % de los textos y 2 de los 17 pequeños. Con el modelo, el 93 % y 14 de 17, con menos regiones falsas (10 frente a 19) y el OCR de principio a fin del 17,9 % al 12,9 % de error por letra, por unos 0,3 s por página (§10). Descartados: una heurística sin modelo para el texto claro sobre oscuro (79 %, más falsas: brillos del pelo negro), el modelo server (diez veces más lento, mismo resultado que el mobile a 1280 px) y 1600 px (no mejora). La GPU no siempre gana con un modelo tan pequeño: en Node, en un Mac con A18 Pro, 143 frente a 199 ms; en Chrome, 141 frente a 720 (la CPU del navegador va a un hilo); por eso se mide en cada equipo. |
| D41 | (2026-12-08) **El lector web va dentro de koma-studio.** Una sola PWA: al cargar pregunta «¿Qué quieres hacer?», leer o preparar cómics, con «Recordar mi elección» (se cambia desde la portada de cada modo). El lector tiene su portada (abrir archivo, carpeta o arrastrarlo; leídos hace poco, con por dónde se iba) y abre la misma vista de lectura del editor: viñeta a viñeta o por páginas, la traducción pintada encima y el paralaje si hay mapas. Al volver a abrir un cómic sigue en la página en que se dejó. Desde la lectura, «Preparar en el editor» lo pasa al editor sin volver a abrirlo. En modo lector no se ofrece instalar los complementos (OCR, modelos, diccionarios), que solo hacen falta para preparar. | Un solo código y una sola instalación: el lector ya existía como vista de lectura del editor y separarlo en `koma-reader` duplicaría la apertura de todos los formatos, el rotulado y el paralaje. Quien solo lee no ve el editor ni descarga modelos; quien prepara puede comprobar cómo queda en un clic. Si más adelante el lector de escritorio o móvil necesita un repositorio propio, se decide entonces (D24). Probado en Chrome, Safari 26.4 y Firefox 154 en un Mac. |

---

## 10. Datos medidos

Manga sintético de 200 páginas, con 5 viñetas y 8 textos por página:

| Contenido | Tamaño | Comprimido (ZIP) |
|---|---|---|
| JSON único, 1 idioma | 386 KB | 73 KB |
| JSON único, 3 idiomas | 556 KB | 178 KB |
| JSON único, 10 idiomas | 1,1 MB | 471 KB |
| **Separado**: estructura | 290 KB | 45 KB |
| **Separado**: cada traducción | ~90 KB | ~25–48 KB |

- Leer el JSON de 1,1 MB tarda unos 5 ms en un Mac (M-series).
- Las imágenes de un tomo ocupan entre 50 y 150 MB, así que el manifiesto es irrelevante en tamaño.
- El punto débil es un parser en Lua puro en un e-reader. Es una estimación de orden de segundos para 1 MB, **sin medir en un dispositivo**. Con la separación por traducción, el lector solo carga unos 380 KB.
- No hace falta dividir la estructura por páginas o capítulos.

### Una IA preparando cómics con el MCP (D38)

25 páginas interiores en español, elegidas entre las de más bocadillos: 5 de Akira, Evangelion y Marvel, y 5 tramos de 4.400–6.700 px de Solo Leveling y Torre de Dios. Mismo encargo para todos: viñetas, bocadillos, OCR y transcripción revisada. La línea base sin IA (detección y OCR de koma-js) tarda ~1,3 s por página.

La transcripción se puntúa contra una referencia: los textos en que coinciden Opus 5.5 con esfuerzo alto y Codex en la primera tanda, comprobados contra la imagen donde había dudas (un texto en que los dos se equivocaban, «¡SÍ!!», se corrigió a mano). Un bocadillo separado en dos regiones cuenta como bueno si las partes suman el texto. Se midió dos veces: antes y después de afinar las instrucciones del MCP para la fidelidad (D38). En las 20 páginas que completaron todos (sin Akira), con 238 textos de referencia:

| Modelo (cliente) | Esfuerzo | Acierto antes | Acierto ahora | Mal / faltan ahora | Por página ahora | Coste por página ahora |
|---|---|---|---|---|---|---|
| Opus 5.5 (Claude Code) | alto | 99,6 % | 99,6 % | 0 / 1 | 86 s | 0,57 $ (API) |
| gpt-6.2-sol (Codex) | medio | 99,6 % | 99,6 % | 1 / 0 | 43 s | ~4 % del cupo semanal de ChatGPT Plus por las 25 |
| Sonnet 5.5 (Claude Code) | alto | 97,1 % | 99,6 % | 1 / 0 | 74 s | 0,25 $ (API) |
| Opus 5.5 (Claude Code) | medio | 99,2 % | 99,2 % | 1 / 1 | 66 s | 0,40 $ (API) |
| Sonnet 5.5 (Claude Code) | medio | 95,0 % | 98,7 % | 2 / 1 | 45 s | 0,19 $ (API) |
| Gemini 4 Hydrogen (Antigravity) | medio | 91,6 % | 97,9 %* | 1 / 2* | 66 s | todo el cupo semanal gratuito por unas 20 páginas |

- Con Akira (25 páginas, 298 textos), ahora: Codex 99,7 %, Opus alto y medio 99,3 %, Sonnet alto 97,7 % y Sonnet medio 97,0 %. Akira, rotulado a mano, es lo que más cuesta a Sonnet: letras de menos («SNF» por «SNIF», «BARBILLAA» por «BARBILLAAA») y algún bocadillo o palabra que se salta. «HMMM..» y «FUAAAH..» se dan por buenos con dos o tres puntos: la imagen no deja decidir.
- Las instrucciones nuevas mejoran sobre todo a Sonnet (con esfuerzo alto, de 6 errores a 1; con medio, de 11 a 2) y no cambian a Opus ni a Codex, que ya estaban en el techo. Todos separan ahora los bocadillos pegados (Codex 21, Opus medio 15) y revisan más de cerca, así que tardan y gastan algo más: Opus alto pasa de 0,43 a 0,57 $ por página (19,6 M de tokens de entrada, antes 11,8 M) y Opus medio, de 0,35 a 0,40 $.
- Cupo de Claude Max 5x con las instrucciones nuevas: Sonnet medio, ~5 % del bloque de 5 h por las 25 páginas sin mover el semanal; Opus alto, Opus medio y Sonnet alto juntos (75 páginas, ~30 $ a precio de API), ~27 % del bloque de 5 h y ~3 % del semanal. Codex, otra vez ~4 % del semanal de ChatGPT Plus por las 25.
- Páginas por cupo, aproximadas (el cupo se ve en porcentajes enteros; en Claude, el ~1 % del semanal por cada ~10 $ de API se reparte según el coste de cada modelo, con un margen de ±30 %). En la columna de 20 $, Max 5x (100 $ al mes) cuenta como cinco veces Plus (20 $):

  | Modelo y esfuerzo | Páginas por 1 % del semanal | Páginas a la semana por cada 20 $ de suscripción al mes |
  |---|---|---|
  | Sonnet 5.5 medio (Max 5x) | ~52 | ~1.040 |
  | Sonnet 5.5 alto (Max 5x) | ~40 | ~800 |
  | gpt-6.2-sol medio (ChatGPT Plus) | ~6,25 | ~625 |
  | Opus 5.5 medio (Max 5x) | ~25 | ~500 |
  | Opus 5.5 alto (Max 5x) | ~18 | ~360 |
  | Gemini 4 Hydrogen medio (cuenta gratuita) | ~0,27 | — (unas 25 páginas a la semana) |

  A igual precio, Codex rinde más que Opus (un 25 % más que Opus medio y un 75 % más que alto, con la misma calidad) y algo menos que Sonnet alto (~30 %, dentro del margen), que empata en calidad sin Akira pero falla más en la letra a mano. En Claude frena antes el bloque de 5 h: 1 % del semanal es ~9 % del bloque, y un bloque da para ~200 páginas con Opus alto, ~280 con Opus medio, ~450 con Sonnet alto y ~580 con Sonnet medio. El límite de 5 h de Codex no se midió.
- Tiempos de la segunda tanda con 15 procesos de Claude y Codex a la vez en el mismo equipo (la primera, con 5 o 10): algo inflados. El coste de Claude es el equivalente a precio de API: con una suscripción sale del cupo.
- Tokens por las 25 páginas, primera tanda: Opus alto 11,8 M de entrada (94 % en caché) y 158.000 de salida; Codex, 6,5 M (95 % en caché) y 42.000.
- Lo más caro es un webtoon con muchos bocadillos: Torre de Dios, unos 25 por tramo, costó 5,5 $ los 5 tramos con Opus alto y 2,1 $ con Sonnet alto.
- Las viñetas quedan casi iguales con todos (170–177).
- Gemini medio con las instrucciones nuevas (2026-12-08): con el cupo semanal gratuito completo hizo 4 de los 5 cómics (20 páginas; Torre de Dios se quedó sin cupo, por eso el asterisco: Evangelion, Marvel y Solo Leveling, 140 textos). Ahí, del 97,1 % al 97,9 %, como Sonnet medio (97,9 %) y por debajo de Sonnet alto y Codex (99,3 %). En Akira, que antes se cortaba con un error 400 de Google, el 96,7 %: mejor que Sonnet medio y alto (90,0 % los dos) y por debajo de Codex (100 %). Gasta entre un 16 y un 26 % del cupo semanal por cómic de 5 páginas. Antes del cambio, en la tira larga de Torre de Dios se saltaba textos pequeños.
- Codex otra vez (2026-12-08), con el MCP de D40 (detección de texto con el modelo): el mismo acierto (99,7 % con Akira), sin dejar ningún bocadillo unido (antes 2), 50 s por página (con otras pruebas a la vez en el equipo), 8,3 M de tokens de entrada (antes 7,2 M) y otra vez ~4 % del cupo semanal de ChatGPT Plus por las 25 páginas (del 92 % al 88 %).
- OCR sin IA (koma-js), con la región de la referencia, por alto de la región: el error por letra era del 72 % en los textos de menos de 60 px (sobre todo cartelas y pensamientos de Torre de Dios: texto claro sobre fondo oscuro, en regiones ajustadas a una línea), del 13 % en los de 60–120 px y del 11 % en los de 120–250 px. Tras invertir el texto claro sobre oscuro, releer con margen las regiones ajustadas y ordenar las líneas por filas, 24 %, 6 % y 4 %. Lo que queda en los pequeños son onomatopeyas sueltas (TAP, TUC). La detección automática, en cambio, solo encuentra 2 de esos 17 textos pequeños: no busca cartelas oscuras.
- Detección de texto sin IA, en las 25 páginas (298 textos), con el modelo PP-OCRv5 det (D40); «encontrados» = textos de la referencia que caen en alguna región detectada:

  | Variante | Encontrados | Pequeños (<60 px) | Regiones falsas | Error del OCR por letra | Tiempo por página (CPU) |
  |---|---|---|---|---|---|
  | Detector clásico (antes) | 78 % | 2/17 | 19 | 17,9 % | 83 ms |
  | Heurística para texto claro sobre oscuro (descartada) | 79 % | 5/17 | 22 | 17,4 % | 168 ms |
  | Modelo mobile, 960 px | 93 % | 15/17 | 132 | 14,1 % | +88 ms |
  | Modelo mobile, 1280 px | 95 % | 16/17 | 76 | 12,9 % | +199 ms |
  | Modelo mobile, 1280 px, filtro de trocitos | 95 % | 16/17 | 31 | 12,9 % | +199 ms |
  | **Lo elegido: lo anterior y las dudosas comprobadas con el OCR** | **93 %** | **14/17** | **10** | **12,9 %** | **+235 ms** |
  | Modelo server, 960 px | 94 % | 13/17 | 53 | 12,8 % | +1.006 ms |

  Después (2026-12-08): los bocadillos pegados. De las 326 regiones, 7 juntaban textos de bocadillos distintos (15 textos): dos bocadillos que se tocan y el detector clásico ve como uno, y líneas de bocadillos vecinos que la agrupación del modelo une. Con los píxeles de la página, dos líneas separadas por un trazo oscuro (el contorno de un bocadillo, el borde de una viñeta) no se juntan, y un bocadillo con dos grupos así, o con dos bloques de texto uno al lado del otro y un hueco ancho entre ellos, se parte en dos por ese hueco; en vertical no, porque dentro de un bocadillo puede haber mucho hueco entre líneas. Quedan 2 de 7, con los mismos textos encontrados (93,6 %), las mismas falsas y el OCR de principio a fin del 12,9 % al 12,4 % de error. En el OCR, las letras en diagonal o en vertical (onomatopeyas) se enderezan si en horizontal no se lee nada, y se acepta un número corto leído con mucha seguridad («04»): pocas mejoras («Veamos», «04», algo de «BUSCA BUSCA») y ninguna pérdida; las onomatopeyas de pincel (SNIF, TCHAC, TAP) siguen sin leerse.
  Por tramo de webtoon, unos 0,7 s. En la GPU (WebGPU en Node, Mac con A18 Pro) el modelo mobile tarda 143 ms por página frente a 199 en la CPU, y en Chrome 141 frente a 720 (un hilo); por eso «automático» mide en cada equipo y elige. La CPU y la GPU dan exactamente las mismas líneas.
- Revisión dirigida, primera tanda: Sonnet con esfuerzo alto, al señalarle 22 regiones (11 con error y 11 bien), corrigió 10 errores y estropeó 1 texto bueno.

---

## 11. Arquitectura técnica prevista

Es un plan, no algo cerrado. Se revisará al empezar a programar.

El proyecto se reparte en varios repositorios (decisión D24):

```
Klausus/koma  ← este repositorio: qué es un archivo Koma correcto
├─ especificación, esquemas, tabla de alias, ejemplos, hoja de ruta
├─ pruebas de conformidad (archivos válidos/inválidos + resultado esperado)
├─ vectores de comportamiento (alias, selección de traducción,
│  rectángulos, posición en la tira) que comparten TODAS las implementaciones
└─ validador de referencia (koma-validate: librería + línea de comandos)

Klausus/koma-js  ← librería TypeScript para aplicaciones
├─ lectura de CBZ en streaming, manifiesto y traducciones
├─ geometría, selección de traducción, desbordamiento de la tira
├─ importadores: ACBF, Divina, ComicInfo.xml, Mokuro, PanelReader, EPUB, PDF,
│  carpetas de imágenes y CBZ/CBR sin koma.json (cómic/manga ltr o rtl, y webtoon)
└─ detección de viñetas y de bocadillos, y escritura de CBZ con ComicInfo.xml
        │
        ├────────────────────────┐
        ▼                        ▼
Klausus/koma-studio        Klausus/koma-reader
una PWA, dos modos (D41):  lector nativo, si hace falta
├─ editor: viñetas,        ├─ escritorio: Tauri
│  bocadillos, OCR,        └─ móvil: Tauri Mobile o Capacitor
│  traducciones, validación
├─ lector web
└─ escritorio: Tauri

Klausus/koma-koplugin  ← plugin de KOReader en Lua, independiente
                          (se instala como carpeta koma.koplugin;
                          nivel 1, y nivel 2 si es viable)

App nativa Android: solo si hace falta el SDK de BOOX para la tinta electrónica.
```

- **Por qué TypeScript y web primero:**
  - el editor va a ser web de todas formas;
  - una sola librería sirve al editor, al lector web, al escritorio y al móvil;
  - los importadores se comparten entre el editor y el lector.
- **Por qué el validador va en este repositorio:** es la especificación hecha ejecutable. Un cambio de formato es un único PR que toca a la vez la especificación, el esquema, el validador y las pruebas. Separarlos permitiría que se desincronizaran, que es lo que le pasó a ACBF.
- **Por qué las pruebas compartidas:** la librería TypeScript y el plugin en Lua ejecutan los mismos vectores (entrada → resultado esperado), así se comportan igual sin compartir código. Es el modelo de CommonMark y JSON Schema.
- **Alternativa descartada por ahora:** un núcleo en Rust compilado a WASM y a nativo. Es más limpio, pero bastante más trabajo para un proyecto que empieza pequeño. Se puede reconsiderar si el rendimiento lo pide.
- **KOReader:** plugin en Lua puro que lee `koma.json` y hace zoom al rectángulo contenedor de cada viñeta. *Pendiente de verificar:* el parser JSON nativo de KOReader y cómo encaja con su zoom de viñeta actual.
- **Detección automática en el editor** (hecha, en `koma-js` y `koma-studio`):
  - viñetas por zonas de tinta separadas por huecos, con orden de lectura por cortes X-Y según el `readingDirection`;
  - bocadillos y cartelas por zonas claras cerradas con letras dentro, usando el tamaño de letra del rotulado para no confundirlos con el dibujo;
  - OCR con PaddleOCR (D28);
  - mapas de profundidad con Depth Anything V2 Small (D30).

  Todo propone y el usuario corrige. manga-ocr queda para el japonés vertical en la aplicación de escritorio.

### Cálculo de la profundidad por equipo

Solo calcula el editor. El lector pinta el paralaje con WebGL2, sin modelo, en cualquier equipo y también en el móvil. El móvil no calcula mapas: es solo para leer.

**Modelos** (Depth Anything V2 Small, Apache-2.0), instalados como el OCR y solo los que el equipo vaya a usar:

| Modelo | Tamaño | Para |
|---|---|---|
| fp16 ONNX (onnx-community) | 50 MB | GPU con `shader-f16` |
| fp32 ONNX (onnx-community) | 99 MB | GPU sin `shader-f16` |
| int8 ONNX (onnx-community) | 27 MB | CPU |
| Core ML fp16 (Apple) | 48 MB | Neural Engine del Mac, en la aplicación de escritorio |

**Qué se usa en cada equipo.** Las cifras de Mac están medidas; el resto es lo esperado según lo que soporta cada plataforma, y se comprueba en cada equipo.

| Equipo | Web y PWA | Aplicación de escritorio (Tauri) |
|---|---|---|
| Mac con Apple Silicon | GPU con WebGPU, fp16 (0,61 s por página) | Neural Engine con Core ML (unos 0,15 s); si falla, GPU en la webview |
| Mac con Intel | GPU con WebGPU | GPU en la webview |
| Windows con GPU (NVIDIA, AMD, Intel, también integradas) | GPU con WebGPU (Direct3D 12) | GPU en la webview (WebView2, el mismo código) |
| Windows o Linux sin GPU útil | CPU, varias páginas a la vez, int8 | ONNX Runtime nativo en la CPU, varias páginas a la vez |
| Linux con GPU | GPU con WebGPU si el navegador lo tiene activo para esa GPU; si no, CPU | ONNX Runtime nativo con WebGPU (Vulkan): WebKitGTK no tiene WebGPU |
| Windows o Linux con NPU | GPU o CPU | GPU o CPU; la NPU, posible mejora futura |

**Elección automática y ajustes:**
- Se mira qué hay: un adaptador WebGPU real (no el emulado por software), si admite `shader-f16`, cuántos núcleos tiene la CPU y si se está en la web o en la aplicación de escritorio.
- Se elige lo mejor disponible: Neural Engine (Mac, escritorio), GPU fp16, GPU fp32, CPU.
- La primera vez se comprueba el resultado. Si la GPU da valores anómalos o va más lenta que la CPU (por ejemplo, GPU antiguas con fp16 lento), se pasa a la CPU y se recuerda.
- En Ajustes se ve qué admite el equipo y se puede elegir otra vía, el modelo y cuántas páginas calcular a la vez en la CPU.

**Medidas** (Mac con A18 Pro, 8 GB, 20 páginas de Akira con 94 viñetas):

| Cómo | s por página |
|---|---|
| Navegador, CPU, 1 hilo, int8 | 6,4 |
| Navegador, CPU, 5 hilos para una página, int8 | 3,1 |
| Navegador, GPU con WebGPU, fp32 | 0,78 |
| Navegador, GPU con WebGPU, fp16 | 0,61 |
| Nativo, CPU, 1 hilo, int8 | 2,1 |
| Nativo, CPU, 5 páginas a la vez, int8 | 0,96 |
| Nativo, GPU con WebGPU, fp16 | 0,73 |
| Nativo, Core ML, Neural Engine (modelo de Apple) | unos 0,15 (34 ms por viñeta) |

Calidad frente a fp32 en la CPU (diferencia media en niveles de gris, dentro de las viñetas): fp16 en la GPU, 1; int8, 10 (algo más suave); Core ML, 17 (distinto, no peor: estira cada viñeta a su entrada fija de 518×392); q4f16, 19 (borroso, descartado).

---

## 12. Hoja de ruta

### Hecho

- [x] Análisis del planteamiento inicial y del estado del arte.
- [x] Análisis de ACBF y Divina, verificado contra el código fuente.
- [x] Especificación 0.1 del núcleo (borrador): [`spec/koma-0.1.md`](../spec/koma-0.1.md).
- [x] Esquemas JSON del manifiesto y de los ficheros de traducción.
- [x] Tabla normativa de alias de idioma.
- [x] Ejemplos: mínimo, capítulo suelto, tomo de manga con 5 traducciones y episodio de webtoon (manhwa). Todos pasan la validación del esquema. Las reglas semánticas solo se han comprobado en el tomo y en el webtoon, con scripts provisionales.

### Fase 0: preparar el repositorio

- [x] Licencias: texto con CC BY 4.0; código, esquemas, datos y ejemplos con MIT o Apache-2.0 ([`LICENSE.md`](../LICENSE.md)).
- [x] URL pública de los esquemas: `https://klausus.github.io/koma/schema/...`, en el repositorio `github.com/Klausus/koma`.
- [x] Guía de contribución y proceso para cambiar el formato ([`CONTRIBUTING.md`](../CONTRIBUTING.md)), y registro de cambios ([`CHANGELOG.md`](../CHANGELOG.md)).
- [x] Repositorio git local con el primer commit (autor `Klausus <koma@klausus.dev>`).
- [x] Publicado: repositorio público https://github.com/Klausus/koma, con GitHub Pages sirviendo los esquemas en la URL de sus `$id` (https://klausus.github.io/koma/schema/).

### Fase 1a: validador y pruebas (este repositorio)

- [x] Validador de referencia `koma-validate` ([`validator/`](../validator/)): los dos esquemas + reglas S1–S23, sobre un `koma.json` suelto, una carpeta o un CBZ (con sus ficheros externos).
- [x] Pruebas de conformidad ([`tests/conformance/`](../tests/conformance/)): 36 casos válidos e inválidos con el resultado esperado, más casos de CBZ construidos en memoria.
- [x] Vectores de comportamiento ([`tests/vectors/`](../tests/vectors/)): alias e idiomas, rectángulos contenedores, posición en la tira.
- [x] Tabla normativa de respaldo regional ([`spec/data/lang-fallback-0.1.json`](../spec/data/lang-fallback-0.1.json), de CLDR 49) y vectores de selección de traducción (28 casos).
- [x] CI con GitHub Actions: en cada cambio, comprobación de tipos, conformidad, vectores, CBZ y ejemplos.
- [x] Corrección automática (`koma-validate --fix`): BOM, alias y mayúsculas de idioma, decimales. Edita solo los valores afectados (no reformatea), no escribe si introduciría errores nuevos y nunca modifica un CBZ: genera `<nombre>.fixed.cbz`.
- [x] Ejemplo con imágenes reales: *Pepper&Carrot*, episodio 1 (CC BY 4.0), generado con [`tools/peppercarrot/`](../tools/peppercarrot/build_example.py). Se valida como carpeta y como CBZ.
- [x] Webtoon derivado de Pepper&Carrot ([`examples/peppercarrot-ep01-webtoon/`](../examples/peppercarrot-ep01-webtoon/)): 8 tramos cortados entre viñetas, una viñeta alta partida como desbordamiento real (spec §6.5.1), y traducciones idénticas a la versión por páginas.
- [ ] Manga con imágenes reales. *Black Jack ni Yoroshiku* queda descartado: las condiciones de uso del autor ya no se pueden consultar, porque su web ha desaparecido. *Ubunchu!* no tiene licencia verificable (la página oficial da 404 y las fuentes dicen CC BY-NC o CC BY-SA): solo se usaría con un script de descarga local, sin incluirlo en el repositorio, cuando haya una fuente estable.

### Fase 1b: librería `koma-js` (repositorio aparte)

- [x] Lectura de CBZ bajo demanda (lector de ZIP propio con ZIP64, CRC32 y límites), desde bytes, `Blob`/`File`, disco o HTTP con `Range`; carga del manifiesto y las traducciones con lectura tolerante y ficheros externos.
- [x] Geometría, selección de traducción y desbordamiento de la tira, pasando los vectores de este repositorio (submódulo fijado).
- [x] Línea de comandos `koma info`.
- [x] Repositorio público `Klausus/koma-js`, con CI.
- [ ] Publicar el paquete `koma-js` en npm.

### Fase 2: importadores (en `koma-js`)

Hechos en `koma-js` 0.1.0, validados con `koma-validate` en sus pruebas: carpetas/CBZ/CBR sin `koma.json` (`koma import`), el índice desde `ComicInfo.xml` y el webtoon con detección de viñetas.

- [x] ACBF → Koma (`koma import` lo reconoce solo), incluida la etiqueta no estándar `<reading-direction>`. Probado en local con *Craphound*, el ejemplo oficial de ACBF (licencia no comercial, no incluido): 151 viñetas y 546 zonas de texto en dos idiomas, válido sin avisos. Reveló un hueco de la especificación, ya resuelto: el texto sin fondo (`style.background: "none"`).
- [x] Divina → Koma (`koma import` lo reconoce solo en carpetas, `.divina` y CBZ con `manifest.json`), con Guided Navigation para viñetas y bocadillos, y lo que solo existe en el reproductor (`presentation.continuous`, transiciones). Probado en local con el ejemplo de cómic accesible de Readium (*Pepper&Carrot*): 8 páginas y 29 viñetas, válido sin avisos. Reveló un hueco: descripciones de accesibilidad y textos sin posición (pregunta abierta nº 8).
- [x] CBZ + ComicInfo.xml → Koma básico (`unit`, `series`, índice a partir de los `Bookmark`, con ids estables `ch-<n>`), dentro del importador de `koma-js`.
- [x] Mokuro → Koma (regiones de texto + texto japonés): `koma import` acepta el `.mokuro` o el volumen con su `.mokuro` al lado. Probado en local con el volumen de prueba del repositorio de Mokuro: 6 páginas y 68 regiones, válido sin avisos, con las regiones encajadas sobre el texto.
- [x] PDF → Koma (páginas-imagen extraídas sin recomprimir; las demás, renderizadas con PDFKit en macOS, o con pdftoppm, mutool o Ghostscript). Probado en local con un PDF comercial de 39 páginas: el CBZ ocupa lo mismo que el PDF.
- [x] Datos de catálogo en Koma (D26): sinopsis por idioma (obra, publicación y capítulo), autoría con roles, categorías, géneros y etiquetas libres; vocabularios en `spec/data/vocabulary-0.1.json`.
- [x] `ComicInfo.xml` coherente con `koma.json` en cada CBZ que se escribe (o el original actualizado), para que los lectores que no conocen Koma muestren serie, número, portada, dobles páginas y capítulos.
- [x] EPUB → Koma (cómic o manga en EPUB, sobre todo de diseño fijo, como los de KCC): páginas sin recomprimir, sentido de lectura, posición en la doble página, índice, serie y portada. El "Panel View" de KCC no se importa: es una rejilla fija, no viñetas. Probado con EPUB sintéticos; falta probarlo con EPUB reales.
- [x] PanelReader → Koma: el JSON de viñetas del plugin de KOReader `Kaito0/panelreader.koplugin` (junto al cómic, o pasado directamente), con todas sus variantes y los capítulos como índice.
- [x] Transformación opcional de las imágenes al importar: formato (JPEG, PNG, WebP), calidad, tamaño máximo y escala de grises, a mano o con presets (`tablet`, `movil`, `ereader-bn`, `ligero`). Las coordenadas proporcionales hacen que viñetas y regiones no cambien.
- [x] Carpeta de imágenes, CBZ o CBR sin `koma.json`, de cómic o manga → Koma `paged`, eligiendo la dirección de lectura: izquierda a derecha (`ltr`) o derecha a izquierda (`rtl`). **El CBR es solo una entrada del importador**: se convierte a CBZ con `koma.json`, porque Koma exige `.cbz` (spec §2.1). Nunca se escribe un CBR con datos Koma, y los lectores Koma no tienen que saber abrir CBR. Para descomprimir RAR conviene una librería de licencia libre, como libarchive (BSD), en lugar de `unrar`, cuya licencia no es de código abierto. Páginas en orden natural de nombre, `width`/`height` leídos de las imágenes, `readingDirection` deducida de `ComicInfo.xml` si existe (`<Manga>YesAndRightToLeft</Manga>`), y dobles páginas detectadas por proporción (imagen más ancha que alta → `spread: true`).
- [x] Carpeta de imágenes de webtoon → Koma `scrolled` (`koma import --webtoon`). Los tramos se conservan intactos, sin recodificar; las viñetas se detectan por los huecos entre ellas a lo largo de la tira, y las que cruzan tramos se expresan con desbordamiento (spec §6.5.1). Volver a cortar los tramos entre viñetas pasa al editor (Fase 3) y, después, a `koma recut` y al MCP (D39).
- [x] OCR en `koma-js` (D36): el mismo que el del editor, en Node con ONNX Runtime (`koma ocr`: detecta los bocadillos si faltan, lee el texto, lo revisa con diccionario en español y lo escribe en la transcripción). Akira, 32 regiones en 3,4 s.
- [x] Servidor MCP (`koma mcp`, D36): una IA abre el cómic, ve las páginas con lo marcado, detecta y corrige viñetas y bocadillos, pasa el OCR, revisa los textos, traduce, completa ficha e índice, valida y guarda.
- [x] Profundidad en `koma-js` (D37): `koma depth` y, en el MCP, `calcular_profundidad` y `ver_profundidad`; el dibujo del paralaje (`createParallax`) para cualquier lector web.
- [x] MCP medido con Claude Code, Codex y Antigravity: acierto y coste por página (D38, §10).
- [x] Volver a cortar la tira fuera del editor: `koma recut` y, en el MCP, `ver_tira` y `cortar_tira` (D39).
- [x] Detección de texto con un modelo (PP-OCRv5 det) en koma-js, koma ocr, el MCP y koma-studio, en la GPU o la CPU según lo que vaya más deprisa en cada equipo (D40).
- [x] MCP: `preparar_paginas`, lo automático en todo el cómic de una vez (viñetas, textos, OCR y profundidad), por tandas de tiempo máximo y con la estimación de lo que tardaría, como la pantalla «Preparar las páginas» del editor. En Akira (5 páginas, las cuatro tareas): unos 13 s en dos llamadas, estimados 14 s.
- [ ] MCP: Gemini en Torre de Dios cuando se renueve el cupo.
- [ ] *(Futuro, opcional)* MCP en remoto para ChatGPT (escritorio o web): pide un conector publicado en internet, no un servidor local como Codex, que ya lo cubre con la misma cuenta.
- [ ] *(Deuda técnica, a revisar)* Detección: 2 de las 326 regiones de las 25 páginas de muestra siguen juntando dos bocadillos (Marvel p2, Evangelion p5): casi se solapan sobre dibujo de color, sin trazo continuo entre los textos ni hueco ancho; las reglas más agresivas que se probaron partían bocadillos buenos, sobre todo en Torre de Dios (D40, §10).
- [ ] *(Deuda técnica, a revisar)* OCR: las onomatopeyas de pincel (SNIF, TCHAC, TAP…) no se leen ni enderezadas; PP-OCRv5 no está entrenado para esa letra. Haría falta otro modelo o entrenar uno; mientras, las transcribe la IA (MCP) o quien edita.
- [ ] *(Futuro, opcional)* `koma import --webtoon --split-tall`: cortar las imágenes demasiado altas (por ejemplo, más de 8.192 px, límite de dibujo de muchos móviles) por los huecos entre viñetas. Sin pérdida en PNG; en JPEG exige recomprimir, así que solo bajo petición expresa. Por defecto, los tramos se conservan intactos y las imágenes altas las resuelve el lector dibujándolas por trozos.
- [ ] *(Por analizar)* Capítulos descargados con lectores Android de la familia Tachiyomi (Mihon, TachiyomiSY, Komikku). Estas apps guardan cada capítulo descargado como un CBZ (o una carpeta) con su propio `ComicInfo.xml`: título del capítulo, número, serie y traductor. A veces también parten las imágenes muy altas en trozos (`001__001.jpg`, `001__002.jpg`). Dos posibilidades que habría que estudiar cuando toque:
  - aprovechar ese `ComicInfo.xml` al importar cada capítulo (número de capítulo como `unit`, traductor como procedencia);
  - unir varios de esos CBZ de capítulo en un solo archivo Koma (un tomo), con su índice de capítulos.

### Fase 3: editor web (`koma-studio`)

Repositorio público [`Klausus/koma-studio`](https://github.com/Klausus/koma-studio), con CI (D27). Todo probado en local con tomos comerciales de manga, cómic americano y webtoon.

- [x] Abrir CBZ (Koma o no), carpetas de imágenes, EPUB, PDF, ACBF, Divina, y volúmenes de Mokuro o PanelReader; también un CBZ junto con sus datos externos.
- [x] Asistente de primeros pasos: lee todos los metadatos y pide confirmar o completar la obra, el tomo o capítulo, el tipo y el sentido de lectura, el idioma de las imágenes, los capítulos y los créditos, diciendo de dónde salió cada dato.
- [x] Dibujar y editar viñetas y regiones de texto (rectángulo, elipse, polígono), con cambio de forma y edición de vértices, orden de lectura visible, deshacer y rehacer.
- [x] Detección automática de viñetas (por página, en todas o en toda la tira de un webtoon) y de bocadillos y cartelas, según la dirección de lectura; el usuario solo corrige.
- [x] OCR para rellenar el texto original (D28), con corrección de los signos de apertura del español y de las palabras partidas con guion.
- [x] Gestión de traducciones: varias por idioma, con su procedencia y escritura; el original como referencia al traducir; vista previa del rotulado.
- [x] Vista de lectura viñeta a viñeta (también en webtoon), con la traducción elegida pintada encima.
- [x] Exportar el CBZ completo, o solo los datos junto al CBZ original: manifiesto externo y paquetes de traducción externos para las traducciones nuevas o cambiadas.
- [x] Validación en vivo con el validador de referencia, copia local para recuperar el trabajo, y aplicación instalable que funciona sin conexión.
- [x] Traducción automática como sugerencia (D35): Firefox Translations (Bergamot, en cualquier navegador y sin conexión), traductor de Chrome e IA local (Ollama, LM Studio, llama.cpp) en el equipo; Claude, OpenAI y Gemini (clave de API, o CLI en escritorio), DeepL y Google en la nube, con sugerencia bajo cada texto (Ctrl+Intro) y «Sugerir todo» marcado para revisar.
- [x] Traducción en paralelo: vista «Traducir» con todos los textos del cómic en orden de lectura, el original y la traducción en dos columnas, y la página encuadrada en la viñeta del texto (con el rotulado encima, si se quiere). Intro pasa al siguiente (también entre páginas), Mayús+Intro hace salto de línea; progreso, «solo los que faltan» y copiar el original.
- [x] Editar el índice de capítulos y la ficha en el propio editor: pestaña Índice (empezar, mover, renombrar y quitar entradas desde la página que se ve, con el título en la traducción activa) y diálogo Ficha (tipo y lectura, la obra, créditos y sinopsis), sin perder los textos en otros idiomas y con deshacer. Ya no hace falta volver al asistente.
- [x] Modo tira vertical (D34): ver la tira completa, y cortar o volver a cortar los tramos entre viñetas. Solo se rehacen las imágenes de los tramos que cambian; en un webtoon comercial de 22 tramos PNG, cortarlo en 46 lleva 6 s y el CBZ ocupa un 5 % más.
- [x] Profundidad (D30): calcular los mapas por página o para todo el cómic, en segundo plano; verlos sobre la página; aviso si las viñetas o los textos cambian después; guardarlos en `koma.pack` (o `.koma.pack` junto al CBZ); paralaje en la vista de lectura con ratón, dedo, giroscopio o automático. Sin efecto goma: el mapa se amplía afilando los saltos (sin guiarse por los colores, que romperían rótulos y tramas) y el hueco que deja una figura al moverse se rellena con el fondo.
- [x] Profundidad en la GPU (WebGPU, fp16 o fp32) y en la CPU con varias páginas a la vez, con elección automática según el equipo, paso a la CPU si la GPU falla o va lenta, y ajustes para cambiarla (D31). En un Mac con A18 Pro: 6 páginas en 5,7 s con la GPU y 19,6 s con la CPU.
- [x] Probado en Safari 26.4 y Firefox 154 en un Mac (2026-12-08, con WebDriver): el asistente de complementos, preparar las páginas con las cuatro tareas, la detección de texto y la profundidad en la GPU (WebGPU) y el lector con paralaje funcionan en los dos, sin errores. Ritmo por página en las 5 páginas de Akira (Chrome / Safari / Firefox): OCR 5,0 / 4,1 / 8,9 s; profundidad en la GPU 1,0 / 2,8 / 4,0 s; detección de texto en la GPU 141 / 185 / 203 ms. Arreglado: Firefox no da el nombre de la GPU (privacidad) y se tomaba por «sin WebGPU»; Safari da 4 núcleos aunque haya más (también por privacidad), así que en la CPU van menos páginas a la vez.
- [ ] Probar la profundidad y la detección de texto en equipos Windows y Linux, con y sin GPU.
- [x] OCR en workers, con varias páginas a la vez (D32): 6 páginas de Akira, de 7,3 s a 4,2 s, y el editor no se bloquea mientras lee.
- [x] OCR en español con las reglas del rotulado y revisión opcional con diccionario por país (D33).
- [ ] Aplicación de escritorio con Tauri, con el servidor MCP sobre el cómic abierto en el editor (las mismas herramientas que `koma mcp`, con deshacer y viendo los cambios en directo, D36), con la sesión de las CLI para la traducción automática (Claude con `ant`, OpenAI, Gemini con Antigravity), DeepL sin proxy, y en Mac mirar de usar el traductor del sistema (framework Translation de Apple, macOS 15 o posterior: en el equipo, gratis, el mismo que Safari) mediante un plugin nativo, con manga-ocr como descarga voluntaria, y profundidad con el Neural Engine en Mac (Core ML), con WebGPU en la webview en Windows y con ONNX Runtime nativo en Linux (D31).
- [ ] *(Posible mejora futura)* Profundidad con la NPU en Windows y Linux (Qualcomm, Intel, AMD), con Windows ML u OpenVINO (D31).
- [ ] *(Más adelante)* Demo pública sin servidor (GitHub Pages).

### Fase 4: lectores (`koma-reader`, `koma-koplugin`)

- [x] Lector web (PWA) dentro de koma-studio (D41): al cargar pregunta si leer o preparar; niveles 1 y 2 (viñeta a viñeta o por páginas, con la traducción que se elija), paralaje `depth` (D30) con giroscopio, puntero o automático, y lecturas recientes que siguen por donde se iba. Probado en Chrome, Safari y Firefox en un Mac (2026-12-08).
- [x] Lector web: traducción automática al leer, desde la transcripción del cómic, con el motor de Ajustes o, si no hay ninguno, el traductor del navegador o Firefox Translations; se guarda en el navegador. «Leídos hace poco» se reabre con un clic en Chrome y Edge (acceso al archivo guardado); en Firefox y Safari se elige otra vez el archivo. Probado en Chrome, Safari y Firefox en un Mac (2026-12-08); el traductor integrado de Chrome, a mano (2026-12-09): bajo control de un programa de pruebas no descarga su modelo.
- [ ] Escritorio (Tauri) y móvil (Tauri Mobile o Capacitor).
- [ ] Plugin de KOReader: nivel 1, y nivel 2 si es viable.
- [x] Modo E Ink en el lector web: blanco y negro, sin animaciones ni paralaje, y limpieza de la pantalla cada 1, 5 o 10 pasos; se activa solo con `update: slow`.
- [ ] Modo E Ink en el plugin de KOReader (refresco controlado con el de KOReader).

### Fase 5: publicación

- [ ] Traducir la especificación al inglés.
- [ ] Publicar la 0.x para recibir comentarios de las comunidades: KOReader, scanlation, Komga y Kavita, Mokuro.
- [ ] Contactar con Komga, Kavita y Mihon por si quieren leer `koma.json`.

### Fase 6: extensiones

`depth` (D30) ya está en la especificación. Las demás, por este orden (detalle en [§13, "Extensiones futuras"](#13-extensiones-futuras)): `variants` → `overlays` → `notes` → `motion` → `audio` → `branching` → `rich-text`.

- [x] Paralaje con seguimiento de la cara por la cámara (`depth`, D30), opcional: en el lector de koma-studio, «Profundidad: cámara». UltraFace RFB-320 (ONNX Model Zoo, Apache-2.0, 1,3 MB) en un worker con ONNX Runtime en la CPU, unas 20 veces por segundo (13–19 ms por fotograma en un Mac con A18 Pro); la imagen no sale del equipo. Probado en Chrome con una cámara simulada (la postura sigue a la cara) y a mano con una cara real, y en Firefox y Safari (instalar, encender, avisar si no hay nadie, apagar al cambiar de modo) (2026-12-09).

---

## 13. Extensiones futuras

| Extensión | Qué añade | Degradación |
|---|---|---|
| `variants` | Versiones alternativas de página por *tags* abiertos y combinables (`color: bw`, `resolution`...). | Imagen base. |
| `overlays` | Imágenes superpuestas en posiciones concretas: rotulado ya maquetado por traducción (`lettering: "overlay"`), partes redibujadas, condiciones por traducción o variante. | Se ignoran. |
| `notes` | Notas, glosario y referencias enlazadas desde regiones o textos. Notas de traductor dentro de cada fichero de traducción. | Se ignoran. |
| `motion` | Transiciones entre viñetas con entrada y salida separadas (`cut`, `fade`, `slide`, `push`, `pan-zoom`), y animación ligada al scroll para webtoon. | `cut`. Obligatorio en tinta electrónica y en doble página. |
| `audio` | Ambiente en bucle o efectos por obra, página o viñeta. | Silencio. |
| `branching` | Saltos de "elige tu aventura", por `id`. | Lectura lineal. |
| `rich-text` | Énfasis y estilos dentro del texto, como rangos (no marcado). | Texto plano. |

Las imágenes de las extensiones van en `koma.pack` (D30), de momento de forma provisional (pregunta 1 de [§14, "Preguntas abiertas"](#14-preguntas-abiertas)).

---

## 14. Preguntas abiertas

1. **Recursos de las extensiones.** Adoptado de forma provisional: `koma.pack`, un ZIP sin comprimir dentro del CBZ (D30, spec §2.5). Falta comprobar que los lectores reales lo ignoran (KOReader, CDisplayEx, YACReader, Komga...), y decidir si los recursos pesados (variantes, audio) van también ahí.
2. **Encuadre explícito de viñeta** (`view`) para viñetas muy grandes o para centrar un detalle.
3. **Huellas de las imágenes** (`sha256`) en manifiestos y paquetes externos, para detectar que el CBZ no coincide (otra edición, otra paginación).
4. **Orden de lectura de textos por viñeta**, además del orden global de la página.
5. **Regiones que solo usa una traducción.** En 0.1 el manifiesto contiene la unión de todas. ¿Basta?
6. **KOReader:** comprobar su parser JSON nativo, su zoom de viñeta actual y el rendimiento real en un Kobo o PocketBook.
7. **Traducciones de la portada y otros textos fuera de `texts`** (título en la portada rotulada, créditos...). ¿Basta con tratarlos como regiones `sign` o `caption`?
8. **Accesibilidad: descripciones de viñeta y transcripción** (textos sin posición). Lo reveló el importador de Divina: Guided Navigation los tiene y Koma 0.1 no puede guardarlos. Ver spec, Apéndice C.

---

## 15. Riesgos

| Riesgo | Mitigación |
|---|---|
| **Adopción** (el problema del huevo y la gallina) | Compatibilidad CBZ desde el primer día, importadores, editor con detección automática y comunidades concretas como primer público (scanlation, Mokuro, KOReader). |
| **Trabajo para crear archivos** (nadie dibuja 200 páginas de viñetas a mano) | Detección automática + OCR, con el usuario solo corrigiendo. |
| **Crecimiento descontrolado del formato** | Núcleo pequeño, extensiones con degradación obligatoria, y la regla "si no cabe en Lua, no es core". |
| **Un solo mantenedor** (lo que acabó con ACBF y Divina) | Gobernanza y guía de contribución desde la fase 0, especificación publicada en inglés y validador automático. |
| **Herramientas que se desvían de la especificación** | Esquema estricto, CI y batería de pruebas compartida. |
| **Contexto legal** | Koma es un formato neutro. Los paquetes de traducción externos no contienen imágenes, pero su uso con obras con derechos depende de cada usuario y jurisdicción. Los ejemplos del proyecto usarán solo obras libres. |

---

## 16. Referencias

- **ACBF:**
  - organización en GitHub: https://github.com/ACBF-Advanced-Comic-Book-Format (especificación, Viewer, Editor, Viewer for Android);
  - Launchpad (histórico): https://launchpad.net/acbf
- **Readium Divina:**
  - perfil: https://readium.org/webpub-manifest/profiles/divina
  - Web Publication Manifest: https://readium.org/webpub-manifest/
  - Guided Navigation: https://readium.org/guided-navigation/
  - reproductor: https://github.com/edrlab/divina-player-js
- **ComicInfo.xml** (Anansi Project): https://github.com/anansi-project/comicinfo
- **Kumiko:** https://github.com/njean42/kumiko
- **Mokuro:** https://github.com/kha-white/mokuro
- **KOReader:** https://github.com/koreader/koreader
- **BCP 47 / RFC 5646** (etiquetas de idioma): https://www.rfc-editor.org/rfc/rfc5646
- **CLDR parent locales** (herencia regional): https://github.com/unicode-org/cldr (`common/supplemental/supplementalData.xml`, `parentLocales`)
- **RFC 2119** (DEBE, DEBERÍA...): https://www.rfc-editor.org/rfc/rfc2119
