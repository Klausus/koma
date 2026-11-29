// Ejecuta la batería de conformidad de tests/conformance y los ejemplos de examples/.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { zipSync, type Zippable } from 'fflate';
import { openCbzBytes, openDirectory, validatePackage } from '../src/index.ts';

const ROOT = new URL('../../', import.meta.url).pathname;
const CASES = join(ROOT, 'tests/conformance');
const uniq = (a: string[]) => [...new Set(a)].sort();
const dirs = (d: string) => readdirSync(d).filter((n) => !n.startsWith('.') && statSync(join(d, n)).isDirectory()).sort();

for (const name of dirs(CASES)) {
  test(`conformidad: ${name}`, () => {
    const expected = JSON.parse(readFileSync(join(CASES, name, 'expected.json'), 'utf8'));
    const r = validatePackage(openDirectory(join(CASES, name), { manifestOnly: true }));
    const errors = uniq(r.issues.filter((i) => i.level === 'error').map((i) => i.rule));
    const warnings = uniq(r.issues.filter((i) => i.level === 'warning').map((i) => i.rule));
    const detail = r.issues.map((i) => `${i.rule} ${i.file} ${i.path}: ${i.message}`).join('\n');
    assert.equal(r.valid, expected.valid, detail);
    assert.deepEqual(errors, uniq(expected.errors), detail);
    assert.deepEqual(warnings, uniq(expected.warnings), detail);
  });
}

for (const name of dirs(join(ROOT, 'examples'))) {
  const dir = join(ROOT, 'examples', name);
  const pages: { image: string }[] = JSON.parse(readFileSync(join(dir, 'koma.json'), 'utf8')).pages;
  const withImages = pages.every((p) => existsSync(join(dir, p.image)));
  test(`ejemplo sin errores ni avisos${withImages ? ' (con imágenes)' : ''}: ${name}`, () => {
    const r = validatePackage(openDirectory(dir, { manifestOnly: !withImages }));
    assert.deepEqual(r.issues, []);
  });
  if (withImages) {
    test(`ejemplo empaquetado como CBZ: ${name}`, () => {
      // Empaqueta la carpeta como lo haría un editor: koma.json primero, imágenes sin recomprimir.
      const files = [...listFiles(dir)].sort((a, b) => (a === 'koma.json' ? -1 : b === 'koma.json' ? 1 : a.localeCompare(b)));
      const zip: Zippable = {};
      for (const f of files) zip[f] = [new Uint8Array(readFileSync(join(dir, f))), { level: /\.(jpe?g|png|webp)$/i.test(f) ? 0 : 6 }];
      const r = validatePackage(openCbzBytes(zipSync(zip), `${name}.cbz`));
      assert.deepEqual(r.issues, []);
    });
  }
}

function* listFiles(dir: string, base = ''): Generator<string> {
  for (const n of readdirSync(join(dir, base))) {
    if (n.startsWith('.')) continue;
    const rel = base ? `${base}/${n}` : n;
    if (statSync(join(dir, rel)).isDirectory()) yield* listFiles(dir, rel);
    else yield rel;
  }
}
