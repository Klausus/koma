// Geometría de las formas (spec §3) y de la tira vertical (spec §6.5.1).

export type Point = [number, number];
export type Shape =
  | { type: 'rect'; x: number; y: number; w: number; h: number }
  | { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { type: 'polygon'; points: Point[] };

/** Extensión de la forma, sin recortar: bordes izquierdo, superior, derecho e inferior. */
export interface Extent { x0: number; y0: number; x1: number; y1: number }

export function extent(s: Shape): Extent {
  switch (s.type) {
    case 'rect':
      return { x0: s.x, y0: s.y, x1: s.x + s.w, y1: s.y + s.h };
    case 'ellipse':
      return { x0: s.cx - s.rx, y0: s.cy - s.ry, x1: s.cx + s.rx, y1: s.cy + s.ry };
    case 'polygon': {
      const xs = s.points.map((p) => p[0]);
      const ys = s.points.map((p) => p[1]);
      return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
    }
  }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Rectángulo contenedor (spec §3.2). Por defecto se recorta a [0, 1];
 * con `overflow: true` no se recorta por abajo (desbordamiento de la tira, spec §6.5.1).
 */
export function bbox(s: Shape, opts: { overflow?: boolean } = {}) {
  const e = extent(s);
  const x0 = clamp01(e.x0);
  const x1 = clamp01(e.x1);
  const y0 = clamp01(e.y0);
  const y1 = opts.overflow ? Math.max(0, e.y1) : clamp01(e.y1);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Número máximo de decimales usados en las coordenadas de la forma. */
export function maxDecimals(s: Shape): number {
  const nums =
    s.type === 'polygon'
      ? s.points.flat()
      : Object.entries(s).filter(([k]) => k !== 'type').map(([, v]) => v as number);
  return Math.max(0, ...nums.map((n) => (String(n).split('.')[1] ?? '').replace(/e.*$/i, '').length));
}

/** ¿Se cruza el polígono consigo mismo? (aristas no adyacentes que se cortan) */
export function selfIntersects(points: Point[]): boolean {
  const n = points.length;
  const orient = (a: Point, b: Point, c: Point) =>
    Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const cross = (p1: Point, p2: Point, q1: Point, q2: Point) =>
    orient(p1, p2, q1) * orient(p1, p2, q2) < 0 && orient(q1, q2, p1) * orient(q1, q2, p2) < 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue; // aristas adyacentes
      if (cross(points[i], points[(i + 1) % n], points[j], points[(j + 1) % n])) return true;
    }
  }
  return false;
}

/**
 * Disposición de la tira vertical: cada tramo escalado al ancho del primero.
 * Devuelve la altura de cada tramo, dónde empieza y la altura total, en unidades
 * de ese ancho común (píxeles del primer tramo).
 */
export function stripLayout(pages: { width: number; height: number }[]) {
  const W = pages[0]?.width ?? 1;
  const heights = pages.map((p) => p.height * (W / p.width));
  const starts: number[] = [];
  let acc = 0;
  for (const h of heights) { starts.push(acc); acc += h; }
  return { heights, starts, total: acc };
}

/** Posición vertical en la tira de una coordenada `y` de la página `index` (spec §6.5.1). */
export function stripY(layout: ReturnType<typeof stripLayout>, index: number, y: number): number {
  return layout.starts[index] + y * layout.heights[index];
}
