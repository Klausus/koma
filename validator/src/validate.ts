import { imageSize } from 'image-size';
import { checkSemantics, type LoadedTranslation } from './rules.ts';
import { checkManifestSchema, checkTranslationSchema } from './schemas.ts';
import type { Issue, Package, Result } from './types.ts';

function parseJson(raw: Uint8Array, file: string, issues: Issue[]): unknown {
  // TextDecoder quita el BOM al decodificar, así que se mira en los bytes originales.
  if (raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf) {
    issues.push({ rule: 'JSON', level: 'error', file, path: '', message: 'El fichero empieza con BOM; debe ser UTF-8 sin BOM (spec §2.1).' });
    return undefined;
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
    return JSON.parse(text);
  } catch (e) {
    issues.push({ rule: 'JSON', level: 'error', file, path: '', message: `No es JSON UTF-8 válido: ${(e as Error).message}` });
    return undefined;
  }
}

/** Valida un paquete Koma completo: esquemas y reglas semánticas S1–S26. */
export function validatePackage(pkg: Package): Result {
  const issues: Issue[] = [];
  const done = (): Result => ({ label: pkg.label, valid: !issues.some((i) => i.level === 'error'), issues });

  if (!pkg.manifest) {
    issues.push({ rule: 'JSON', level: 'error', file: pkg.manifestFile, path: '', message: 'No hay koma.json: el archivo es un CBZ normal, sin datos Koma.' });
    return done();
  }
  const manifest = parseJson(pkg.manifest, pkg.manifestFile, issues);
  if (manifest === undefined) return done();
  const schemaIssues = checkManifestSchema(manifest, pkg.manifestFile);
  issues.push(...schemaIssues);
  if (schemaIssues.length) return done(); // sin un manifiesto válido no tiene sentido seguir

  const m = manifest as any;
  const translations: LoadedTranslation[] = [];
  (m.translations ?? []).forEach((ref: any, i: number) => {
    if (!ref.href) return;
    const raw = pkg.read(ref.href);
    if (!raw) {
      issues.push({ rule: 'S5', level: 'error', file: pkg.manifestFile, path: `/translations/${i}/href`, message: `El fichero de traducción «${ref.href}» no existe en el paquete.` });
      return;
    }
    const data = parseJson(raw, ref.href, issues);
    if (data === undefined) return;
    const errs = checkTranslationSchema(data, ref.href);
    issues.push(...errs);
    if (!errs.length) translations.push({ file: ref.href, data, ref, external: false });
  });
  for (const ext of pkg.externalTranslations) {
    const data = parseJson(ext.raw, ext.file, issues);
    if (data === undefined) continue;
    const errs = checkTranslationSchema(data, ext.file);
    issues.push(...errs);
    if (!errs.length) translations.push({ file: ext.file, data, external: true });
  }

  for (const p of pkg.packIssues ?? []) issues.push({ rule: 'S24', level: 'error', file: p.file, path: '', message: p.message });

  issues.push(...checkSemantics({
    manifest: m,
    manifestFile: pkg.manifestFile,
    translations,
    files: pkg.files,
    manifestOnly: pkg.manifestOnly,
    comicInfo: pkg.comicInfo,
    packs: pkg.packs ?? [],
    imageSize: (path) => {
      // Primero solo el principio de la imagen (64 KB, luego 1 MB); entera si no basta.
      const attempts = pkg.readHead ? [64 * 1024, 1024 * 1024, Infinity] : [Infinity];
      for (const n of attempts) {
        const raw = n === Infinity ? pkg.read(path) : pkg.readHead!(path, n);
        if (!raw) return undefined;
        try {
          const { width, height } = imageSize(raw);
          if (width && height) return { width, height };
        } catch { /* faltan bytes o no es una imagen: se prueba con más */ }
        if (raw.length < n && n !== Infinity) return undefined;
      }
      return undefined;
    },
  }));
  return done();
}
