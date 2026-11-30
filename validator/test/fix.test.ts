// Pruebas de --fix: ediciones puntuales, seguridad y escritura (carpetas, CBZ y ficheros externos).
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { fixPackage, jsonSpans, openCbz, openDirectory, validatePackage, writeFixes } from '../src/index.ts';

const ROOT = new URL('../../', import.meta.url).pathname;
const tmp = () => mkdtempSync(join(tmpdir(), 'koma-fix-'));
const rules = (r: ReturnType<typeof validatePackage>) => [...new Set(r.issues.map((i) => i.rule))].sort();

/** Todos los JSON de ejemplos y pruebas de conformidad. */
function jsonFiles(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) jsonFiles(p, out);
    else if (n.endsWith('.json')) out.push(p);
  }
  return out;
}
const resolve = (data: any, ptr: string) =>
  ptr.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((o, k) => o[k], data);

test('jsonSpans: cada posición contiene exactamente su valor (todos los JSON del repositorio)', () => {
  const files = [...jsonFiles(join(ROOT, 'examples')), ...jsonFiles(join(ROOT, 'tests')), ...jsonFiles(join(ROOT, 'spec/data'))];
  let checked = 0;
  for (const f of files) {
    const text = readFileSync(f, 'utf8').replace(/^﻿/, '');
    const data = JSON.parse(text);
    const { values, keys } = jsonSpans(text);
    for (const [ptr, span] of values) {
      assert.deepEqual(JSON.parse(text.slice(span.start, span.end)), resolve(data, ptr), `${f} ${ptr}`);
      checked++;
    }
    for (const [ptr, span] of keys) {
      const key = ptr.split('/').pop()!.replace(/~1/g, '/').replace(/~0/g, '~');
      assert.equal(JSON.parse(text.slice(span.start, span.end)), key, `${f} clave ${ptr}`);
    }
  }
  assert.ok(checked > 1000, `se comprobaron ${checked} valores`);
});

test('fix en carpetas: corrige S19, S17 y BOM cambiando solo esas líneas', () => {
  for (const name of ['w-s19-alias', 'w-s19-case', 'w-s19-catalog-lang', 'w-s17-decimals', 'json-bom']) {
    const dir = join(tmp(), name);
    cpSync(join(ROOT, 'tests/conformance', name), dir, { recursive: true });
    const pkg = openDirectory(dir, { manifestOnly: true });
    const out = fixPackage(pkg);
    assert.equal(out.aborted, undefined);
    assert.ok(out.changes.length > 0, name);
    writeFixes(pkg, out.modified);
    const after = validatePackage(openDirectory(dir, { manifestOnly: true }));
    assert.deepEqual(after.issues, [], `${name}: ${JSON.stringify(after.issues)}`);
    // Formato conservado: el número de líneas no cambia y solo cambian las líneas corregidas.
    for (const file of out.modified.keys()) {
      const a = readFileSync(join(ROOT, 'tests/conformance', name, file), 'utf8').replace(/^﻿/, '').split('\n');
      const b = readFileSync(join(dir, file), 'utf8').split('\n');
      assert.equal(a.length, b.length, `${name}/${file}: mismas líneas`);
      const changed = a.filter((l, i) => l !== b[i]).length;
      assert.ok(changed <= out.changes.filter((c) => c.file === file).length, `${name}/${file}: ${changed} líneas cambiadas`);
    }
  }
});

test('fix no renombra una clave de idioma si choca con otra existente', () => {
  const dir = join(tmp(), 'choque');
  cpSync(join(ROOT, 'tests/conformance/valid-base'), dir, { recursive: true });
  const m = JSON.parse(readFileSync(join(dir, 'koma.json'), 'utf8'));
  m.metadata.title = { 'es-la': 'A', 'es-419': 'B' };
  writeFileSync(join(dir, 'koma.json'), JSON.stringify(m, null, 2) + '\n');
  const pkg = openDirectory(dir, { manifestOnly: true });
  const out = fixPackage(pkg);
  assert.ok(out.changes.some((c) => /no se renombra/.test(c.message)));
  writeFixes(pkg, out.modified);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'koma.json'), 'utf8')).metadata.title, { 'es-la': 'A', 'es-419': 'B' });
  assert.deepEqual(rules(validatePackage(openDirectory(dir, { manifestOnly: true }))), ['S19']);
});

