#!/usr/bin/env python3
"""Genera examples/peppercarrot-ep01 a partir del episodio 1 de Pepper&Carrot (CC BY 4.0).

Pepper&Carrot, de David Revoy, se publica con licencia CC BY 4.0, también sus
traducciones: https://www.peppercarrot.com

El script descarga:
  - el paquete de idiomas del episodio (SVG de Inkscape por idioma, con los bocadillos
    como trazados y los textos en cajas flowRoot);
  - las páginas ya rotuladas en inglés, en baja resolución (1200×1660).

Y genera un paquete Koma:
  - las páginas en inglés, sin modificar, como imágenes (traducción "en", lettering "image");
  - las regiones de texto, sacadas de los SVG: la forma real del bocadillo, o la caja
    girada en las onomatopeyas;
  - las traducciones es, fr y ja como ficheros de traducción (lettering "text");
  - ComicInfo.xml y un README con la atribución que exige CC BY.

Solo usa la biblioteca estándar de Python. Uso:

    python3 tools/peppercarrot/build_example.py [--out examples/peppercarrot-ep01] [--cache DIR]
"""
from __future__ import annotations

import argparse
import io
import json
import math
import re
import shutil
import tempfile
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

EPISODE = 'ep01_Potion-of-Flight'
BASE = f'https://www.peppercarrot.com/0_sources/{EPISODE}'
LANG_PACK = f'{BASE}/zip/{EPISODE}_lang-pack.zip'
RENDER = BASE + '/low-res/en_Pepper-and-Carrot_by-David-Revoy_E01{page}.jpg'
PAGES = ['P01', 'P02', 'P03']  # P00 es la cabecera y P04 una franja de créditos de 24 px

# --- Geometría medida (ver README del ejemplo) ------------------------------------------
# Los SVG miden 2481×3503 y referencian una ilustración sin texto con ese mismo encuadre.
# Las páginas rotuladas (1200×1660) son ese lienzo recortado 71 px por arriba, a la misma
# escala: medido con los bordes de las viñetas en las tres páginas (error de 1–2 px a
# escala 2481, menos de 0,001 normalizado).
SVG_W, SVG_H = 2481.0, 3503.0
CROP_TOP = 71.0
RENDER_W, RENDER_H = 1200, 1660
NORM_H = RENDER_H * SVG_W / RENDER_W  # 3432,05: alto del lienzo recortado, a escala 2481

# Viñetas medidas sobre las páginas rotuladas (px de 1200×1660), en orden de lectura.
# Revisadas a mano: en P02 la primera fila es una sola viñeta (el destello amarillo del
# centro engañaba a la detección automática de bordes).
PANELS = {
    'P01': [(50, 16, 1152, 546), (50, 579, 1152, 1076), (50, 1108, 1152, 1611)],
    'P02': [(50, 16, 1152, 530), (50, 563, 1152, 1045), (50, 1078, 1152, 1611)],
    'P03': [(50, 16, 1152, 1611)],
}

# Códigos de idioma de Pepper&Carrot (no siempre ISO) → BCP 47, y nombres para el selector.
LANGS = {
    'en': ('en', 'English (original)'),
    'es': ('es', 'Español'),
    'fr': ('fr', 'Français'),
    'ja': ('ja', '日本語'),
}

# Textos del SVG que no son de la historia (firma del autor con la URL y la fecha).
NOT_STORY = re.compile(r'peppercarrot\.com|^www\.', re.I)

SVG = '{http://www.w3.org/2000/svg}'
INK = '{http://www.inkscape.org/namespaces/inkscape}'


# --- Utilidades ---------------------------------------------------------------------------
def fetch(url: str, dest: Path) -> Path:
    if not dest.exists():
        print(f'descargando {url}')
        req = urllib.request.Request(url, headers={'User-Agent': 'koma-example-builder'})
        with urllib.request.urlopen(req, timeout=60) as r, open(dest, 'wb') as f:
            shutil.copyfileobj(r, f)
    return dest


Matrix = tuple[float, float, float, float, float, float]
IDENTITY: Matrix = (1, 0, 0, 1, 0, 0)


def mul(m: Matrix, n: Matrix) -> Matrix:
    a, b, c, d, e, f = m
    A, B, C, D, E, F = n
    return (a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f)


