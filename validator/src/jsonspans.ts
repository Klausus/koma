// Posiciones de cada valor y de cada clave en un texto JSON, por puntero JSON (RFC 6901).
// Permite corregir un fichero con ediciones puntuales, sin reformatearlo.

export interface Span { start: number; end: number }

export interface Spans {
  /** Puntero del valor → posición del valor en el texto. */
  values: Map<string, Span>;
  /** Puntero del miembro de un objeto → posición de su clave (con comillas). */
  keys: Map<string, Span>;
}

export const escapePointer = (k: string) => k.replace(/~/g, '~0').replace(/\//g, '~1');

/** Recorre un JSON (que debe ser válido) y anota dónde empieza y acaba cada valor y cada clave. */
export function jsonSpans(text: string): Spans {
  const values = new Map<string, Span>();
  const keys = new Map<string, Span>();
  let i = 0;
  const ws = () => { while (i < text.length && ' \t\n\r'.includes(text[i])) i++; };
  const str = (): Span => {
    const start = i++;
    while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
    i++;
    return { start, end: i };
  };
  const value = (ptr: string) => {
    ws();
    const start = i;
    const c = text[i];
    if (c === '{') {
      i++; ws();
      if (text[i] === '}') i++;
      else for (;;) {
        ws();
        const k = str();
        const child = `${ptr}/${escapePointer(JSON.parse(text.slice(k.start, k.end)))}`;
        keys.set(child, k);
        ws(); i++; // ':'
        value(child);
        ws();
        if (text[i++] === '}') break; // si no, era ','
      }
    } else if (c === '[') {
      i++; ws();
      if (text[i] === ']') i++;
      else for (let n = 0; ; n++) {
        value(`${ptr}/${n}`);
        ws();
        if (text[i++] === ']') break;
      }
    } else if (c === '"') {
      str();
    } else {
      while (i < text.length && !',]} \t\n\r'.includes(text[i])) i++; // número o literal
    }
    values.set(ptr, { start, end: i });
  };
  value('');
  return { values, keys };
}

export interface Edit extends Span { text: string }

/** Aplica ediciones que no se solapan, de la última a la primera. */
export function applyEdits(text: string, edits: Edit[]): string {
  let out = text;
  for (const e of [...edits].sort((a, b) => b.start - a.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}
