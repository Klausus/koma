// Ejecuta la batería de conformidad de tests/conformance y los ejemplos de examples/.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { openDirectory, validatePackage } from '../src/index.ts';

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
  test(`ejemplo sin errores ni avisos: ${name}`, () => {
    const r = validatePackage(openDirectory(join(ROOT, 'examples', name), { manifestOnly: true }));
    assert.deepEqual(r.issues, []);
  });
}