def parse_transform(s: str | None) -> Matrix:
    m = IDENTITY
    for name, args in re.findall(r'(\w+)\s*\(([^)]*)\)', s or ''):
        v = [float(x) for x in re.split(r'[\s,]+', args.strip()) if x]
        if name == 'matrix':
            t = tuple(v)
        elif name == 'translate':
            t = (1, 0, 0, 1, v[0], v[1] if len(v) > 1 else 0)
        elif name == 'scale':
            t = (v[0], 0, 0, v[1] if len(v) > 1 else v[0], 0, 0)
        elif name == 'rotate':
            r = math.radians(v[0])
            t = (math.cos(r), math.sin(r), -math.sin(r), math.cos(r), 0, 0)
            if len(v) == 3:
                t = mul(mul((1, 0, 0, 1, v[1], v[2]), t), (1, 0, 0, 1, -v[1], -v[2]))
        else:
            raise ValueError(f'transformación no soportada: {name}')
        m = mul(m, t)  # type: ignore[arg-type]
    return m


def apply(m: Matrix, p: tuple[float, float]) -> tuple[float, float]:
    a, b, c, d, e, f = m
    return (a * p[0] + c * p[1] + e, b * p[0] + d * p[1] + f)


def path_points(d: str) -> list[tuple[float, float]]:
    """Puntos de un trazado SVG; las curvas se muestrean (M L H V C S Q T Z, absolutos y relativos)."""
    toks = re.findall(r'[MmLlHhVvCcSsQqTtZzAa]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?', d)
    pts: list[tuple[float, float]] = []
    cur = start = (0.0, 0.0)
    last_ctrl = None
    i, cmd = 0, None

    def num():
        nonlocal i
        i += 1
        return float(toks[i - 1])

    def cubic(p0, p1, p2, p3, n=6):
        for k in range(1, n + 1):
            t = k / n
            mt = 1 - t
            pts.append((mt**3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t**3 * p3[0],
                        mt**3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t**3 * p3[1]))

    while i < len(toks):
        if re.match(r'[A-Za-z]', toks[i]):
            cmd = toks[i]
            i += 1
            if cmd in 'Zz':
                cur = start
                continue
        rel = cmd.islower()
        ox, oy = cur if rel else (0.0, 0.0)
        c = cmd.upper()
        if c == 'M':
            cur = (ox + num(), oy + num())
            start = cur
            pts.append(cur)
            cmd = 'l' if rel else 'L'  # pares siguientes = líneas
        elif c == 'L':
            cur = (ox + num(), oy + num())
            pts.append(cur)
        elif c == 'H':
            cur = ((ox if rel else 0) + num(), cur[1])
            pts.append(cur)
        elif c == 'V':
            cur = (cur[0], (oy if rel else 0) + num())
            pts.append(cur)
        elif c == 'C':
            p1 = (ox + num(), oy + num()); p2 = (ox + num(), oy + num()); p3 = (ox + num(), oy + num())
            cubic(cur, p1, p2, p3); last_ctrl = p2; cur = p3
        elif c == 'S':
            p1 = (2 * cur[0] - last_ctrl[0], 2 * cur[1] - last_ctrl[1]) if last_ctrl else cur
            p2 = (ox + num(), oy + num()); p3 = (ox + num(), oy + num())
            cubic(cur, p1, p2, p3); last_ctrl = p2; cur = p3
        elif c == 'Q':
            q = (ox + num(), oy + num()); p3 = (ox + num(), oy + num())
            cubic(cur, (cur[0] + 2 / 3 * (q[0] - cur[0]), cur[1] + 2 / 3 * (q[1] - cur[1])),
                  (p3[0] + 2 / 3 * (q[0] - p3[0]), p3[1] + 2 / 3 * (q[1] - p3[1])), p3)
            cur = p3
        elif c == 'A':  # aproximación: se va al punto final
            for _ in range(5):
                num()
            cur = (ox + num(), oy + num())
            pts.append(cur)
        else:
            raise ValueError(f'comando de trazado no soportado: {cmd}')
        if c not in 'CS':
            last_ctrl = None
    return pts


def to_norm(p: tuple[float, float]) -> tuple[float, float]:
    """Del espacio del SVG (2481×3503) a coordenadas normalizadas de la página rotulada."""
    x = p[0] / SVG_W
    y = (p[1] - CROP_TOP) / NORM_H
    return (min(1.0, max(0.0, x)), min(1.0, max(0.0, y)))


def simplify(pts, tol):
    """Ramer–Douglas–Peucker."""
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy) or 1e-12
    dists = [abs(dy * x - dx * y + x2 * y1 - y2 * x1) / norm for x, y in pts[1:-1]]
    i = max(range(len(dists)), key=dists.__getitem__)
    if dists[i] <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[: i + 2], tol)[:-1] + simplify(pts[i + 1:], tol)


