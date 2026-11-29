#!/usr/bin/env python3
"""Genera examples/peppercarrot-ep01-webtoon: el ejemplo por páginas convertido en tira vertical.

Es una obra derivada de Pepper&Carrot (David Revoy, CC BY 4.0), que lo permite:
https://www.peppercarrot.com

Parte de examples/peppercarrot-ep01 (sin descargar nada) y:
  - corta cada página en tramos por la mitad de los espacios entre viñetas, así que ninguna
    viñeta ni bocadillo queda partido (spec §6.5);
  - parte en dos la viñeta de página completa de la página 3, que es demasiado alta para un
    tramo: queda como ejemplo real de desbordamiento (spec §6.5.1);
  - conserva los mismos id de viñeta y de región, así que los ficheros de traducción son
    idénticos a los de la versión por páginas.

Necesita Pillow (pip install pillow) para recortar las imágenes. Uso:

    python3 tools/peppercarrot/build_webtoon.py [--src examples/peppercarrot-ep01] [--out examples/peppercarrot-ep01-webtoon]
"""
from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

JPEG_QUALITY = 90

# Cortes en px de cada página rotulada (1200×1660), a mitad de los espacios entre viñetas.
# En la página 3 el corte en 813 parte su única viñeta (y 16–1611): desbordamiento.
CUTS = {
    'p1': [0, 562, 1092, 1660],
    'p2': [0, 546, 1061, 1660],
    'p3': [0, 813, 1660],
}


def crop(src: Path, dest: Path, top: int, height: int, width: int):
    """Recorta la franja [top, top + height) de la página, a todo lo ancho."""
    try:
        from PIL import Image  # type: ignore
    except ImportError:
        # Nota: no se usa `sips` (macOS) como alternativa: ignora --cropOffset y siempre recorta
        # por el centro, así que el tamaño sale bien pero el contenido no.
        raise SystemExit('Hace falta Pillow para recortar las imágenes: pip install pillow')
    with Image.open(src) as im:
        im.crop((0, top, width, top + height)).convert('RGB').save(dest, 'JPEG', quality=JPEG_QUALITY)


def image_size(path: Path) -> tuple[int, int]:
    """Ancho y alto de un JPEG, leyendo su cabecera (sin dependencias)."""
    b = path.read_bytes()
    i = 2
    while i < len(b):
        marker, length = b[i + 1], int.from_bytes(b[i + 2:i + 4], 'big')
        if marker in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(b[i + 7:i + 9], 'big'), int.from_bytes(b[i + 5:i + 7], 'big')
        i += 2 + length
    raise ValueError(f'{path}: no se encuentra el tamaño en la cabecera JPEG')


