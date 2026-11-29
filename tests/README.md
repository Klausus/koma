# Pruebas de Koma

Pruebas que definen el comportamiento correcto **para cualquier implementación**: el validador de este repositorio, `koma-js` o el plugin de KOReader en Lua. Son solo datos, en JSON, para que cualquier lenguaje pueda usarlas.

## `conformance/`: validación

Cada caso es una carpeta con:

- `koma.json` y, si hace falta, sus ficheros de traducción en `koma/`;
- `expected.json`:

```json
{
  "description": "Qué comprueba el caso.",
  "valid": false,
  "errors": ["S1"],
  "warnings": []
}
```

`errors` y `warnings` son los conjuntos de reglas (sin repetir) que deben aparecer: `JSON`, `SCHEMA` o `S1`–`S23` (spec §7). Un validador conforme debe producir **exactamente** esas reglas al validar la carpeta sin exigir imágenes (`--manifest-only`).

Prefijos de los nombres:

| Prefijo | Tipo de caso |
|---|---|
| `valid-` | Archivos correctos, sin errores ni avisos. |
| `json-`, `schema-`, `sN-` | Errores. |
| `w-sN-` | Archivos válidos con avisos. |

Las reglas que necesitan un CBZ real (S5 de imágenes, S13, S15, S18 y los ficheros externos) se prueban en [`validator/test/cbz.test.ts`](../validator/test/cbz.test.ts), con CBZ construidos en memoria.

## `vectors/`: comportamiento

Pares de entrada y resultado esperado para los comportamientos normativos:

| Fichero | Comportamiento | Spec |
|---|---|---|
| `lang.json` | Forma canónica de etiquetas de idioma, alias y códigos sospechosos | §4.4.1, §4.4.2 |
| `bbox.json` | Rectángulo contenedor, con y sin desbordamiento | §3.2, §6.5.1 |
| `strip.json` | Posición vertical en la tira | §6.5.1 |

Pendiente: los vectores de **selección de traducción** (§6.3). Antes hay que decidir qué datos de herencia regional usan todas las implementaciones (ver `docs/PROYECTO.md`, §14).

## Añadir un caso

Todo cambio de formato debe añadir al menos un caso válido y, si introduce una regla, un caso que la incumpla (ver [`CONTRIBUTING.md`](../CONTRIBUTING.md)). Ejecuta `npm test` en `validator/` para comprobarlo.
