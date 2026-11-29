import { Ajv2020, type ErrorObject } from 'ajv/dist/2020.js';
import * as formats from 'ajv-formats';
import manifestSchema from '../../schema/koma-0.1.schema.json' with { type: 'json' };
import translationSchema from '../../schema/koma-translation-0.1.schema.json' with { type: 'json' };
import type { Issue } from './types.ts';

// ajv-formats es CommonJS: según el cargador, la función está en `default` o en `default.default`.
const addFormats: (ajv: Ajv2020) => void =
  (formats as any).default?.default ?? (formats as any).default ?? (formats as any);

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
ajv.addSchema(manifestSchema);
ajv.addSchema(translationSchema);

const validateManifest = ajv.getSchema(manifestSchema.$id)!;
const validateTranslation = ajv.getSchema(translationSchema.$id)!;

function toIssues(errors: ErrorObject[] | null | undefined, file: string): Issue[] {
  const seen = new Set<string>();
  const out: Issue[] = [];
  for (const e of errors ?? []) {
    const extra =
      e.keyword === 'additionalProperties' ? ` («${(e.params as any).additionalProperty}»)` :
      e.keyword === 'enum' ? ` (${(e.params as any).allowedValues.join(', ')})` : '';
    const message = `${e.message}${extra}`;
    const key = `${e.instancePath}|${message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ rule: 'SCHEMA', level: 'error', file, path: e.instancePath, message });
  }
  return out;
}

export function checkManifestSchema(data: unknown, file: string): Issue[] {
  return validateManifest(data) ? [] : toIssues(validateManifest.errors, file);
}

export function checkTranslationSchema(data: unknown, file: string): Issue[] {
  return validateTranslation(data) ? [] : toIssues(validateTranslation.errors, file);
}
