# Licencias de Koma

Koma usa dos tipos de licencia, según el tipo de contenido.

| Contenido | Licencia | Fichero |
|---|---|---|
| **Texto** de la especificación y la documentación: `spec/*.md`, `docs/`, `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md` | [Creative Commons Atribución 4.0 Internacional (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.es) | [`LICENSE-CC-BY-4.0`](LICENSE-CC-BY-4.0) |
| **Todo lo demás**: esquemas JSON (`schema/`), tablas de datos (`spec/data/`), ejemplos (`examples/`) y todo el código fuente | **MIT o Apache-2.0**, a elección de quien lo use | [`LICENSE-MIT`](LICENSE-MIT), [`LICENSE-APACHE`](LICENSE-APACHE) |

Identificadores SPDX:

- texto: `CC-BY-4.0`
- código y datos: `MIT OR Apache-2.0`

## Por qué así

- **CC BY 4.0 para el texto.** Cualquiera puede copiar, traducir y adaptar la especificación, también con fines comerciales, siempre que cite la fuente.
- **MIT o Apache-2.0 para todo lo que se ejecuta o se incrusta en software.** Así los esquemas, las tablas de datos y el código se pueden integrar sin fricción en cualquier lector o herramienta:
  - comercial o libre;
  - incluido KOReader (AGPL-3.0) y proyectos GPL.

  Quien necesite la cesión de patentes de Apache-2.0 la tiene. Quien prefiera la simplicidad de MIT, o compatibilidad con GPLv2, usa MIT.
- **Implementar el formato no requiere ninguna licencia.** Leer o escribir archivos Koma es libre. Las licencias de arriba solo afectan a copiar los materiales de este repositorio.

## Contribuciones

Salvo que se indique lo contrario, toda contribución enviada a este repositorio se publica con la misma licencia que el contenido al que contribuye. Es decir: CC BY 4.0 para el texto, y MIT o Apache-2.0 para el código, los esquemas, los datos y los ejemplos. Ver [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Material de terceros

- **`spec/data/lang-fallback-0.1.json`** se deriva de datos de [Unicode CLDR](https://cldr.unicode.org/) (versión 49), © Unicode, Inc., distribuidos con la [Unicode License v3](https://www.unicode.org/license.txt). Esa licencia es permisiva y compatible con MIT y Apache-2.0; al redistribuir ese fichero debe conservarse este aviso.

- **`examples/peppercarrot-ep01/`** y **`examples/peppercarrot-ep01-webtoon/`** (obra derivada: las mismas páginas cortadas en tira vertical) contienen páginas de *Pepper&Carrot*, de David Revoy, y textos de sus traductores, publicados con [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). La atribución completa y los cambios realizados están en el README de cada ejemplo. Ese material **mantiene su licencia CC BY 4.0**; no se relicencia como MIT o Apache-2.0.

Los ejemplos solo incluyen contenido creado para este proyecto o con licencia libre. Si en algún momento se incorpora una obra de terceros, se indicará su licencia junto al ejemplo.
