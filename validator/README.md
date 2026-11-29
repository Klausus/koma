# koma-validate

Validador de referencia de Koma. Comprueba que un archivo Koma es correcto según la [especificación](../spec/koma-0.1.md):

- los dos **esquemas JSON** (manifiesto y ficheros de traducción);
- las **reglas semánticas S1–S23** (spec §7).

Admite tres entradas:

- un **CBZ**, teniendo en cuenta el manifiesto y los paquetes de traducción externos que haya junto a él (spec §2.3);
- una **carpeta** con `koma.json`;
- un **`koma.json`** suelto.

## Requisitos

Node.js 22.18 o posterior. Ejecuta TypeScript directamente, sin compilar.

## Uso

```sh
cd validator
npm install

node src/cli.ts mi-tomo.cbz
node src/cli.ts --manifest-only ../examples/manga-rtl
node src/cli.ts --json mi-tomo.cbz
```

| Opción | Efecto |
|---|---|
| `--manifest-only` | No exige las imágenes de página. Omite S5 (para imágenes), S13 y S15. Útil para ejemplos y pruebas que solo tienen JSON. |
| `--fix` | Corrige lo mecánico: BOM, etiquetas de idioma (S19: alias y mayúsculas) y decimales de las coordenadas (S17). Ver abajo. |
| `--dry-run` | Con `--fix`: muestra los cambios sin escribir nada. |
| `--json` | Salida en JSON: `[{ label, valid, issues: [{ rule, level, file, path, message }] }]`, más `changes` y `written` con `--fix`. |

### Corrección automática (`--fix`)

```sh
node src/cli.ts --fix --dry-run mi-tomo.cbz   # ver qué cambiaría
node src/cli.ts --fix mi-tomo.cbz             # aplicarlo
```

- **Ediciones puntuales:** cambia solo los valores afectados. El resto del fichero (sangría, orden, líneas) queda igual, así que el diff es mínimo.
- **Seguridad:**
  - después de corregir vuelve a validar, y si la corrección introdujera algún error nuevo no escribe nada;
  - una clave de idioma que chocaría con otra existente no se renombra: se avisa para corregirla a mano.
- **Dónde escribe:**
  - las carpetas y los ficheros externos junto al CBZ se corrigen en su sitio;
  - un **CBZ nunca se modifica**: se genera `<nombre>.fixed.cbz`, con `koma.json` como primera entrada y las imágenes sin recomprimir.

**Código de salida:**
- `0`: sin errores (puede haber avisos);
- `1`: hay errores;
- `2`: no se pudo leer alguna entrada.

En los resultados, `rule` es una de estas:
- `JSON`: el fichero no es JSON UTF-8 válido, o empieza con BOM;
- `SCHEMA`: no cumple el esquema;
- `S1`–`S23`: una regla semántica;
- `READ`: no se pudo abrir la entrada.

## Como librería

```ts
import { openPath, validatePackage } from './src/index.ts';

const result = validatePackage(openPath('mi-tomo.cbz'));
if (!result.valid) console.log(result.issues);
```

También exporta las funciones de referencia que usan las reglas, que pasan los vectores de [`tests/vectors`](../tests/vectors):

- `canonicalLang` y `suspiciousLang`;
- `comparisonForm`, `fallbackChain` y `selectTranslation` (selección de traducción, spec §6.3);
- `bbox`;
- `stripLayout` y `stripY`.

## Pruebas

```sh
npm test            # conformidad, vectores, CBZ y ejemplos
npm run typecheck   # comprobación de tipos
npm run examples    # valida examples/ con la línea de comandos
```

La batería de conformidad y los vectores están en [`tests/`](../tests), fuera de este paquete. Las demás implementaciones (`koma-js`, `koma-koplugin`) usan esos mismos ficheros.

## Seguridad

- Nunca escribe en disco el contenido del CBZ.
- Limita el número de entradas del ZIP y el tamaño total descomprimido (spec §9).
