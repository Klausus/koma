// Casos que necesitan un CBZ de verdad (imágenes, ComicInfo.xml, ficheros externos).
// Los CBZ se construyen en memoria con cabeceras PNG mínimas de tamaño conocido.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { openCbzBytes, validatePackage } from '../src/index.ts';

/** Cabecera PNG mínima (firma + IHDR): suficiente para leer el tamaño. */
function png(width: number, height: number): Uint8Array {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const dv = new DataView(b.buffer);
  dv.setUint32(16, width);
  dv.setUint32(20, height);
  b.set([8, 6, 0, 0, 0], 24);
  return b;
}

const manifest = (over: Record<string, unknown> = {}) => ({
  koma: '0.1',
  metadata: { unit: { type: 'volume', number: '1' }, readingDirection: 'rtl', series: { title: { es: 'Prueba' } } },
  translations: [{ id: 'es', lang: 'es', lettering: 'text', label: 'Español', href: 'koma/es.json' }],
  pages: [
    { id: 'p1', image: '001.png', width: 1000, height: 1500, texts: [{ id: 't1', kind: 'speech', shape: { type: 'rect', x: 0.1, y: 0.1, w: 0.2, h: 0.1 } }] },
    { id: 'p2', image: '002.png', width: 1000, height: 1500 },
  ],
  ...over,
});

function cbz(files: Record<string, Uint8Array | object | string>) {
  const entries: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(files)) {
    entries[k] = v instanceof Uint8Array ? v : strToU8(typeof v === 'string' ? v : JSON.stringify(v));
  }
  return zipSync(entries);
}

const es = { koma: '0.1', id: 'es', lang: 'es', texts: { t1: 'Hola' } };
const rules = (r: ReturnType<typeof validatePackage>, level: 'error' | 'warning') =>
  [...new Set(r.issues.filter((i) => i.level === level).map((i) => i.rule))].sort();

test('CBZ válido con imágenes, ComicInfo coherente y traducción', () => {
  const bytes = cbz({
    'koma.json': manifest(), 'koma/es.json': es, '001.png': png(1000, 1500), '002.png': png(2000, 3000),
    'ComicInfo.xml': '<ComicInfo><Series>Prueba</Series><Volume>1</Volume><Manga>YesAndRightToLeft</Manga></ComicInfo>',
  });
  const r = validatePackage(openCbzBytes(bytes, 'ok.cbz'));
  assert.deepEqual(r.issues, []);
});

test('S5: falta una imagen de página', () => {
  const r = validatePackage(openCbzBytes(cbz({ 'koma.json': manifest(), 'koma/es.json': es, '001.png': png(1000, 1500) }), 'x.cbz'));
  assert.deepEqual(rules(r, 'error'), ['S5']);
});

test('S13: imagen que no es ninguna página', () => {
  const r = validatePackage(openCbzBytes(cbz({ 'koma.json': manifest(), 'koma/es.json': es, '001.png': png(1000, 1500), '002.png': png(1000, 1500), 'extra.png': png(10, 10) }), 'x.cbz'));
  assert.deepEqual(rules(r, 'warning'), ['S13']);
  assert.equal(r.valid, true);
});

test('S15: la proporción declarada no coincide con la imagen', () => {
  const r = validatePackage(openCbzBytes(cbz({ 'koma.json': manifest(), 'koma/es.json': es, '001.png': png(1000, 1500), '002.png': png(1500, 1000) }), 'x.cbz'));
  assert.deepEqual(rules(r, 'warning'), ['S15']);
});

test('S18: contradicciones con ComicInfo.xml', () => {
  const m = manifest({ metadata: { unit: { type: 'volume', number: '2' }, readingDirection: 'ltr', series: { title: { es: 'Prueba' } } } });
  const r = validatePackage(openCbzBytes(cbz({
    'koma.json': m, 'koma/es.json': es, '001.png': png(1000, 1500), '002.png': png(1000, 1500),
    'ComicInfo.xml': '<ComicInfo><Series>Otra</Series><Volume>1</Volume><Manga>YesAndRightToLeft</Manga></ComicInfo>',
  }), 'x.cbz'));
  assert.deepEqual(rules(r, 'warning'), ['S18']);
  assert.equal(r.issues.filter((i) => i.rule === 'S18').length, 3);
});

test('Manifiesto externo con prioridad y paquete de traducción externo (spec §2.3)', () => {
  const inner = cbz({ 'koma.json': { broken: true }, 'koma/es.json': es, '001.png': png(1000, 1500), '002.png': png(1000, 1500) });
  const ext = { koma: '0.1', id: 'fansub', lang: 'es-MX', label: 'Fansub', texts: { t1: 'Quiubo', nada: 'x' } };
  const pkg = openCbzBytes(inner, 'Mi tomo.cbz', {}, {
    manifest: { file: 'Mi tomo.koma.json', raw: strToU8(JSON.stringify(manifest())) },
    translations: [{ file: 'Mi tomo.koma.fansub.json', raw: strToU8(JSON.stringify(ext)) }],
  });
  const r = validatePackage(pkg);
  assert.equal(r.valid, true); // el koma.json interno roto se ignora: manda el externo
  assert.deepEqual(rules(r, 'warning'), ['S3']); // clave desconocida en un paquete externo: aviso, no error
});

test('CBZ sin koma.json: es un CBZ normal', () => {
  const r = validatePackage(openCbzBytes(cbz({ '001.png': png(10, 10) }), 'normal.cbz'));
  assert.equal(r.valid, false);
  assert.equal(r.issues[0].rule, 'JSON');
});
