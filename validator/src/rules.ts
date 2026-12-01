// Reglas semánticas S1–S26 (spec §7). Solo se ejecutan sobre datos que ya pasan los esquemas.
import { extent, maxDecimals, selfIntersects, stripLayout, stripY, type Shape } from './geometry.ts';
import { canonicalLang, suspiciousLang } from './lang.ts';
import type { Issue, Level, Pack } from './types.ts';

const EPS = 0.001;
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif|jxl|bmp)$/i;
const natural = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

export interface LoadedTranslation {
  file: string;
  data: any;
  /** Entrada de `translations` del manifiesto; no existe en los paquetes externos. */
  ref?: any;
  external: boolean;
}

export interface SemanticInput {
  manifest: any;
  manifestFile: string;
  translations: LoadedTranslation[];
  files: Set<string>;
  manifestOnly: boolean;
  imageSize?: (path: string) => { width: number; height: number } | undefined;
  comicInfo?: string;
  /** `koma.pack` abiertos, en orden de búsqueda (spec §2.5). */
  packs?: Pack[];
}

export function checkSemantics(input: SemanticInput): Issue[] {
  const { manifest: m, manifestFile: mf } = input;
  const issues: Issue[] = [];
  const add = (rule: string, level: Level, path: string, message: string, file = mf) =>
    issues.push({ rule, level, file, path, message });

  const pages: any[] = m.pages;
  const refs: any[] = m.translations ?? [];
  const contents: any[] = m.contents ?? [];
  const scrolled = m.metadata?.layout === 'scrolled';

  // S1: ids únicos en todo el manifiesto
  const seen = new Map<string, string>();
  const claim = (id: string, path: string) => {
    const prev = seen.get(id);
    if (prev) add('S1', 'error', path, `El id «${id}» ya se usa en ${prev}.`);
    else seen.set(id, path);
  };
  pages.forEach((p, i) => {
    claim(p.id, `/pages/${i}/id`);
    (p.panels ?? []).forEach((x: any, j: number) => claim(x.id, `/pages/${i}/panels/${j}/id`));
    (p.texts ?? []).forEach((x: any, j: number) => claim(x.id, `/pages/${i}/texts/${j}/id`));
  });
  contents.forEach((c, i) => claim(c.id, `/contents/${i}/id`));
  refs.forEach((t, i) => claim(t.id, `/translations/${i}/id`));

  // S2: un texto apunta a una viñeta de su misma página
  pages.forEach((p, i) => {
    const panels = new Set((p.panels ?? []).map((x: any) => x.id));
    (p.texts ?? []).forEach((t: any, j: number) => {
      if (t.panel !== undefined && !panels.has(t.panel))
        add('S2', 'error', `/pages/${i}/texts/${j}/panel`, `La viñeta «${t.panel}» no existe en la página «${p.id}».`);
    });
  });

  // S4: como mucho una traducción rotulada en la imagen
  const lettered = refs.filter((t) => t.lettering === 'image');
  if (lettered.length > 1)
    add('S4', 'error', '/translations', `Hay ${lettered.length} traducciones con lettering "image" (${lettered.map((t) => t.id).join(', ')}); como mucho puede haber una.`);

  // S5 (imágenes) y S6: las imágenes existen y no se repiten
  const imageCount = new Map<string, number>();
  pages.forEach((p, i) => {
    imageCount.set(p.image, (imageCount.get(p.image) ?? 0) + 1);
    if (imageCount.get(p.image) === 2) add('S6', 'error', `/pages/${i}/image`, `La imagen «${p.image}» se usa en más de una página.`);
    if (!input.manifestOnly && !input.files.has(p.image))
      add('S5', 'error', `/pages/${i}/image`, `La imagen «${p.image}» no existe en el paquete.`);
  });
  const hrefs = new Set<string>();
  refs.forEach((t, i) => {
    if (!t.href) return;
    if (hrefs.has(t.href)) add('S6', 'error', `/translations/${i}/href`, `El fichero «${t.href}» lo usa más de una traducción.`);
    hrefs.add(t.href);
  });

  // S7, S14, S17, S22: formas, tira vertical y desbordamiento
  const layout = stripLayout(pages);
  let overflow = false;
  pages.forEach((p, i) => {
    const shapes: [string, Shape][] = [
      ...(p.panels ?? []).map((x: any, j: number) => [`/pages/${i}/panels/${j}/shape`, x.shape] as [string, Shape]),
      ...(p.texts ?? []).map((x: any, j: number) => [`/pages/${i}/texts/${j}/shape`, x.shape] as [string, Shape]),
    ];
    for (const [path, s] of shapes) {
      const e = extent(s);
      if (e.x0 < -EPS || e.x1 > 1 + EPS) add('S7', 'error', path, 'La forma se sale de la página en horizontal (coordenadas fuera de [0, 1]).');
      if (e.y0 < -EPS) add('S7', 'error', path, 'La forma empieza por encima del borde superior de la página.');
      if (!scrolled) {
        if (e.y1 > 1 + EPS) add('S7', 'error', path, `La forma acaba en y = ${round(e.y1)}, por debajo de la página. Solo se puede desbordar con layout "scrolled" (spec §6.5.1).`);
      } else {
        if (e.y0 >= 1) add('S7', 'error', path, 'La forma no empieza dentro de su página ancla (spec §6.5.1).');
        if (e.y1 > 1 + EPS) overflow = true;
        if (stripY(layout, i, e.y1) > layout.total + EPS * layout.heights[i])
          add('S7', 'error', path, 'La forma pasa del final de la tira (spec §6.5.1).');
      }
      if (s.type === 'polygon' && selfIntersects(s.points)) add('S14', 'warning', path, 'El polígono se cruza consigo mismo.');
      const d = maxDecimals(s);
      if (d > 4) add('S17', 'warning', path, `Coordenadas con ${d} decimales; se recomiendan como mucho 4.`);
    }
  });
  if (scrolled && new Set(pages.map((p) => p.width)).size > 1) {
    add('S22', overflow ? 'error' : 'warning', '/pages',
      overflow
        ? 'Hay formas que desbordan a otro tramo y los tramos no tienen el mismo ancho (spec §6.5.1).'
        : 'Los tramos de la tira no tienen todos el mismo ancho.');
  }

  // S23: side y spread no se aplican en la tira vertical
  if (scrolled) pages.forEach((p, i) => {
    if (p.side !== undefined || p.spread !== undefined)
      add('S23', 'warning', `/pages/${i}`, 'En layout "scrolled" no se aplican side ni spread; se ignorarán.');
  });

  // S25, S26: extensión depth (§10.1)
  const withDepth = pages.map((p, i) => [p, i] as const).filter(([p]) => p.depth !== undefined);
  if (withDepth.length && !(m.extensions ?? []).includes('depth'))
    add('S25', 'error', '/extensions', 'Hay páginas con "depth", pero "depth" no está en "extensions" (spec §10.1).');
  if (!input.manifestOnly) {
    for (const [p, i] of withDepth) {
      const pack = (input.packs ?? []).find((k) => k.files.has(p.depth));
      if (!pack) {
        add('S25', 'error', `/pages/${i}/depth`, `El mapa de profundidad «${p.depth}» no está en koma.pack.`);
        continue;
      }
      const head = pack.readHead(p.depth, 33);
      const isPng = !!head && head.length >= 26 && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47 && head[12] === 0x49 && head[13] === 0x48;
      if (!isPng) {
        add('S26', 'warning', `/pages/${i}/depth`, `«${p.depth}» no es un PNG.`);
        continue;
      }
      const dv = new DataView(head.buffer, head.byteOffset, head.byteLength);
      const w = dv.getUint32(16), h = dv.getUint32(20), bits = head[24], color = head[25];
      if (color !== 0 || (bits !== 8 && bits !== 16))
        add('S26', 'warning', `/pages/${i}/depth`, `«${p.depth}» debe ser un PNG en escala de grises de 8 o 16 bits, sin alfa.`);
      if (w && h && Math.abs(w / h - p.width / p.height) / (p.width / p.height) > 0.01)
        add('S26', 'warning', `/pages/${i}/depth`, `El mapa «${p.depth}» (${w}×${h}) no tiene la proporción de su página (${p.width}×${p.height}).`);
    }
  }

  // S10: índice de contenidos
  const pageIndex = new Map(pages.map((p, i) => [p.id, i]));
  let lastEnd = -1;
  contents.forEach((c, i) => {
    const a = pageIndex.get(c.start);
    const b = pageIndex.get(c.end);
    if (a === undefined) add('S10', 'error', `/contents/${i}/start`, `La página «${c.start}» no existe.`);
    if (b === undefined) add('S10', 'error', `/contents/${i}/end`, `La página «${c.end}» no existe.`);
    if (a === undefined || b === undefined) return;
    if (a > b) add('S10', 'error', `/contents/${i}`, `La entrada «${c.id}» empieza después de acabar.`);
    else if (a <= lastEnd) add('S10', 'error', `/contents/${i}`, `La entrada «${c.id}» se solapa con la anterior o está fuera de orden.`);
    lastEnd = Math.max(lastEnd, b);
  });

  // S11: volume solo en capítulos, season solo en episodios
  const unit = m.metadata?.unit;
  if (unit?.volume !== undefined && unit.type !== 'chapter')
    add('S11', 'error', '/metadata/unit/volume', 'unit.volume solo se puede usar con unit.type "chapter".');
  if (unit?.season !== undefined && unit.type !== 'episode')
    add('S11', 'error', '/metadata/unit/season', 'unit.season solo se puede usar con unit.type "episode".');

  // S12, S13, S15: relación con las imágenes del paquete
  const imgs = pages.map((p) => p.image);
  if (imgs.join('\n') !== [...imgs].sort(natural).join('\n'))
    add('S12', 'warning', '/pages', 'El orden de las páginas no coincide con el orden natural de los nombres de imagen; un lector de CBZ clásico las mostraría en otro orden.');
  if (!input.manifestOnly) {
    for (const f of input.files) {
      if (IMAGE_EXT.test(f) && !imageCount.has(f))
        add('S13', 'warning', '', `La imagen «${f}» no es ninguna página; un lector de CBZ clásico la mostraría como página.`);
    }
    pages.forEach((p, i) => {
      const real = input.imageSize?.(p.image);
      if (!real) return;
      const declared = p.width / p.height;
      const actual = real.width / real.height;
      if (Math.abs(declared - actual) / actual > 0.01)
        add('S15', 'warning', `/pages/${i}`, `width/height declarados (${p.width}×${p.height}) no coinciden con la imagen real (${real.width}×${real.height}).`);
    });
  }

  // Traducciones: S3, S8, S9, S16, S21
  const textIds = new Set(pages.flatMap((p) => (p.texts ?? []).map((t: any) => t.id)));
  const contentIds = new Set(contents.map((c) => c.id));
  const allIds = new Set([...refs.map((t) => t.id), ...input.translations.filter((t) => t.external).map((t) => t.data.id)]);
  const from = new Map<string, string>();
  for (const t of input.translations) {
    const d = t.data;
    const level: Level = t.external ? 'warning' : 'error';
    if (t.ref && (d.id !== t.ref.id || canonicalLang(d.lang) !== canonicalLang(t.ref.lang)))
      add('S9', 'error', '', `El fichero declara id «${d.id}» y lang «${d.lang}», pero el manifiesto dice id «${t.ref.id}» y lang «${t.ref.lang}».`, t.file);
    for (const k of Object.keys(d.texts)) if (!textIds.has(k))
      add('S3', level, `/texts/${esc(k)}`, `«${k}» no es ninguna región de texto del manifiesto.`, t.file);
    for (const k of Object.keys(d.contents ?? {})) if (!contentIds.has(k))
      add('S3', level, `/contents/${esc(k)}`, `«${k}» no es ninguna entrada del índice.`, t.file);
    for (const k of Object.keys(d.contentsSynopsis ?? {})) if (!contentIds.has(k))
      add('S3', level, `/contentsSynopsis/${esc(k)}`, `«${k}» no es ninguna entrada del índice.`, t.file);
    if (d.source?.from !== undefined) {
      if (d.source.from === d.id) add('S8', 'error', '/source/from', 'La traducción dice partir de sí misma.', t.file);
      else if (!allIds.has(d.source.from)) add('S8', 'error', '/source/from', `La traducción de partida «${d.source.from}» no existe.`, t.file);
      else from.set(d.id, d.source.from);
    }
    if (t.ref?.lettering === 'image') {
      const missing = [...textIds].filter((k) => !(k in d.texts));
      if (missing.length) add('S16', 'warning', '/texts', `La traducción rotulada en la imagen no tiene texto para ${missing.length} región(es): ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}.`, t.file);
    }
  }
  const reportedCycles = new Set<string>();
  for (const start of from.keys()) {
    const path: string[] = [];
    let cur: string | undefined = start;
    while (cur !== undefined && from.has(cur)) {
      const at = path.indexOf(cur);
      if (at >= 0) {
        const cycle = path.slice(at);
        const key = [...cycle].sort().join('|');
        if (!reportedCycles.has(key)) {
          reportedCycles.add(key);
          add('S8', 'error', '/translations', `Las traducciones forman un ciclo de "from": ${[...cycle, cycle[0]].join(' → ')}.`);
        }
        break;
      }
      path.push(cur);
      cur = from.get(cur);
    }
  }
  const byLang = new Map<string, any[]>();
  for (const t of refs) byLang.set(canonicalLang(t.lang), [...(byLang.get(canonicalLang(t.lang)) ?? []), t]);
  for (const [lang, ts] of byLang) {
    if (ts.length < 2) continue;
    const labels = ts.map((t) => t.label);
    if (labels.some((l) => !l) || new Set(labels).size < labels.length)
      add('S21', 'warning', '/translations', `Hay ${ts.length} traducciones en ${lang} (${ts.map((t) => t.id).join(', ')}) sin un label distinto para cada una.`);
  }

  // S19, S20: etiquetas de idioma
  const langAt: [string, string, string][] = []; // [etiqueta, fichero, ruta]
  refs.forEach((t, i) => langAt.push([t.lang, mf, `/translations/${i}/lang`]));
  for (const t of input.translations) langAt.push([t.data.lang, t.file, '/lang']);
  const localized = (obj: any, path: string) => { for (const k of Object.keys(obj ?? {})) langAt.push([k, mf, `${path}/${esc(k)}`]); };
  localized(m.metadata?.title, '/metadata/title');
  localized(m.metadata?.series?.title, '/metadata/series/title');
  contents.forEach((c, i) => localized(c.title, `/contents/${i}/title`));
  localized(m.metadata?.synopsis, '/metadata/synopsis');
  localized(m.metadata?.series?.synopsis, '/metadata/series/synopsis');
  localized(m.metadata?.tags, '/metadata/tags');
  contents.forEach((c, i) => localized(c.synopsis, `/contents/${i}/synopsis`));
  (m.metadata?.creators ?? []).forEach((c: any, i: number) => localized(c?.name, `/metadata/creators/${i}/name`));
  for (const [tag, file, path] of langAt) {
    const canon = canonicalLang(tag);
    if (canon !== tag) add('S19', 'warning', path, `Etiqueta de idioma «${tag}»: su forma canónica es «${canon}».`, file);
    const why = suspiciousLang(tag);
    if (why) add('S20', 'warning', path, `Etiqueta «${tag}» sospechosa: ${why}`, file);
  }

  // S18: coherencia con ComicInfo.xml
  if (input.comicInfo) {
    const tag = (name: string) => xmlText(input.comicInfo!.match(new RegExp(`<${name}>\\s*([^<]*?)\\s*</${name}>`, 'i'))?.[1]);
    const manga = tag('Manga');
    const rd = m.metadata?.readingDirection;
    if (manga === 'YesAndRightToLeft' && rd === 'ltr')
      add('S18', 'warning', '/metadata/readingDirection', 'ComicInfo.xml dice <Manga>YesAndRightToLeft</Manga>, pero readingDirection es "ltr".');
    const vol = tag('Volume');
    if (vol && unit?.type === 'volume' && unit.number !== undefined && unit.number !== vol)
      add('S18', 'warning', '/metadata/unit/number', `ComicInfo.xml dice <Volume>${vol}</Volume>, pero unit.number es «${unit.number}».`);
    const num = tag('Number');
    if (num && ['chapter', 'issue', 'episode'].includes(unit?.type) && unit.number !== undefined && unit.number !== num)
      add('S18', 'warning', '/metadata/unit/number', `ComicInfo.xml dice <Number>${num}</Number>, pero unit.number es «${unit.number}».`);
    const series = tag('Series');
    const titles = Object.values(m.metadata?.series?.title ?? {});
    if (series && titles.length && !titles.includes(series))
      add('S18', 'warning', '/metadata/series/title', `ComicInfo.xml dice <Series>${series}</Series>, que no coincide con ningún título de la serie.`);
  }

  return issues;
}

const round = (v: number) => Math.round(v * 1e4) / 1e4;
/** Texto de un elemento XML con las entidades resueltas (`Pepper&amp;Carrot` → `Pepper&Carrot`). */
const xmlText = (s: string | undefined) =>
  s?.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) =>
    e[0] === '#' ? String.fromCodePoint(parseInt(e.slice(e[1] === 'x' || e[1] === 'X' ? 2 : 1), e[1] === 'x' || e[1] === 'X' ? 16 : 10))
      : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[e.toLowerCase()]);
/** Escapa una clave para un puntero JSON (RFC 6901). */
const esc = (k: string) => k.replace(/~/g, '~0').replace(/\//g, '~1');
