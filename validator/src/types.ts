import type { ZipFile } from './zip.ts';

export type Level = 'error' | 'warning';

/** Un problema encontrado. `rule` es `JSON`, `SCHEMA` o una regla semántica `S1`–`S26` (spec §7). */
export interface Issue {
  rule: string;
  level: Level;
  /** Fichero donde está el problema, relativo al paquete. */
  file: string;
  /** Puntero JSON dentro del fichero (`/pages/1/panels/0`), o vacío. */
  path: string;
  message: string;
}

export interface Result {
  label: string;
  valid: boolean;
  issues: Issue[];
}

/** Un paquete Koma ya abierto: un CBZ, una carpeta o un koma.json suelto. */
export interface Package {
  label: string;
  /** Nombre del manifiesto tal como se muestra: `koma.json` o `Mi tomo.koma.json` (externo). */
  manifestFile: string;
  manifest: Uint8Array | undefined;
  /** Lee un fichero del paquete (ruta relativa a la raíz del ZIP o de la carpeta). */
  read(path: string): Uint8Array | undefined;
  /** Opcional: los primeros `n` bytes de un fichero (para la cabecera de las imágenes). */
  readHead?(path: string, n: number): Uint8Array | undefined;
  /** Lista de ficheros del paquete, si se conoce. */
  files: Set<string>;
  /** No hay imágenes de página disponibles: se omiten S5 (imágenes), S13 y S15. */
  manifestOnly: boolean;
  /** Paquetes de traducción externos (`<nombre>.koma.<algo>.json`). */
  externalTranslations: { file: string; raw: Uint8Array }[];
  comicInfo?: string;
  /** Recursos de las extensiones (spec §2.5): el pack externo primero y después el interno. */
  packs?: Pack[];
  /** Problemas al abrir los packs (S24). */
  packIssues?: { file: string; message: string }[];
  /** De dónde viene el paquete; lo usa --fix para escribir los cambios. */
  origin?:
    | { kind: 'dir'; dir: string }
    | { kind: 'cbz'; path: string; zip: ZipFile; manifestExternal: boolean };
}

/** Un `koma.pack` ya abierto. */
export interface Pack {
  /** `koma.pack` o `<nombre>.koma.pack`. */
  label: string;
  files: Set<string>;
  readHead(path: string, n: number): Uint8Array | undefined;
}
