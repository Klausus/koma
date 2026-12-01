// Casos que necesitan un CBZ de verdad (imágenes, ComicInfo.xml, ficheros externos).
// Los CBZ se construyen en memoria con cabeceras PNG mínimas de tamaño conocido.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { openCbz, openCbzBytes, validatePackage } from '../src/index.ts';
import { writeStoredZip } from '../src/write.ts';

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

// --- Lectura bajo demanda (el CBZ no se carga entero) ---

test('imágenes grandes comprimidas: el tamaño se lee del principio de la entrada', () => {
  // PNG de 300 KB comprimido: para el tamaño basta con descomprimir el principio.
  const big = new Uint8Array(300_000).map((_, i) => (i * 13) % 256);
  big.set(png(1000, 1500));
  const bytes = zipSync({ 'koma.json': [strToU8(JSON.stringify(manifest())), {}], 'koma/es.json': [strToU8(JSON.stringify(es)), {}], '001.png': [big, { level: 9 }], '002.png': [png(1000, 1500), { level: 0 }] });
  assert.deepEqual(validatePackage(openCbzBytes(bytes, 'grande.cbz')).issues, []);
  const landscape = big.slice();
  landscape.set(png(1500, 1000));
  const wrong = zipSync({ 'koma.json': strToU8(JSON.stringify(manifest())), 'koma/es.json': strToU8(JSON.stringify(es)), '001.png': [landscape, { level: 9 }], '002.png': png(1000, 1500) });
  assert.deepEqual(rules(validatePackage(openCbzBytes(wrong, 'mal.cbz')), 'warning'), ['S15'], 'proporción real distinta de la declarada');
});

test('CBZ con ZIP64 (archivos de más de 4 GiB o con muchas entradas)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'koma-zip64-'));
  const path = join(dir, 'tomo.cbz');
  const files: Record<string, Uint8Array> = { 'koma.json': strToU8(JSON.stringify(manifest())), 'koma/es.json': strToU8(JSON.stringify(es)), '001.png': png(1000, 1500), '002.png': png(1000, 1500) };
  writeStoredZip(path, Object.keys(files), (n) => files[n], { forceZip64: true });
  assert.deepEqual(validatePackage(openCbz(path)).issues, []);
  // Otra implementación lo lee igual.
  assert.deepEqual(Object.keys(unzipSync(readFileSync(path))).sort(), Object.keys(files).sort());
});

test('nombres sin la marca UTF-8 del ZIP: CP437, como los lee koma-js (spec §2.4)', () => {
  // «Capítulo» en CP437 (í = 0xA1), sin el bit 11: como lo dejan muchas herramientas antiguas.
  const zip = cbz({ 'koma.json': manifest({ translations: undefined, pages: [{ id: 'p1', image: 'Capítulo 1/001.png', width: 1000, height: 1500 }] }), 'Cap_tulo 1/001.png': png(1000, 1500) });
  const name = strToU8('Cap_tulo 1/001.png');
  for (let i = 0; i + name.length <= zip.length; i++) {
    if (name.every((c, k) => zip[i + k] === c)) zip[i + 3] = 0xa1;
  }
  const result = validatePackage(openCbzBytes(zip, 'cp437.cbz'));
  assert.deepEqual(result.issues.filter((i) => i.rule === 'S5'), []);
  assert.ok(result.valid, JSON.stringify(result.issues));
});

// Extensión depth (§10.1) y koma.pack (§2.5)

/** Cabecera PNG mínima en escala de grises (tipo de color 0). */
function grayPng(width: number, height: number, color = 0): Uint8Array {
  const b = png(width, height);
  b[25] = color;
  return b;
}

const depthManifest = (depth = 'depth/001.png') =>
  manifest({ extensions: ['depth'], pages: [{ ...manifest().pages[0], depth }, manifest().pages[1]] });

/** CBZ con koma.pack; `level` 0 lo guarda sin comprimir. */
function cbzWithPack(pack: Record<string, Uint8Array>, level: 0 | 6 = 0, m: object = depthManifest()) {
  return zipSync({
    'koma.json': strToU8(JSON.stringify(m)), 'koma/es.json': strToU8(JSON.stringify(es)),
    '001.png': png(1000, 1500), '002.png': png(1000, 1500),
    'koma.pack': [zipSync(pack, { level: 0 }), { level }],
  });
}

test('depth: mapa de profundidad en koma.pack sin comprimir', () => {
  const r = validatePackage(openCbzBytes(cbzWithPack({ 'depth/001.png': grayPng(512, 768) }), 'd.cbz'));
  assert.deepEqual(r.issues, []);
});

test('S24: koma.pack comprimido dentro del CBZ', () => {
  const r = validatePackage(openCbzBytes(cbzWithPack({ 'depth/001.png': grayPng(512, 768) }, 6), 'd.cbz'));
  assert.ok(rules(r, 'error').includes('S24'));
});

test('S24: koma.pack que no es un ZIP', () => {
  const bytes = zipSync({
    'koma.json': strToU8(JSON.stringify(manifest())), 'koma/es.json': strToU8(JSON.stringify(es)),
    '001.png': png(1000, 1500), '002.png': png(1000, 1500), 'koma.pack': [strToU8('no soy un zip'), { level: 0 }],
  });
  assert.deepEqual(rules(validatePackage(openCbzBytes(bytes, 'd.cbz')), 'error'), ['S24']);
});

test('S25: el mapa no está en koma.pack', () => {
  const r = validatePackage(openCbzBytes(cbzWithPack({ 'depth/002.png': grayPng(512, 768) }), 'd.cbz'));
  assert.deepEqual(rules(r, 'error'), ['S25']);
});

test('S26: mapa en color o con otra proporción', () => {
  const color = validatePackage(openCbzBytes(cbzWithPack({ 'depth/001.png': grayPng(512, 768, 6) }), 'd.cbz'));
  assert.deepEqual(rules(color, 'warning'), ['S26']);
  const ratio = validatePackage(openCbzBytes(cbzWithPack({ 'depth/001.png': grayPng(768, 768) }), 'd.cbz'));
  assert.deepEqual(rules(ratio, 'warning'), ['S26']);
});

test('depth: el pack externo aporta el mapa que falta en el interno', () => {
  const bytes = cbzWithPack({});
  const pack = { file: 'd.koma.pack', raw: zipSync({ 'depth/001.png': grayPng(512, 768) }, { level: 0 }) };
  const r = validatePackage(openCbzBytes(bytes, 'd.cbz', {}, { translations: [], pack }));
  assert.deepEqual(r.issues, []);
});
