// Apertura de paquetes Koma: carpeta, koma.json suelto o CBZ (con manifiesto y traducciones externos).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import { bytesSource, fileSource, ZipFile, type ByteSource } from './zip.ts';
import type { Pack, Package } from './types.ts';

export interface OpenOptions {
  /** No exigir las imágenes de página (útil para ejemplos y pruebas sin imágenes). */
  manifestOnly?: boolean;
}

/** Límites de seguridad al descomprimir (spec §9). */
const MAX_ENTRIES = 20_000;
const MAX_TOTAL_BYTES = 4 * 1024 ** 3;
const LIMITS = { maxEntries: MAX_ENTRIES, maxTotalBytes: MAX_TOTAL_BYTES };

type Sidecar = {
  manifest?: { file: string; raw: Uint8Array };
  translations: { file: string; raw: Uint8Array }[];
  /** `<nombre>.koma.pack` junto al CBZ (spec §2.5). */
  pack?: { file: string; source: ByteSource };
};

/** Abre un `koma.pack` como ZIP; si no se puede, anota el problema (S24). */
function openPack(label: string, source: ByteSource, packs: Pack[], issues: { file: string; message: string }[]) {
  try {
    const zip = new ZipFile(source, LIMITS);
    packs.push({ label, files: new Set(zip.names()), readHead: (p, n) => zip.readHead(p, n) });
  } catch (e) {
    issues.push({ file: label, message: `«${label}» no es un ZIP válido: ${(e as Error).message}` });
  }
}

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
  const packs: Pack[] = [], packIssues: { file: string; message: string }[] = [];
  if (files.has('koma.pack')) openPack('koma.pack', fileSource(join(dir, 'koma.pack')), packs, packIssues);
  return {
    label: dir,
    manifestFile: manifestName,
    manifest: read(manifestName),
    read,
    files,
    manifestOnly: !!opts.manifestOnly,
    externalTranslations: [],
    comicInfo: comicInfoName ? new TextDecoder().decode(read(comicInfoName)) : undefined,
    packs,
    packIssues,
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
  sidecar: { manifest?: { file: string; raw: Uint8Array }; translations: { file: string; raw: Uint8Array }[]; pack?: { file: string; raw: Uint8Array } } = { translations: [] },
): Package {
  const { pack, ...rest } = sidecar;
  return openCbzSource(bytesSource(bytes), label, opts, { ...rest, pack: pack && { file: pack.file, source: bytesSource(pack.raw) } });
}

/** Las entradas se leen bajo demanda: validar no exige cargar el CBZ entero. */
function openCbzSource(
  src: ByteSource,
  label: string,
  opts: OpenOptions,
  sidecar: Sidecar,
): Package {
  const zip = new ZipFile(src, LIMITS);
  const files = new Set(zip.names());
  const comicInfoName = [...files].find((f) => f.toLowerCase() === 'comicinfo.xml');
  const comicInfo = comicInfoName ? zip.read(comicInfoName) : undefined;
  // Recursos de las extensiones: primero el pack externo y después el interno (spec §2.5).
  const packs: Pack[] = [], packIssues: { file: string; message: string }[] = [];
  if (sidecar.pack) openPack(sidecar.pack.file, sidecar.pack.source, packs, packIssues);
  const inner = zip.storedSource('koma.pack');
  if (inner?.stored) openPack('koma.pack', inner.source, packs, packIssues);
  else if (inner) packIssues.push({ file: 'koma.pack', message: '«koma.pack» está comprimido dentro del CBZ; debe guardarse sin comprimir (método stored) para leerlo por desplazamiento.' });
  else if (files.has('koma.pack')) packIssues.push({ file: 'koma.pack', message: 'No se puede leer «koma.pack».' });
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
    packs,
    packIssues,
    origin: { kind: 'cbz', path: label, zip, manifestExternal: !!sidecar.manifest },
  };
}

/** Ficheros externos junto al CBZ (spec §2.3): `<nombre>.koma.json` y `<nombre>.koma.<algo>.json`. */
function sidecars(cbzPath: string): Sidecar {
  const dir = dirname(cbzPath);
  const base = basename(cbzPath).replace(/\.cbz$/i, '');
  const manifestName = `${base}.koma.json`;
  const manifestPath = join(dir, manifestName);
  const translations = readdirSync(dir)
    .filter((f) => f.startsWith(`${base}.koma.`) && f.endsWith('.json') && f !== manifestName)
    .sort()
    .map((f) => ({ file: f, raw: new Uint8Array(readFileSync(join(dir, f))) }));
  const packName = `${base}.koma.pack`;
  const packPath = join(dir, packName);
  return {
    manifest: existsSync(manifestPath) ? { file: manifestName, raw: new Uint8Array(readFileSync(manifestPath)) } : undefined,
    translations,
    pack: existsSync(packPath) ? { file: packName, source: fileSource(packPath) } : undefined,
  };
}
