// Escritura de las correcciones de --fix.
// Carpetas y ficheros externos: se corrigen en su sitio. CBZ: nunca se modifica; se genera <nombre>.fixed.cbz.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { zipSync, type Zippable } from 'fflate';
import type { Package } from './types.ts';

const COMPRESSED = /\.(jpe?g|png|webp|gif|avif|jxl|zip|cbz)$/i;

/** Escribe los ficheros modificados y devuelve las rutas escritas. */
export function writeFixes(pkg: Package, modified: Map<string, Uint8Array>): string[] {
  const origin = pkg.origin;
  if (!origin) throw new Error('Este paquete no tiene origen en disco: no se puede escribir.');
  const written: string[] = [];

  if (origin.kind === 'dir') {
    for (const [name, bytes] of modified) {
      const p = join(origin.dir, name);
      writeFileSync(p, bytes);
      written.push(p);
    }
    return written;
  }

  // CBZ: los ficheros externos se corrigen en su sitio; lo interno va a una copia nueva.
  const dir = dirname(origin.path);
  const external = new Set(pkg.externalTranslations.map((e) => e.file));
  if (origin.manifestExternal) external.add(pkg.manifestFile);
  const internal = new Map<string, Uint8Array>();
  for (const [name, bytes] of modified) {
    if (external.has(name)) {
      const p = join(dir, name);
      writeFileSync(p, bytes);
      written.push(p);
    } else {
      internal.set(name, bytes);
    }
  }
  if (internal.size) {
    // Mismo orden que el original, con koma.json primero (spec §2.1).
    // Las imágenes se guardan sin recomprimir; el resto, comprimido.
    const names = Object.keys(origin.entries);
    const ordered = [...names.filter((n) => n === 'koma.json'), ...names.filter((n) => n !== 'koma.json')];
    const zip: Zippable = {};
    for (const n of ordered) zip[n] = [internal.get(n) ?? origin.entries[n], { level: COMPRESSED.test(n) ? 0 : 6 }];
    const out = origin.path.replace(/\.cbz$/i, '') + '.fixed.cbz';
    writeFileSync(out, zipSync(zip));
    written.push(out);
  }
  return written;
}
