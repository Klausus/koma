// Ejecuta los vectores de comportamiento de tests/vectors (los mismos que debe pasar cualquier implementación).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bbox, canonicalLang, selectTranslation, stripLayout, stripY, suspiciousLang } from '../src/index.ts';

const load = (f: string) => JSON.parse(readFileSync(new URL(`../../tests/vectors/${f}`, import.meta.url), 'utf8'));
const close = (a: number, b: number, tol: number, msg: string) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} ≠ ${b}`);

test('vectores: etiquetas de idioma', () => {
  for (const v of load('lang.json').cases) {
    assert.equal(canonicalLang(v.input), v.canonical, `canonical(${v.input})`);
    assert.equal(!!suspiciousLang(v.input), v.suspicious, `suspicious(${v.input})`);
  }
});

test('vectores: rectángulo contenedor', () => {
  for (const v of load('bbox.json').cases) {
    const b = bbox(v.shape, { overflow: !!v.overflow });
    for (const k of ['x', 'y', 'w', 'h'] as const) close(b[k], v.bbox[k], 1e-9, `${JSON.stringify(v.shape)}.${k}`);
  }
});

test('vectores: posición en la tira', () => {
  for (const v of load('strip.json').cases) {
    close(stripY(stripLayout(v.pages), v.page, v.y), v.stripY, 1e-6, JSON.stringify(v));
  }
});

test('vectores: selección de traducción', () => {
  for (const v of load('selection.json').cases) {
    assert.equal(selectTranslation(v.translations, v.prefs, v.remembered), v.expected, v.description);
  }
});

test('vocabularios: los esquemas aceptan exactamente los valores de spec/data/vocabulary-0.1.json', () => {
  const voc = JSON.parse(readFileSync(new URL('../../spec/data/vocabulary-0.1.json', import.meta.url), 'utf8'));
  const schema = JSON.parse(readFileSync(new URL('../../schema/koma-0.1.schema.json', import.meta.url), 'utf8'));
  for (const [def, key] of [['genre', 'genres'], ['category', 'categories'], ['role', 'roles']]) {
    assert.deepEqual(schema.$defs[def].anyOf[0].enum, Object.keys(voc[key]), def);
    for (const [id, labels] of Object.entries<Record<string, string>>(voc[key])) {
      assert.match(id, /^[a-z0-9][a-z0-9-]*$/, id);
      assert.ok(labels.es && labels.en, `${key}.${id}: etiqueta en español e inglés`);
    }
    assert.ok('other' in voc[key], `${key} incluye "other"`);
  }
});
