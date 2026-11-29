// Etiquetas de idioma: forma canónica y alias normativos (spec §4.4.1 y §4.4.2).
import aliases from '../../spec/data/lang-aliases-0.1.json' with { type: 'json' };

const lowerKeys = <T>(o: Record<string, T>) =>
  new Map(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]));

const TAGS = lowerKeys(aliases.tags);
const PRIMARY = lowerKeys(aliases.primary);
const SUSPICIOUS = lowerKeys(aliases.suspicious);

/** Mayúsculas canónicas de BCP 47, sin aplicar alias. */
export function canonicalCase(tag: string): string {
  return tag
    .split('-')
    .map((s, i) => {
      if (i === 0) return s.toLowerCase();
      if (/^\d{3}$/.test(s) || s.length === 2) return s.toUpperCase(); // región
      if (s.length === 4) return s[0].toUpperCase() + s.slice(1).toLowerCase(); // escritura
      return s.toLowerCase();
    })
    .join('-');
}

/** Forma canónica: mayúsculas correctas y alias aplicados (`es-la` → `es-419`, `jp-JP` → `ja-JP`). */
export function canonicalLang(tag: string): string {
  const parts = canonicalCase(tag).split('-');
  const primary = PRIMARY.get(parts[0]);
  if (primary) parts[0] = primary.canonical;
  const joined = parts.join('-');
  return TAGS.get(joined.toLowerCase())?.canonical ?? joined;
}

/** Código válido pero sospechoso, solo si aparece suelto (`br`, no `br-FR`). */
export function suspiciousLang(tag: string): string | undefined {
  return SUSPICIOUS.get(tag.toLowerCase());
}
