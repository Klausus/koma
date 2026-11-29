# Ejemplo: Pepper&Carrot, episodio 1, en tira vertical (webtoon)

**Obra derivada** del ejemplo [`peppercarrot-ep01`](../peppercarrot-ep01/): el mismo episodio convertido en tira vertical continua (`layout: "scrolled"`, spec §6.5).

## Licencia y atribución

*Pepper&Carrot* y sus traducciones se publican con **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**, que permite obras derivadas.

- **Obra original:** Pepper&Carrot, episodio 1. Arte y guion: David Revoy. https://www.peppercarrot.com
- **Fuentes:** https://www.peppercarrot.com/en/webcomic/ep01_Potion-of-Flight__sources.html

| Idioma | Créditos |
|---|---|
| English (original) | translation: original version; proofreading: Amireeti, Alex Gryson |
| Español | translation: Juanjo Faico; contribution: Andrej Ficko, Hồ Nhựt Châu |
| Français | translation: David Revoy; proofreading: Sissile |
| 日本語 | translation: guruguru; contribution: Hồ Nhựt Châu |

**Cambios respecto al original:**
- Las 3 páginas en inglés se han **cortado en 8 tramos** de 1200 px de ancho, por la mitad de los espacios entre viñetas, y se han guardado como JPEG con calidad 90.
- No se ha redibujado ni reordenado nada.
- La única viñeta de la página 3 ocupa casi toda la página y es demasiado alta para un tramo: **se parte en dos tramos** y queda como ejemplo real de **desbordamiento** (spec §6.5.1). Está anclada en su primer tramo y continúa en el siguiente.
- Viñetas y regiones de texto conservan los mismos `id` que en la versión por páginas. Por eso los ficheros de `koma/` son **idénticos** a los de esa versión: una traducción vale para cualquier maquetación.

## Cómo se ha generado

Con [`tools/peppercarrot/build_webtoon.py`](../../tools/peppercarrot/build_webtoon.py), a partir de `examples/peppercarrot-ep01`.
