// Lector de ZIP de acceso aleatorio y síncrono: lee el índice central y cada entrada solo cuando se
// pide, así que validar un CBZ no exige cargarlo entero en memoria (ni tener menos de 2 GiB).
// Soporta ZIP64 y los métodos "stored" (0) y "deflate" (8).
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { Inflate, inflateSync } from 'fflate';

/** Lectura por posiciones de un fichero o de unos bytes en memoria. */
export interface ByteSource {
  size: number;
  read(offset: number, length: number): Uint8Array;
}

export function bytesSource(bytes: Uint8Array): ByteSource {
  return { size: bytes.length, read: (o, n) => bytes.subarray(o, Math.min(bytes.length, o + n)) };
}

/** Fichero en disco: se abre y se cierra en cada lectura (no deja descriptores abiertos). */
export function fileSource(path: string): ByteSource {
  const fd = openSync(path, 'r');
  const size = fstatSync(fd).size;
  closeSync(fd);
  return {
    size,
    read(offset, length) {
      const n = Math.max(0, Math.min(length, size - offset));
      const buf = new Uint8Array(n);
      const f = openSync(path, 'r');
      try {
        let done = 0;
        while (done < n) {
          const r = readSync(f, buf, done, n - done, offset + done);
          if (!r) break;
          done += r;
        }
        return buf.subarray(0, done);
      } finally {
        closeSync(f);
      }
    },
  };
}

interface Entry { name: string; method: number; compressedSize: number; size: number; localHeaderOffset: number }

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const u64 = (b: Uint8Array, o: number) => u32(b, o) + u32(b, o + 4) * 2 ** 32;
const utf8 = new TextDecoder();
const strictUtf8 = new TextDecoder('utf-8', { fatal: true });
const CP437 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ';

/**
 * Nombre de una entrada (spec §2.4): UTF-8 si la entrada lo declara (bit 11) o si sus bytes son UTF-8
 * válido (muchas herramientas no activan la marca); si no, CP437, la codificación original de ZIP.
 */
function decodeName(raw: Uint8Array, utf8Flag: boolean): string {
  if (utf8Flag) return utf8.decode(raw);
  try {
    return strictUtf8.decode(raw);
  } catch {
    return Array.from(raw, (c) => (c < 128 ? String.fromCharCode(c) : CP437[c - 128])).join('');
  }
}

export interface ZipLimits { maxEntries: number; maxTotalBytes: number }

export class ZipFile {
  private readonly entries = new Map<string, Entry>();
  private readonly src: ByteSource;

