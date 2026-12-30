# La parte del sitio que se pone al día sola

`content.js` sigue siendo el contenido fijo. Encima va `assets/data/live.js`, que genera `build.mjs` y que
`js/live.js` mezcla antes de que carguen las apps: tarjetas de proyectos nuevos, «Updated …» en cada proyecto
público, hitos en Activity y la lista de proyectos que contesta EL·IA. Si `live.js` falta o está dañado, el sitio
queda igual que `content.js`.

## Qué se actualiza y cómo

| Qué | De dónde sale | Quién lo aprueba |
|---|---|---|
| Mes del último cambio de cada proyecto | GitHub, solo si el repo es público ese día | nadie, ya es público |
| Versión en PyPI, y un hito por cada versión `x.y.0` nueva | PyPI | nadie, ya es público |
| Un hito escrito a mano | `data/live/milestones.json` | Esteban, con su texto exacto |
| Un proyecto nuevo o su descripción | `data/live/projects.json` | Esteban, en un PR |

`.github/workflows/live.yml` corre cada día a las 5:17 a. m. de Bogotá y cuando cambia `data/live/`. Solo hace
commit si algo cambió, y solo de `assets/data/live.js`.

## Reglas (`rules.mjs`)

Todo está cerrado por defecto:

- Un proyecto sale solo si está en `projects.json`. Uno con `no` ya tiene tarjeta en `content.js`.
- Si un repo deja de ser público, su tarjeta nueva y sus hitos desaparecen en la siguiente corrida.
- Un hito tiene cuatro campos (`date`, `project`, `text`, `url`) y un enlace público de ese proyecto. Un campo de
  más, otro enlace, marcas HTML, un correo o un teléfono detienen la corrida.
- De GitHub solo se toma el mes del último commit: ni mensajes, ni autores, ni descripciones.
- Si GitHub o PyPI no responden, no se escribe nada y queda lo anterior.

Este repo es público, y su historia también: quitar un hito lo saca de la página, no de la historia.

## Probar

```bash
node tools/live/test.mjs    # sin red, con datos inventados
node tools/live/build.mjs   # con red; escribe assets/data/live.js
```
