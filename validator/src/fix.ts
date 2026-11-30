// Corrección automática de problemas mecánicos (koma-validate --fix):
// BOM, etiquetas de idioma (S19) y decimales de las coordenadas (S17).
// Hace ediciones puntuales sobre el texto: no reformatea los ficheros.
import { applyEdits, escapePointer, jsonSpans, type Edit } from './jsonspans.ts';
import { canonicalLang } from './lang.ts';
import type { Package } from './types.ts';
import { validatePackage } from './validate.ts';

export interface Change { file: string; path: string; message: string }

export interface FixOutcome {
  /** Cambios aplicados (o que se aplicarían). */
  changes: Change[];
  /** Ficheros modificados: nombre en el paquete → contenido nuevo. */
  modified: Map<string, Uint8Array>;
  /** Paquete con los cambios aplicados, para volver a validarlo. */
  fixed: Package;
  /** Si la corrección introducía errores nuevos, no se aplica nada y aquí se explica. */
  aborted?: string;
}

const SIZE_FIELDS = new Set(['w', 'h', 'rx', 'ry']);
const roundCoord = (v: number, field: string) => {
  const r = Number(v.toFixed(4));
  return SIZE_FIELDS.has(field) && r <= 0 ? 0.0001 : r;
};
const decimals = (v: number) => (String(v).split('.')[1] ?? '').length;
const BOM = [0xef, 0xbb, 0xbf];

function fixText(text: string, file: string, isManifest: boolean, changes: Change[]): string {
  let data: any;
  try { data = JSON.parse(text); } catch { return text; } // JSON roto: no se toca
  if (!data || typeof data !== 'object') return text;
  const spans = jsonSpans(text);
  const edits: Edit[] = [];

  const fixLangValue = (ptr: string, tag: unknown) => {
    if (typeof tag !== 'string') return;
    const canon = canonicalLang(tag);
    const span = spans.values.get(ptr);
    if (canon === tag || !span) return;
    edits.push({ ...span, text: JSON.stringify(canon) });
    changes.push({ file, path: ptr, message: `«${tag}» → «${canon}»` });
  };
  const fixLangKeys = (ptr: string, obj: unknown) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    const existing = new Set(Object.keys(obj));
    for (const tag of Object.keys(obj)) {
      const canon = canonicalLang(tag);
      if (canon === tag) continue;
      const span = spans.keys.get(`${ptr}/${escapePointer(tag)}`);
      if (!span) continue;
      if (existing.has(canon)) {
        changes.push({ file, path: `${ptr}/${escapePointer(tag)}`, message: `«${tag}» no se renombra a «${canon}»: ya existe esa clave (corrígelo a mano)` });
        continue;
      }
      existing.add(canon);
      edits.push({ ...span, text: JSON.stringify(canon) });
      changes.push({ file, path: `${ptr}/${escapePointer(tag)}`, message: `clave «${tag}» → «${canon}»` });
    }
  };
  const fixNumber = (ptr: string, v: unknown, field: string) => {
    if (typeof v !== 'number' || decimals(v) <= 4) return;
    const span = spans.values.get(ptr);
    if (!span) return;
    const r = roundCoord(v, field);
    edits.push({ ...span, text: String(r) });
    changes.push({ file, path: ptr, message: `${v} → ${r}` });
  };

  if (isManifest) {
    (data.translations ?? []).forEach((t: any, i: number) => fixLangValue(`/translations/${i}/lang`, t?.lang));
    fixLangKeys('/metadata/title', data.metadata?.title);
    fixLangKeys('/metadata/series/title', data.metadata?.series?.title);
    (data.contents ?? []).forEach((c: any, i: number) => fixLangKeys(`/contents/${i}/title`, c?.title));
    fixLangKeys('/metadata/synopsis', data.metadata?.synopsis);
    fixLangKeys('/metadata/series/synopsis', data.metadata?.series?.synopsis);
    fixLangKeys('/metadata/tags', data.metadata?.tags);
    (data.contents ?? []).forEach((c: any, i: number) => fixLangKeys(`/contents/${i}/synopsis`, c?.synopsis));
    (data.metadata?.creators ?? []).forEach((c: any, i: number) => fixLangKeys(`/metadata/creators/${i}/name`, c?.name));
    (data.pages ?? []).forEach((p: any, i: number) => {
      for (const kind of ['panels', 'texts']) {
        (p?.[kind] ?? []).forEach((x: any, j: number) => {
          const s = x?.shape;
          if (!s || typeof s !== 'object') return;
          const base = `/pages/${i}/${kind}/${j}/shape`;
          if (s.type === 'polygon' && Array.isArray(s.points)) {
            s.points.forEach((pt: any, n: number) => {
              if (Array.isArray(pt)) pt.forEach((v: unknown, m: number) => fixNumber(`${base}/points/${n}/${m}`, v, 'point'));
            });
          } else {
            for (const [k, v] of Object.entries(s)) if (k !== 'type') fixNumber(`${base}/${k}`, v, k);
          }
        });
      }
    });
  } else {
    fixLangValue('/lang', data.lang);
  }
  return applyEdits(text, edits);
}

/** Calcula las correcciones de un paquete y comprueba que no introducen errores nuevos. */
export function fixPackage(pkg: Package): FixOutcome {
  const changes: Change[] = [];
  const modified = new Map<string, Uint8Array>();
  const enc = new TextEncoder();

  const fixFile = (name: string, raw: Uint8Array | undefined, isManifest: boolean) => {
    if (!raw) return undefined;
    let bytes = raw;
    if (BOM.every((b, k) => raw[k] === b)) {
      bytes = raw.slice(3);
      changes.push({ file: name, path: '', message: 'BOM eliminado' });
    }
    let text: string;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return undefined; }
    const out = fixText(text, name, isManifest, changes);
    if (out === text && bytes === raw) return undefined;
    const result = enc.encode(out);
    modified.set(name, result);
    return result;
  };

  const manifest = fixFile(pkg.manifestFile, pkg.manifest, true) ?? pkg.manifest;
  let refs: any[] = [];
  try { refs = JSON.parse(new TextDecoder().decode(manifest)).translations ?? []; } catch { /* manifiesto ilegible */ }
  for (const r of refs) if (typeof r?.href === 'string') fixFile(r.href, pkg.read(r.href), false);
  const externals = pkg.externalTranslations.map((e) => ({ file: e.file, raw: fixFile(e.file, e.raw, false) ?? e.raw }));

  const fixed: Package = {
    ...pkg,
    manifest,
    read: (p) => (p === pkg.manifestFile ? manifest : modified.get(p) ?? pkg.read(p)),
    externalTranslations: externals,
  };

  // Seguridad: la corrección no puede introducir errores que antes no había.
  const key = (i: { rule: string; file: string; path: string }) => `${i.rule}|${i.file}|${i.path}`;
  const before = new Set(validatePackage(pkg).issues.filter((i) => i.level === 'error').map(key));
  const newErrors = validatePackage(fixed).issues.filter((i) => i.level === 'error' && !before.has(key(i)));
  if (newErrors.length) {
    return {
      changes, modified: new Map(), fixed: pkg,
      aborted: `La corrección introduciría ${newErrors.length} error(es) nuevo(s) (${newErrors.map((e) => `${e.rule} ${e.file} ${e.path}`).join('; ')}); no se aplica nada.`,
    };
  }
  return { changes, modified, fixed };
}