  constructor(src: ByteSource, limits: ZipLimits) {
    this.src = src;
    // Fin del índice central (con comentario de hasta 64 KiB).
    const tailLen = Math.min(src.size, 22 + 0xffff);
    const tail = src.read(src.size - tailLen, tailLen);
    let eocd = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('No es un ZIP válido (falta el final del índice central).');
    let count = u16(tail, eocd + 10);
    let cdSize = u32(tail, eocd + 12);
    let cdOffset = u32(tail, eocd + 16);
    if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
      // ZIP64: localizador justo antes del final clásico.
      const loc = src.size - tailLen + eocd - 20;
      const l = src.read(loc, 20);
      if (u32(l, 0) !== 0x07064b50) throw new Error('ZIP64 sin localizador.');
      const rec = src.read(u64(l, 8), 56);
      if (u32(rec, 0) !== 0x06064b50) throw new Error('ZIP64: registro final dañado.');
      count = u64(rec, 32);
      cdSize = u64(rec, 40);
      cdOffset = u64(rec, 48);
    }
    if (count > limits.maxEntries) throw new Error(`El CBZ tiene más de ${limits.maxEntries} entradas.`);
    const cd = src.read(cdOffset, cdSize);
    let total = 0;
    for (let p = 0, k = 0; k < count; k++) {
      if (u32(cd, p) !== 0x02014b50) throw new Error('Índice central del ZIP dañado.');
      const flags = u16(cd, p + 8), method = u16(cd, p + 10);
      let compressedSize = u32(cd, p + 20), size = u32(cd, p + 24), localHeaderOffset = u32(cd, p + 42);
      const nameLen = u16(cd, p + 28), extraLen = u16(cd, p + 30), commentLen = u16(cd, p + 32);
      const rawName = cd.subarray(p + 46, p + 46 + nameLen);
      const name = decodeName(rawName, (flags & 0x800) !== 0);
      // Campo extra ZIP64: solo trae los valores que en la cabecera valen 0xFFFFFFFF, en este orden.
      for (let e = p + 46 + nameLen; e + 4 <= p + 46 + nameLen + extraLen;) {
        const id = u16(cd, e), len = u16(cd, e + 2);
        if (id === 0x0001) {
          let q = e + 4;
          if (size === 0xffffffff) { size = u64(cd, q); q += 8; }
          if (compressedSize === 0xffffffff) { compressedSize = u64(cd, q); q += 8; }
          if (localHeaderOffset === 0xffffffff) localHeaderOffset = u64(cd, q);
        }
        e += 4 + len;
      }
      p += 46 + nameLen + extraLen + commentLen;
      if (name.endsWith('/')) continue;
      total += size;
      if (total > limits.maxTotalBytes) throw new Error('El CBZ descomprimido supera el límite de tamaño.');
      this.entries.set(name, { name, method, compressedSize, size, localHeaderOffset });
    }
  }

  /** Nombres de las entradas (sin carpetas), en el orden del índice central. */
  names(): string[] {
    return [...this.entries.keys()];
  }

  /**
   * Datos de una entrada guardada sin comprimir, como fuente de bytes propia (para leer un ZIP dentro
   * de otro, como `koma.pack`, spec §2.5). `stored: false` si la entrada está comprimida.
   */
  storedSource(name: string): { stored: true; source: ByteSource } | { stored: false } | undefined {
    const e = this.entries.get(name);
    if (!e) return undefined;
    if (e.method !== 0) return { stored: false };
    const local = this.src.read(e.localHeaderOffset, 30);
    if (u32(local, 0) !== 0x04034b50) return undefined;
    const start = e.localHeaderOffset + 30 + u16(local, 26) + u16(local, 28);
    const src = this.src;
    return { stored: true, source: { size: e.size, read: (o, n) => src.read(start + o, Math.max(0, Math.min(n, e.size - o))) } };
  }

  /** Contenido descomprimido de una entrada, o undefined si no existe o no se puede leer. */
  read(name: string): Uint8Array | undefined {
    return this.readUpTo(name, Infinity);
  }

  /** Los primeros `n` bytes descomprimidos (todos si la entrada es más corta). */
  readHead(name: string, n: number): Uint8Array | undefined {
    return this.readUpTo(name, n);
  }

  private readUpTo(name: string, n: number): Uint8Array | undefined {
    const e = this.entries.get(name);
    if (!e) return undefined;
    const local = this.src.read(e.localHeaderOffset, 30);
    if (u32(local, 0) !== 0x04034b50) return undefined;
    const start = e.localHeaderOffset + 30 + u16(local, 26) + u16(local, 28);
    if (e.method === 0) return this.src.read(start, Math.min(n, e.size));
    if (e.method !== 8) return undefined;
    if (n >= e.size) {
      try {
        return inflateSync(this.src.read(start, e.compressedSize), { out: new Uint8Array(e.size) });
      } catch {
        return undefined;
      }
    }
    // Solo el principio: se descomprime por trozos hasta tener `n` bytes.
    const parts: Uint8Array[] = [];
    let got = 0;
    try {
      const inflate = new Inflate((chunk) => { parts.push(chunk); got += chunk.length; });
      const STEP = 32 * 1024;
      for (let off = 0; off < e.compressedSize && got < n; off += STEP) {
        const len = Math.min(STEP, e.compressedSize - off);
        inflate.push(this.src.read(start + off, len), off + len >= e.compressedSize);
      }
    } catch {
      return undefined;
    }
    const out = new Uint8Array(Math.min(got, n));
    let o = 0;
    for (const part of parts) {
      if (o >= out.length) break;
      const take = part.subarray(0, out.length - o);
      out.set(take, o);
      o += take.length;
    }
    return out;
  }
}