test('fix nunca redondea un ancho o un radio a 0', () => {
  const dir = join(tmp(), 'cero');
  cpSync(join(ROOT, 'tests/conformance/valid-base'), dir, { recursive: true });
  const m = JSON.parse(readFileSync(join(dir, 'koma.json'), 'utf8'));
  m.pages[0].texts[0].shape = { type: 'rect', x: 0.1, y: 0.1, w: 0.00001, h: 0.000049 };
  writeFileSync(join(dir, 'koma.json'), JSON.stringify(m, null, 2) + '\n');
  const pkg = openDirectory(dir, { manifestOnly: true });
  writeFixes(pkg, fixPackage(pkg).modified);
  const fixed = JSON.parse(readFileSync(join(dir, 'koma.json'), 'utf8')).pages[0].texts[0].shape;
  assert.deepEqual([fixed.w, fixed.h], [0.0001, 0.0001]);
  assert.deepEqual(validatePackage(openDirectory(dir, { manifestOnly: true })).issues, []);
});

test('fix en CBZ: el original no se toca, se genera .fixed.cbz y los ficheros externos se corrigen en su sitio', () => {
  const dir = tmp();
  const png = (w: number, h: number) => {
    const b = new Uint8Array(33);
    b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
    new DataView(b.buffer).setUint32(16, w);
    new DataView(b.buffer).setUint32(20, h);
    return b;
  };
  const manifest = {
    koma: '0.1',
    translations: [{ id: 'es', lang: 'es-la', lettering: 'text', label: 'Español', href: 'koma/es.json' }],
    pages: [{ id: 'p1', image: '001.png', width: 100, height: 150, texts: [{ id: 't1', kind: 'speech', shape: { type: 'rect', x: 0.123456, y: 0.1, w: 0.2, h: 0.1 } }] }],
  };
  const cbzPath = join(dir, 'Mi tomo.cbz');
  writeFileSync(cbzPath, zipSync({
    'koma.json': strToU8(JSON.stringify(manifest, null, 2)),
    'koma/es.json': strToU8(JSON.stringify({ koma: '0.1', id: 'es', lang: 'es-LA', texts: { t1: 'Hola' } }, null, 2)),
    '001.png': png(100, 150),
  }));
  const packPath = join(dir, 'Mi tomo.koma.fan.json');
  writeFileSync(packPath, JSON.stringify({ koma: '0.1', id: 'fan', lang: 'pt-br', label: 'Fan', texts: { t1: 'Oi' } }, null, 2));
  const original = readFileSync(cbzPath);

  const pkg = openCbz(cbzPath);
  assert.deepEqual(rules(validatePackage(pkg)), ['S17', 'S19']); // es-la y es-LA: misma etiqueta para S9
  const out = fixPackage(pkg);
  const written = writeFixes(pkg, out.modified);

  assert.deepEqual(readFileSync(cbzPath), original, 'el CBZ original no cambia');
  assert.ok(existsSync(join(dir, 'Mi tomo.fixed.cbz')));
  assert.ok(written.includes(packPath));
  assert.equal(JSON.parse(readFileSync(packPath, 'utf8')).lang, 'pt-BR');
  // El CBZ corregido, con el paquete externo ya corregido junto a él, no tiene avisos.
  cpSync(packPath, join(dir, 'Mi tomo.fixed.koma.fan.json'));
  assert.deepEqual(validatePackage(openCbz(join(dir, 'Mi tomo.fixed.cbz'))).issues, []);
});