def polygon(pts) -> list[list[float]]:
    closed = pts[:-1] if len(pts) > 2 and pts[0] == pts[-1] else pts
    if len(closed) > 3:
        # Contorno cerrado: se parte por el punto más alejado del primero y se simplifica cada mitad
        # (con el primero y el último iguales, la recta de referencia tendría longitud cero).
        k = max(range(len(closed)), key=lambda i: math.dist(closed[0], closed[i]))
        closed = simplify(closed[: k + 1], 0.0015)[:-1] + simplify(closed[k:] + [closed[0]], 0.0015)[:-1]
    out: list[list[float]] = []
    for x, y in closed:
        q = [round(x, 4), round(y, 4)]
        if not out or out[-1] != q:
            out.append(q)
    return out


def inside(pt, poly) -> bool:
    x, y = pt
    res = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            res = not res
    return res


def style_value(style: str | None, key: str) -> str | None:
    m = re.search(rf'(?:^|;)\s*{key}\s*:\s*([^;]+)', style or '')
    return m.group(1).strip() if m else None


def layer(root, *labels):
    for g in root.findall(SVG + 'g'):
        if g.get(INK + 'label') in labels:
            return g
    raise ValueError(f'no se encuentra la capa {labels}')


def flow_text(fr) -> str:
    return '\n'.join(''.join(p.itertext()).strip() for p in fr.iter(SVG + 'flowPara') if ''.join(p.itertext()).strip())


def text_boxes(root):
    """Textos (flowRoot) de la capa txt: id → (área de las letras en espacio SVG, texto, color).

    La caja de un flowRoot suele ser mucho mayor que el texto: se estima el área real de las
    letras (caracteres × tamaño de letra, líneas × interlineado) según la alineación, y se le
    aplica la transformación del flowRoot (las onomatopeyas van giradas e inclinadas).
    """
    out = {}
    txt = layer(root, 'txt')
    for fr in txt.iter(SVG + 'flowRoot'):
        rect = fr.find(f'.//{SVG}flowRegion/{SVG}rect')
        m = parse_transform(fr.get('transform'))
        x, y, w, h = (float(rect.get(k)) for k in ('x', 'y', 'width', 'height'))
        text = flow_text(fr)
        styles = [fr.get('style')] + [e.get('style') for e in fr.iter(SVG + 'flowPara')]
        pick = lambda key: next((v for s in reversed(styles) if (v := style_value(s, key))), None)  # noqa: E731
        size = float(re.sub(r'[^\d.]', '', pick('font-size') or '12') or 12)
        lines = text.split('\n') if text else ['']
        tw = min(w, max(len(l) for l in lines) * size * 0.7 + size * 0.4)
        th = min(h, len(lines) * size * 1.25 + size * 0.3)
        align = pick('text-align') or 'start'
        tx = x + (w - tw) / 2 if align == 'center' else x + (w - tw) if align in ('end', 'right') else x
        corners = [apply(m, p) for p in [(tx, y), (tx + tw, y), (tx + tw, y + th), (tx, y + th)]]
        if NOT_STORY.search(text):
            continue  # firma o URL del autor en la imagen: no es texto de la historia
        out[fr.get('id')] = (corners, text, pick('fill'))
    return out


def bubbles(root):
    """Bocadillos: polígonos (espacio SVG) y color de relleno."""
    out = []
    for p in layer(root, 'speechbubble', 'speechbubbles').iter(SVG + 'path'):
        pts = [apply(parse_transform(p.get('transform')), q) for q in path_points(p.get('d'))]
        out.append((pts, style_value(p.get('style'), 'fill')))
    return out


def hex6(c: str | None, default: str) -> str:
    return c.upper() if c and re.fullmatch(r'#[0-9a-fA-F]{6}', c) else default


