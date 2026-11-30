// Escritura de las correcciones de --fix.
// Carpetas y ficheros externos: se corrigen en su sitio. CBZ: nunca se modifica; se genera <nombre>.fixed.cbz.
import { closeSync, openSync, writeFileSync, writeSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Package } from './types.ts';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Escribe un ZIP entrada a entrada (solo una en memoria cada vez), sin comprimir: las imágenes ya
 * lo están y los JSON son pequeños. Tamaños y CRC en la cabecera local; ZIP64 si hace falta.
 */
export function writeStoredZip(path: string, names: string[], get: (name: string) => Uint8Array, opts: { forceZip64?: boolean } = {}) {
  const fd = openSync(path, 'w');
  const MAX = 0xffffffff;
  let offset = 0;
  const put = (b: number[] | Uint8Array) => { const a = b instanceof Uint8Array ? b : Uint8Array.from(b); writeSync(fd, a); offset += a.length; };
  const le = (v: number, n: number) => { const out: number[] = []; for (let i = 0; i < n; i++) { out.push(i < 4 ? (v >>> (8 * i)) & 0xff : Math.floor(v / 2 ** (8 * i)) & 0xff); } return out; };
  const central: number[][] = [];
  try {
    for (const name of names) {
      const data = get(name);
      const nameBytes = new TextEncoder().encode(name);
      const crc = crc32(data);
      const z64 = !!opts.forceZip64 || data.length >= MAX || offset >= MAX;
      const extra = z64 ? [...le(1, 2), ...le(16, 2), ...le(data.length, 8), ...le(data.length, 8)] : [];
      const at = offset;
      put([...le(0x04034b50, 4), ...le(z64 ? 45 : 20, 2), ...le(0x800, 2), ...le(0, 2), ...le(0, 4), ...le(crc, 4),
        ...le(z64 ? MAX : data.length, 4), ...le(z64 ? MAX : data.length, 4), ...le(nameBytes.length, 2), ...le(extra.length, 2), ...nameBytes, ...extra]);
      put(data);
      const cExtra = z64 || at >= MAX ? [...le(1, 2), ...le(24, 2), ...le(data.length, 8), ...le(data.length, 8), ...le(at, 8)] : [];
      central.push([...le(0x02014b50, 4), ...le(cExtra.length ? 45 : 20, 2), ...le(cExtra.length ? 45 : 20, 2), ...le(0x800, 2), ...le(0, 2), ...le(0, 4), ...le(crc, 4),
        ...le(cExtra.length ? MAX : data.length, 4), ...le(cExtra.length ? MAX : data.length, 4), ...le(nameBytes.length, 2), ...le(cExtra.length, 2), ...le(0, 2),
        ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(cExtra.length ? MAX : at, 4), ...nameBytes, ...cExtra]);
    }
    const cdStart = offset;
    for (const c of central) put(c);
    const cdSize = offset - cdStart;
    const z64End = !!opts.forceZip64 || names.length >= 0xffff || cdStart >= MAX || cdSize >= MAX;
    if (z64End) {
      const rec = offset;
      put([...le(0x06064b50, 4), ...le(44, 8), ...le(45, 2), ...le(45, 2), ...le(0, 4), ...le(0, 4), ...le(names.length, 8), ...le(names.length, 8), ...le(cdSize, 8), ...le(cdStart, 8)]);
      put([...le(0x07064b50, 4), ...le(0, 4), ...le(rec, 8), ...le(1, 4)]);
    }
    put([...le(0x06054b50, 4), ...le(0, 2), ...le(0, 2), ...le(z64End ? 0xffff : names.length, 2), ...le(z64End ? 0xffff : names.length, 2),
      ...le(z64End ? MAX : cdSize, 4), ...le(z64End ? MAX : cdStart, 4), ...le(0, 2)]);
  } finally {
    closeSync(fd);
  }
}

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
    // Mismo orden que el original, con koma.json primero (spec §2.1). Se copia entrada a entrada.
    const names = origin.zip.names();
    const ordered = [...names.filter((n) => n === 'koma.json'), ...names.filter((n) => n !== 'koma.json')];
    const out = origin.path.replace(/\.cbz$/i, '') + '.fixed.cbz';
    writeStoredZip(out, ordered, (n) => {
      const bytes = internal.get(n) ?? origin.zip.read(n);
      if (!bytes) throw new Error(`No se puede leer «${n}» del CBZ original.`);
      return bytes;
    });
    written.push(out);
  }
  return written;
}
