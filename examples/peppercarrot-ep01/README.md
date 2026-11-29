# Ejemplo: Pepper&Carrot, episodio 1

Ejemplo de Koma con **imágenes reales**: episodio 1 de *Pepper&Carrot* ("Episode 1: The Potion of Flight"), un webcómic de **David Revoy**.

## Licencia y atribución

*Pepper&Carrot* y sus traducciones se publican con **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**.

- **Obra:** Pepper&Carrot, episodio 1. Arte y guion: David Revoy. https://www.peppercarrot.com
- **Fuentes:** https://www.peppercarrot.com/en/webcomic/ep01_Potion-of-Flight__sources.html

Créditos de cada idioma, sacados de `lang/<código>/info.json` del proyecto:

| Idioma | Créditos |
|---|---|
| English (original) | translation: original version; proofreading: Amireeti, Alex Gryson |
| Español | translation: Juanjo Faico; contribution: Andrej Ficko, Hồ Nhựt Châu |
| Français | translation: David Revoy; proofreading: Sissile |
| 日本語 | translation: guruguru; contribution: Hồ Nhựt Châu |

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