def build(src: Path, out: Path):
    m = json.loads((src / 'koma.json').read_text(encoding='utf-8'))
    if out.exists():
        shutil.rmtree(out)
    (out / 'koma').mkdir(parents=True)

    # Tramos: (id, página de origen, y inicial y alto en px)
    slices = []
    for page in m['pages']:
        cuts = CUTS[page['id']]
        for k in range(len(cuts) - 1):
            slices.append({'id': f's{len(slices) + 1}', 'page': page, 'top': cuts[k], 'h': cuts[k + 1] - cuts[k]})
    for n, s in enumerate(slices, start=1):
        s['image'] = f'{n:03d}.jpg'
        crop(src / s['page']['image'], out / s['image'], s['top'], s['h'], s['page']['width'])
        got = image_size(out / s['image'])
        if got != (s['page']['width'], s['h']):
            raise SystemExit(f"{s['image']}: el recorte mide {got[0]}×{got[1]} y debería medir {s['page']['width']}×{s['h']}")

    def anchor(page, y_px):
        """Tramo donde empieza una forma: el de su página que contiene su borde superior."""
        own = [s for s in slices if s['page'] is page]
        return next(s for s in reversed(own) if s['top'] <= y_px + 1e-6)

    def relocate(shape, page, s):
        """Coordenadas de la página → coordenadas del tramo ancla (y puede pasar de 1: desbordamiento)."""
        H = page['height']
        ry = lambda y: round((y * H - s['top']) / s['h'], 4)  # noqa: E731
        rh = lambda h: round(h * H / s['h'], 4)  # noqa: E731
        t = shape['type']
        if t == 'rect':
            return {**shape, 'y': ry(shape['y']), 'h': rh(shape['h'])}
        if t == 'ellipse':
            return {**shape, 'cy': ry(shape['cy']), 'ry': rh(shape['ry'])}
        return {**shape, 'points': [[x, ry(y)] for x, y in shape['points']]}

    def top_of(shape):
        t = shape['type']
        return shape['y'] if t == 'rect' else shape['cy'] - shape['ry'] if t == 'ellipse' else min(p[1] for p in shape['points'])

    pages = [{'id': s['id'], 'image': s['image'], 'width': s['page']['width'], 'height': s['h']} for s in slices]
    by_id = {p['id']: p for p in pages}
    for page in m['pages']:
        for kind in ('panels', 'texts'):
            for item in page.get(kind, []):
                s = anchor(page, top_of(item['shape']) * page['height'])
                by_id[s['id']].setdefault(kind, []).append({**item, 'shape': relocate(item['shape'], page, s)})
    for p in pages:  # viñetas antes que textos, como en el resto de ejemplos
        if 'texts' in p:
            p['texts'] = p.pop('texts')

    manifest = {**m, 'id': 'urn:koma:example:peppercarrot:ep01:webtoon',
                'metadata': {**m['metadata'], 'layout': 'scrolled'}, 'pages': pages}
    (out / 'koma.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    for f in (src / 'koma').glob('*.json'):
        shutil.copyfile(f, out / 'koma' / f.name)  # traducciones idénticas: mismos id de región
    shutil.copyfile(src / 'ComicInfo.xml', out / 'ComicInfo.xml')

    src_readme = (src / 'README.md').read_text(encoding='utf-8')
    credits = src_readme[src_readme.index('| Idioma |'):src_readme.index('**Cambios:**')].strip()
    (out / 'README.md').write_text(f'''# Ejemplo: Pepper&Carrot, episodio 1, en tira vertical (webtoon)

**Obra derivada** del ejemplo [`peppercarrot-ep01`](../peppercarrot-ep01/): el mismo episodio convertido en tira vertical continua (`layout: "scrolled"`, spec §6.5).

## Licencia y atribución

*Pepper&Carrot* y sus traducciones se publican con **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**, que permite obras derivadas.

- **Obra original:** Pepper&Carrot, episodio 1. Arte y guion: David Revoy. https://www.peppercarrot.com
- **Fuentes:** https://www.peppercarrot.com/en/webcomic/ep01_Potion-of-Flight__sources.html

{credits}

**Cambios respecto al original:**
- Las 3 páginas en inglés se han **cortado en {len(slices)} tramos** de 1200 px de ancho, por la mitad de los espacios entre viñetas, y se han guardado como JPEG con calidad {JPEG_QUALITY}.
- No se ha redibujado ni reordenado nada.
- La única viñeta de la página 3 ocupa casi toda la página y es demasiado alta para un tramo: **se parte en dos tramos** y queda como ejemplo real de **desbordamiento** (spec §6.5.1). Está anclada en su primer tramo y continúa en el siguiente.
- Viñetas y regiones de texto conservan los mismos `id` que en la versión por páginas. Por eso los ficheros de `koma/` son **idénticos** a los de esa versión: una traducción vale para cualquier maquetación.

## Cómo se ha generado

Con [`tools/peppercarrot/build_webtoon.py`](../../tools/peppercarrot/build_webtoon.py), a partir de `examples/peppercarrot-ep01`.
''', encoding='utf-8')
    print(f'generado: {out} ({len(slices)} tramos)')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    root = Path(__file__).resolve().parents[2]
    ap.add_argument('--src', type=Path, default=root / 'examples' / 'peppercarrot-ep01')
    ap.add_argument('--out', type=Path, default=root / 'examples' / 'peppercarrot-ep01-webtoon')
    a = ap.parse_args()
    build(a.src, a.out)
