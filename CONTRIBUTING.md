# Cómo contribuir a Koma

Gracias por tu interés. Koma es un formato abierto y quiere que lo construya su comunidad: lectores, traductores, scanlators, autores y desarrolladores.

Antes de nada, lee [`docs/PROYECTO.md`](docs/PROYECTO.md). Explica los principios del formato y, sobre todo, **los errores de formatos anteriores que no queremos repetir**.

## Idioma

Mientras la especificación sea un borrador (0.x), se redacta en **español**. Antes de publicar la primera versión estable se traducirá al inglés, y a partir de ahí el inglés será la referencia. Puedes abrir issues y pull requests en español o en inglés.

## Tipos de contribución

| Quieres... | Haz esto |
|---|---|
| Informar de un error en la especificación, los esquemas o los ejemplos | Abre un issue con el texto exacto, el archivo y la sección. |
| Corregir una errata o una redacción confusa, **sin cambiar el significado** | Pull request directa. |
| Proponer un **cambio en el formato**: campo nuevo, regla nueva, cambio de comportamiento, extensión | Sigue el proceso de abajo. |
| Aportar ejemplos, sobre todo casos reales difíciles | Pull request con el ejemplo y la licencia del material (ver "Ejemplos"). |
| Contribuir código (validador, librería, importadores, editor, lectores) | Abre primero un issue para coordinar, salvo en arreglos pequeños. |

## Proceso para cambiar el formato

En Koma rige una regla por encima de todas: **si algo no está en la especificación y en el esquema, no existe**. ACBF y Divina acabaron con herramientas que se inventaban campos y con funciones documentadas solo en el código. Para evitarlo, todo cambio de formato sigue estos pasos.

1. **Propuesta.** Abre un issue con la etiqueta `propuesta` explicando:
   - **el problema:** el caso real que hoy no se puede expresar, con ejemplos de obras o flujos de trabajo;
   - **la solución propuesta**, con un fragmento de JSON;
   - **las alternativas** que has considerado y por qué las descartas;
   - **la degradación:** qué hace un lector que no conoce el cambio. Debe seguir funcionando;
   - **el impacto en KOReader:** ¿se puede implementar en Lua con un parser JSON y aritmética de rectángulos? Si no, probablemente es una **extensión** y no parte del núcleo.
2. **Discusión** en el issue hasta llegar a un acuerdo.
3. **Pull request** que cambie **a la vez**, en el mismo PR:
   - la especificación (`spec/koma-<versión>.md`);
   - los esquemas (`schema/`), si el cambio afecta a la estructura;
   - las reglas semánticas (spec §7), si añade comprobaciones que el esquema no puede hacer;
   - **al menos un ejemplo** en `examples/` que use el cambio y, si procede, casos inválidos que el esquema deba rechazar;
   - el [`CHANGELOG.md`](CHANGELOG.md);
   - el registro de decisiones de [`docs/PROYECTO.md`](docs/PROYECTO.md) (§9), si es una decisión de diseño.

   Un PR que cambie la especificación sin el esquema y los ejemplos, o al revés, no se acepta.
4. **Validación.** Todos los ejemplos válidos deben pasar los esquemas y las reglas semánticas, y los casos inválidos deben fallar con las reglas esperadas. Si el cambio añade o modifica una regla, actualiza también el validador (`validator/src/rules.ts`) y añade casos en [`tests/conformance/`](tests/conformance/). Compruébalo con `npm test` dentro de `validator/`. La integración continua lo repite en cada PR.

### Principios que todo cambio debe respetar

Versión completa en spec §1 y en [`docs/PROYECTO.md`](docs/PROYECTO.md) §8:

- El archivo sigue siendo un **CBZ válido**.
- **Solo datos en JSON.** Nada de XML, CSS, HTML ni código ejecutable.
- **Coordenadas normalizadas**, nunca píxeles.
- **Todo elemento nuevo tiene un `id` estable**, y las referencias se hacen por `id`, nunca por número de página o posición.
- **Vocabularios abiertos** (valores propios con `x-`), no listas cerradas.
- **Una sola forma de hacer cada cosa.**
- **Toda función define su degradación.**

### Versiones

- La especificación usa `MAYOR.MENOR`.
- Mientras la versión mayor sea 0, cualquier versión puede romper la compatibilidad, pero se anota en el `CHANGELOG.md`.
- A partir de la 1.0:
  - una versión **menor** solo añade campos opcionales, compatibles hacia delante;
  - todo cambio incompatible requiere una nueva versión **mayor**.

## Ejemplos

- Solo material creado para el proyecto o con **licencia libre** compatible: CC BY, CC BY-SA, CC0 o dominio público. Indica la obra, el autor y la licencia.
- **No** envíes páginas de obras con derechos, ni siquiera como prueba.
- Para casos de prueba sin imágenes (solo `koma.json`), las coordenadas pueden ser inventadas.

## Estilo de los ficheros

- JSON en UTF-8 sin BOM, con 2 espacios de sangría.
- Coordenadas con un máximo de 4 decimales.
- Etiquetas de idioma en forma canónica (`es-MX`, `pt-BR`, `zh-Hant`), sin alias (spec §4.4).
- En la especificación: RFC 2119 en mayúsculas (**DEBE**, **DEBERÍA**, **PUEDE**). Las referencias a secciones se escriben como enlaces con su nombre.

## Licencia de las contribuciones

Al enviar una contribución aceptas que se publique con la licencia del contenido al que contribuye: **CC BY 4.0** para el texto, y **MIT o Apache-2.0** para el código, los esquemas, los datos y los ejemplos. Ver [`LICENSE.md`](LICENSE.md).

## Conducta

Trata a los demás con respeto. Las críticas, a las ideas y no a las personas. Koma reúne comunidades muy distintas (editoriales, fansubs, autores, lectores, desarrolladores), y todas tienen cabida.
