// Apertura de paquetes Koma: carpeta, koma.json suelto o CBZ (con manifiesto y traducciones externos).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import { bytesSource, fileSource, ZipFile, type ByteSource } from './zip.ts';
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
  return openCbzSource(fileSource(path), path, opts, sidecars(path));
}

/** Abre un CBZ ya cargado en memoria. `sidecar` aporta los ficheros externos encontrados junto al CBZ. */
export function openCbzBytes(
  bytes: Uint8Array,
  label: string,
  opts: OpenOptions = {},
  sidecar: { manifest?: { file: string; raw: Uint8Array }; translations: { file: string; raw: Uint8Array }[] } = { translations: [] },
): Package {
  return openCbzSource(bytesSource(bytes), label, opts, sidecar);
}

/** Las entradas se leen bajo demanda: validar no exige cargar el CBZ entero. */
function openCbzSource(
  src: ByteSource,
  label: string,
  opts: OpenOptions,
  sidecar: { manifest?: { file: string; raw: Uint8Array }; translations: { file: string; raw: Uint8Array }[] },
): Package {
  const zip = new ZipFile(src, { maxEntries: MAX_ENTRIES, maxTotalBytes: MAX_TOTAL_BYTES });
  const files = new Set(zip.names());
  const comicInfoName = [...files].find((f) => f.toLowerCase() === 'comicinfo.xml');
  const comicInfo = comicInfoName ? zip.read(comicInfoName) : undefined;
  return {
    label,
    manifestFile: sidecar.manifest?.file ?? 'koma.json',
    manifest: sidecar.manifest?.raw ?? zip.read('koma.json'),
    read: (p) => zip.read(p),
    readHead: (p, n) => zip.readHead(p, n),
    files,
    manifestOnly: !!opts.manifestOnly,
    externalTranslations: sidecar.translations,
    comicInfo: comicInfo ? new TextDecoder().decode(comicInfo) : undefined,
    origin: { kind: 'cbz', path: label, zip, manifestExternal: !!sidecar.manifest },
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
