# Generadores de los ejemplos de Pepper&Carrot

Generan los ejemplos con imágenes reales a partir de *Pepper&Carrot*, de David Revoy ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

| Script | Genera | Requisitos |
|---|---|---|
| [`build_example.py`](build_example.py) | [`examples/peppercarrot-ep01`](../../examples/peppercarrot-ep01/): el episodio 1 por páginas. Descarga del proyecto el paquete de idiomas (SVG) y las páginas en inglés. | Python 3.9+, sin dependencias. Necesita conexión. |
| [`build_webtoon.py`](build_webtoon.py) | [`examples/peppercarrot-ep01-webtoon`](../../examples/peppercarrot-ep01-webtoon/): el mismo episodio en tira vertical, con un desbordamiento real. Parte del ejemplo anterior. | Python 3.9+ y [Pillow](https://python-pillow.org/) (`pip install pillow`). |

```sh
python3 tools/peppercarrot/build_example.py
python3 tools/peppercarrot/build_webtoon.py
cd validator && npm test
```

## Lecciones aprendidas al generarlos

- **La página rotulada no tiene el mismo encuadre que los SVG.** Es el lienzo del SVG recortado 71 px por arriba. Se midió con los bordes de las viñetas antes de trasladar coordenadas.
- **Las cajas de texto de los SVG son mucho más grandes que las letras.** En las onomatopeyas se estima el área real de las letras.
- **La detección automática de viñetas por "zonas oscuras" falla con fondos muy brillantes.** Las viñetas se revisan a mano.
- **`sips` (macOS) ignora `--cropOffset` y siempre recorta por el centro.** El tamaño sale bien pero el contenido no, así que no sirve para recortar tramos. Por eso se usa Pillow.
- **Validar no basta:** el validador comprueba tamaños y coordenadas, pero no si la imagen muestra lo que debe. Cada cambio en estos ejemplos se revisó a ojo, y los tramos del webtoon se compararon píxel a píxel con las páginas originales.
