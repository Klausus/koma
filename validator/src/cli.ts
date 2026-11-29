#!/usr/bin/env node
// koma-validate: valida (y opcionalmente corrige) carpetas, koma.json sueltos o CBZ.
import { fixPackage, type Change } from './fix.ts';
import { openPath } from './sources.ts';
import { validatePackage } from './validate.ts';
import { writeFixes } from './write.ts';
import type { Result } from './types.ts';

const HELP = `Uso: koma-validate [opciones] <ruta>...

<ruta> puede ser una carpeta con koma.json, un koma.json o un .cbz
(se tienen en cuenta el manifiesto y las traducciones externos junto al CBZ).

Opciones:
  --manifest-only   No exigir las imágenes de página (omite S5 de imágenes, S13 y S15)
  --fix             Corregir lo mecánico: BOM, etiquetas de idioma (S19) y decimales (S17).
                    Carpetas y ficheros externos se corrigen en su sitio; un CBZ nunca se
                    modifica: se genera <nombre>.fixed.cbz. Solo se escribe si la corrección
                    no introduce errores nuevos.
  --dry-run         Con --fix: mostrar los cambios sin escribir nada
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
const fix = args.includes('--fix');
const dryRun = args.includes('--dry-run');
const paths = args.filter((a) => !a.startsWith('--'));

interface Report extends Result { changes?: Change[]; written?: string[]; aborted?: string }
const reports: Report[] = [];
let readFailure = false;

for (const p of paths) {
  try {
    const pkg = openPath(p, { manifestOnly });
    if (!fix) {
      reports.push(validatePackage(pkg));
      continue;
    }
    const out = fixPackage(pkg);
    if (out.aborted) {
      reports.push({ ...validatePackage(pkg), changes: [], aborted: out.aborted });
      continue;
    }
    const written = !dryRun && out.modified.size ? writeFixes(pkg, out.modified) : [];
    // Lo que queda tras corregir (con --dry-run, lo que quedaría).
    reports.push({ ...validatePackage(out.fixed), changes: out.changes, written });
  } catch (e) {
    readFailure = true;
    reports.push({ label: p, valid: false, issues: [{ rule: 'READ', level: 'error', file: p, path: '', message: (e as Error).message }] });
  }
}

if (asJson) {
  console.log(JSON.stringify(reports, null, 2));
} else {
  for (const r of reports) {
    if (r.changes) {
      const verb = dryRun ? 'se corregiría' : 'corregido';
      console.log(`• ${r.label}: ${r.changes.length ? `${r.changes.length} cambio(s) ${dryRun ? 'propuestos' : 'aplicados'}` : 'nada que corregir'}`);
      if (r.aborted) console.log(`  ✗ ${r.aborted}`);
      for (const c of r.changes) console.log(`  ${r.aborted ? 'no ' + verb : verb}: ${c.file} ${c.path} ${c.message}`);
      for (const w of r.written ?? []) console.log(`  escrito: ${w}`);
    }
    const errors = r.issues.filter((i) => i.level === 'error').length;
    const warnings = r.issues.length - errors;
    console.log(`${r.valid ? '✓' : '✗'} ${r.label}: ${r.valid ? 'válido' : 'NO válido'} (${errors} error${errors === 1 ? '' : 'es'}, ${warnings} aviso${warnings === 1 ? '' : 's'})`);
    for (const i of r.issues) {
      const where = [i.file, i.path].filter(Boolean).join(' ');
      console.log(`  ${i.level === 'error' ? 'ERROR' : 'AVISO'} ${i.rule.padEnd(6)} ${where}\n         ${i.message}`);
    }
  }
}
process.exit(readFailure ? 2 : reports.every((r) => r.valid) ? 0 : 1);