# --- Generación ---------------------------------------------------------------------------
def build(out: Path, cache: Path):
    cache.mkdir(parents=True, exist_ok=True)
    pack = zipfile.ZipFile(fetch(LANG_PACK, cache / 'lang-pack.zip'))
    read = lambda name: pack.read(name)  # noqa: E731  (se lee en memoria, nunca se extrae a disco)
    svg = lambda lang, page: ET.fromstring(read(f'lang/{lang}/E01{page}.svg'))  # noqa: E731

    pages, texts_by_lang = [], {lang: {} for lang in LANGS}
    for n, page in enumerate(PAGES, start=1):
        pid = f'p{n}'
        root_en = svg('en', page)
        boxes_en = text_boxes(root_en)
        bub = [(polygon([to_norm(p) for p in pts]), fill) for pts, fill in bubbles(root_en)]

        # Viñetas (medidas) en coordenadas normalizadas
        panels = []
        for k, (x0, y0, x1, y1) in enumerate(PANELS[page], start=1):
            panels.append({'id': f'{pid}-v{k}', 'shape': {'type': 'rect',
                           'x': round(x0 / RENDER_W, 4), 'y': round(y0 / RENDER_H, 4),
                           'w': round((x1 - x0) / RENDER_W, 4), 'h': round((y1 - y0) / RENDER_H, 4)}})

        def panel_of(pt):
            for p in panels:
                s = p['shape']
                if s['x'] <= pt[0] <= s['x'] + s['w'] and s['y'] <= pt[1] <= s['y'] + s['h']:
                    return p['id']
            return None

        # Regiones: un bocadillo agrupa las cajas de texto cuyo centro cae dentro;
        # una caja fuera de bocadillo (onomatopeya) es su propia región.
        regions = []  # dicts con: box_ids, shape, kind, style, center
        for box_id, (corners, _text, color) in boxes_en.items():
            c = to_norm((sum(p[0] for p in corners) / 4, sum(p[1] for p in corners) / 4))
            owner = next((b for b in bub if len(b[0]) >= 3 and inside(c, b[0])), None)
            if owner:
                reg = next((r for r in regions if r.get('bubble') is owner), None)
                if reg is None:
                    reg = {'bubble': owner, 'box_ids': [], 'kind': 'speech',
                           'shape': {'type': 'polygon', 'points': owner[0]},
                           'style': {'background': hex6(owner[1], '#FFFFFF'), 'color': hex6(color, '#000000')},
                           'center': c}
                    regions.append(reg)
                reg['box_ids'].append(box_id)
            else:
                regions.append({'box_ids': [box_id], 'kind': 'sfx', 'center': c,
                                'shape': {'type': 'polygon', 'points': polygon([to_norm(p) for p in corners])},
                                'style': {'color': hex6(color, '#000000')}})

        order = {p['id']: k for k, p in enumerate(panels)}
        regions.sort(key=lambda r: (order.get(panel_of(r['center']), 99), round(r['center'][1], 2), r['center'][0]))
        texts = []
        for k, r in enumerate(regions, start=1):
            rid = f'{pid}-t{k}'
            r['id'] = rid
            t = {'id': rid, 'kind': r['kind'], 'shape': r['shape']}
            if panel_of(r['center']):
                t = {'id': rid, 'panel': panel_of(r['center']), 'kind': r['kind'], 'shape': r['shape']}
            if r.get('style'):
                t['style'] = r['style']
            texts.append(t)

        # Textos de cada idioma, emparejados por el id de la caja (idéntico en todos los idiomas)
        for lang in LANGS:
            boxes = text_boxes(svg(lang, page))
            for r in regions:
                parts = [boxes[b][1] for b in r['box_ids'] if b in boxes and boxes[b][1]]
                if parts:
                    texts_by_lang[lang][r['id']] = '\n'.join(parts)

        pages.append({'id': pid, 'image': f'{n:03d}.jpg', 'width': RENDER_W, 'height': RENDER_H,
                      'panels': panels, 'texts': texts})

    # Títulos (cabecera P00) y créditos (info.json) de cada idioma
    titles, credits = {}, {}
    for lang in LANGS:
        head = [flow_text(fr) for fr in svg(lang, 'P00').iter(SVG + 'flowRoot')]
        titles[lang] = next((t.replace(' ', ' ').strip() for t in head if t.replace(' ', '').strip()), None)
        info = json.loads(read(f'lang/{lang}/info.json'))['credits']
        credits[lang] = {k: [re.sub(r'\s*<[^>]*>', '', x) for x in v] for k, v in info.items()}

    # --- Escritura ---
    if out.exists():
        shutil.rmtree(out)
    (out / 'koma').mkdir(parents=True)
    for n, page in enumerate(PAGES, start=1):
        shutil.copyfile(fetch(RENDER.format(page=page), cache / f'en_E01{page}.jpg'), out / f'{n:03d}.jpg')

    manifest = {
        '$schema': '../../schema/koma-0.1.schema.json',
        'koma': '0.1',
        'id': 'urn:koma:example:peppercarrot:ep01',
        'metadata': {
            'series': {'id': 'urn:koma:example:peppercarrot', 'title': {'en': 'Pepper&Carrot'}},
            'unit': {'type': 'episode', 'number': '1'},
            'title': {lang: titles[lang] for lang in LANGS if titles[lang]},
            'readingDirection': 'ltr',
            'layout': 'paged',
        },
        'translations': [
            {'id': lang, 'lang': bcp, 'lettering': 'image' if lang == 'en' else 'text', 'label': label,
             'href': f'koma/{lang}.json'}
            for lang, (bcp, label) in LANGS.items()
        ],
        'pages': pages,
    }
    (out / 'koma.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    for lang, (bcp, label) in LANGS.items():
        c = credits[lang]
        by = ', '.join(c.get('translation', [])) if lang != 'en' else 'David Revoy'
        source = {'type': 'original'} if lang == 'en' else {'type': 'human', 'from': 'en', 'by': by}
        data = {'$schema': '../../../schema/koma-translation-0.1.schema.json', 'koma': '0.1', 'id': lang,
                'lang': bcp, 'label': label, 'source': source}
        if titles[lang]:
            data['title'] = titles[lang]
        data['texts'] = texts_by_lang[lang]
        (out / 'koma' / f'{lang}.json').write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    translators = '; '.join(f'{LANGS[l][1]}: {", ".join(credits[l].get("translation", []))}' for l in LANGS if l != 'en')
    (out / 'ComicInfo.xml').write_text(f'''<?xml version="1.0" encoding="utf-8"?>
<ComicInfo xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Title>{titles['en']}</Title>
  <Series>Pepper&amp;Carrot</Series>
  <Number>1</Number>
  <Writer>David Revoy</Writer>
  <Penciller>David Revoy</Penciller>
  <Colorist>David Revoy</Colorist>
  <Translator>{translators}</Translator>
  <Web>https://www.peppercarrot.com</Web>
  <LanguageISO>en</LanguageISO>
  <Manga>No</Manga>
  <Notes>Pepper&amp;Carrot, por David Revoy, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Ejemplo de Koma generado con tools/peppercarrot/build_example.py.</Notes>
</ComicInfo>
''', encoding='utf-8')

    credit_lines = '\n'.join(
        f'| {LANGS[l][1]} | ' + '; '.join(f'{k}: {", ".join(v)}' for k, v in credits[l].items()) + ' |' for l in LANGS)
    (out / 'README.md').write_text(f'''# Ejemplo: Pepper&Carrot, episodio 1

Ejemplo de Koma con **imágenes reales**: episodio 1 de *Pepper&Carrot* ("{titles['en']}"), un webcómic de **David Revoy**.

## Licencia y atribución

*Pepper&Carrot* y sus traducciones se publican con **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**.

- **Obra:** Pepper&Carrot, episodio 1. Arte y guion: David Revoy. https://www.peppercarrot.com
- **Fuentes:** https://www.peppercarrot.com/en/webcomic/ep01_Potion-of-Flight__sources.html

Créditos de cada idioma, sacados de `lang/<código>/info.json` del proyecto:

| Idioma | Créditos |
|---|---|
{credit_lines}

**Cambios:**
- Las imágenes (`001.jpg`–`003.jpg`) son las páginas en inglés de baja resolución publicadas por el proyecto, **sin modificar**.
- Las regiones de texto, los textos y las viñetas de `koma.json` y `koma/*.json` son datos derivados para este ejemplo:
  - los bocadillos y las cajas de texto, de los SVG de cada idioma;
  - las viñetas, medidas sobre las páginas.

## Cómo se ha generado

Con [`tools/peppercarrot/build_example.py`](../../tools/peppercarrot/build_example.py), que descarga los ficheros del proyecto y vuelve a generar esta carpeta.

- **Página rotulada y SVG:** la página rotulada es el lienzo de los SVG recortado 71 px por arriba. Se midió con los bordes de las viñetas de las tres páginas, y las coordenadas se trasladan en consecuencia.
- **Bocadillos:** cada bocadillo es una región `speech` con su forma real, como polígono.
- **Onomatopeyas** ("SHH", "PLOP", "SPLASH"): son regiones `sfx` con el área estimada de sus letras (caracteres × tamaño de letra), girada e inclinada como en el SVG.
- **Firma del autor** (URL y fecha): es una caja de texto del SVG, pero no es texto de la historia, y se excluye.
- **Viñetas de la página 2:** se revisaron a mano, porque el destello del centro engañaba a la detección automática de bordes.
- **Emparejamiento entre idiomas:** por el identificador de cada caja de texto, que es el mismo en inglés, español, francés y japonés.
'''.replace('\n\n\n', '\n\n'), encoding='utf-8')
    print(f'generado: {out}')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    root = Path(__file__).resolve().parents[2]
    ap.add_argument('--out', type=Path, default=root / 'examples' / 'peppercarrot-ep01')
    ap.add_argument('--cache', type=Path, default=Path(tempfile.gettempdir()) / 'koma-peppercarrot-cache')
    a = ap.parse_args()
    build(a.out, a.cache)
