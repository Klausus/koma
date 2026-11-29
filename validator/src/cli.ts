#!/usr/bin/env node
// koma-validate: valida carpetas, koma.json sueltos o CBZ.
import { openPath } from './sources.ts';
import { validatePackage } from './validate.ts';
import type { Result } from './types.ts';

const HELP = `Uso: koma-validate [opciones] <ruta>...

<ruta> puede ser una carpeta con koma.json, un koma.json o un .cbz
(se tienen en cuenta el manifiesto y las traducciones externos junto al CBZ).

Opciones:
  --manifest-only   No exigir las imágenes de página (omite S5 de imágenes, S13 y S15)
  --json            Salida en JSON
  -h, --help        Esta ayuda

Código de salida: 0 si no hay errores (puede haber avisos), 1 si hay errores, 2 si falla la lectura.`;

const args = process.argv.slice(2);
if (!args.length || args.includes('-h') || args.includes('--help')) {
  console.log(HELP);
  process.exit(args.length ? 0 : 2);
}
const manifestOnly = args.includes('--manifest-only');
const asJson = args.includes('--json');
const paths = args.filter((a) => !a.startsWith('--'));

const results: Result[] = [];
let readFailure = false;
for (const p of paths) {
  try {
    results.push(validatePackage(openPath(p, { manifestOnly })));
  } catch (e) {
    readFailure = true;
    results.push({ label: p, valid: false, issues: [{ rule: 'READ', level: 'error', file: p, path: '', message: (e as Error).message }] });
  }
}

if (asJson) {
  console.log(JSON.stringify(results, null, 2));
} else {
  for (const r of results) {
    const errors = r.issues.filter((i) => i.level === 'error').length;
    const warnings = r.issues.length - errors;
    console.log(`${r.valid ? '✓' : '✗'} ${r.label}: ${r.valid ? 'válido' : 'NO válido'} (${errors} error${errors === 1 ? '' : 'es'}, ${warnings} aviso${warnings === 1 ? '' : 's'})`);
    for (const i of r.issues) {
      const where = [i.file, i.path].filter(Boolean).join(' ');
      console.log(`  ${i.level === 'error' ? 'ERROR' : 'AVISO'} ${i.rule.padEnd(6)} ${where}\n         ${i.message}`);
    }
  }
}
process.exit(readFailure ? 2 : results.every((r) => r.valid) ? 0 : 1);
