// Apertura de paquetes Koma: carpeta, koma.json suelto o CBZ (con manifiesto y traducciones externos).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import { unzipSync } from 'fflate';
import type { Package } from './types.ts';

export interface OpenOptions {
  /** No exigir las imágenes de página (útil para ejemplos y pruebas sin imágenes). */
  manifestOnly?: boolean;
}

/** Límites de seguridad al descomprimir (spec §9). */
const MAX_ENTRIES = 20_000;
const MAX_TOTAL_BYTES = 4 * 1024 ** 3;

export function openPath(path: string, opts: OpenOptions = {}): Package {
  const st = statSync(path);
  if (st.isDirectory()) return openDirectory(path, opts);
  if (/\.cbz$/i.test(path)) return openCbz(path, opts);
  if (/\.json$/i.test(path)) return openDirectory(dirname(path), opts, basename(path));
  throw new Error(`No sé abrir «${path}»: se espera una carpeta, un .cbz o un koma.json.`);
}

export function openDirectory(dir: string, opts: OpenOptions = {}, manifestName = 'koma.json'): Package {
  const files = new Set<string>();
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      if (name.startsWith('.') || name === 'node_modules') continue;
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else files.add(relative(dir, full).split(sep).join('/'));
    }
  };
  walk(dir);
  const read = (p: string) => (files.has(p) ? new Uint8Array(readFileSync(join(dir, p))) : undefined);
  const comicInfoName = [...files].find((f) => f.toLowerCase() === 'comicinfo.xml');
  return {
    label: dir,
    manifestFile: manifestName,
    manifest: read(manifestName),
    read,
    files,
    manifestOnly: !!opts.manifestOnly,
    externalTranslations: [],
    comicInfo: comicInfoName ? new TextDecoder().decode(read(comicInfoName)) : undefined,
    origin: { kind: 'dir', dir },
  };
}

export function openCbz(path: string, opts: OpenOptions = {}): Package {
  return openCbzBytes(new Uint8Array(readFileSync(path)), path, opts, sidecars(path));
}

/** Abre un CBZ ya cargado en memoria. `sidecar` aporta los ficheros externos encontrados junto al CBZ. */
export function openCbzBytes(
  bytes: Uint8Array,
  label: string,
  opts: OpenOptions = {},
  sidecar: { manifest?: { file: string; raw: Uint8Array }; translations: { file: string; raw: Uint8Array }[] } = { translations: [] },
): Package {
  let count = 0;
  let total = 0;
  const entries = unzipSync(bytes, {
    filter: (f) => {
      count += 1;
      total += f.originalSize;
      if (count > MAX_ENTRIES) throw new Error(`El CBZ tiene más de ${MAX_ENTRIES} entradas.`);
      if (total > MAX_TOTAL_BYTES) throw new Error('El CBZ descomprimido supera el límite de tamaño.');
      return !f.name.endsWith('/');
    },
  });
  const files = new Set(Object.keys(entries));
  const read = (p: string) => entries[p];
  const comicInfoName = [...files].find((f) => f.toLowerCase() === 'comicinfo.xml');
  return {
    label,
    manifestFile: sidecar.manifest?.file ?? 'koma.json',
    manifest: sidecar.manifest?.raw ?? entries['koma.json'],
    read,
    files,
    manifestOnly: !!opts.manifestOnly,
    externalTranslations: sidecar.translations,
    comicInfo: comicInfoName ? new TextDecoder().decode(entries[comicInfoName]) : undefined,
    origin: { kind: 'cbz', path: label, entries, manifestExternal: !!sidecar.manifest },
  };
}

/** Ficheros externos junto al CBZ (spec §2.3): `<nombre>.koma.json` y `<nombre>.koma.<algo>.json`. */
function sidecars(cbzPath: string) {
  const dir = dirname(cbzPath);
  const base = basename(cbzPath).replace(/\.cbz$/i, '');
  const manifestName = `${base}.koma.json`;
  const manifestPath = join(dir, manifestName);
  const translations = readdirSync(dir)
    .filter((f) => f.startsWith(`${base}.koma.`) && f.endsWith('.json') && f !== manifestName)
    .sort()
    .map((f) => ({ file: f, raw: new Uint8Array(readFileSync(join(dir, f))) }));
  return {
    manifest: existsSync(manifestPath) ? { file: manifestName, raw: new Uint8Array(readFileSync(manifestPath)) } : undefined,
    translations,
  };
}
