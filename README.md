# Visual Data Art — the history of art as one navigable 3D network

[![Live](https://img.shields.io/badge/live-vdata.liako.eu%2Fart-000000?style=flat&logo=googlechrome&logoColor=white)](https://vdata.liako.eu/art/)
[![Licence: MIT (code)](https://img.shields.io/badge/licence-MIT_(code)-f4f4f4?style=flat)](LICENSE)
[![Three.js](https://img.shields.io/badge/three.js-3d--force--graph-049EF4?style=flat&logo=threedotjs&logoColor=white)](https://threejs.org)
[![Artists & works](https://img.shields.io/badge/artists_&_works-~1%2C500-f0a6c0?style=flat)](#)
[![Structure](https://img.shields.io/badge/structure-8_eras_·_9_forms-b58ee7?style=flat)](#)
[![Build](https://img.shields.io/badge/build-none_·_vanilla_JS-3fb950?style=flat)](#running-locally)

![Visual Data Art — orbiting the network](preview.gif)


**Live: [vdata.liako.eu/art](https://vdata.liako.eu/art/)**

InterArt 360: the history of art as an interactive 3D network — 8 eras × 9 art forms from
the first cave paintings to today, world traditions and exhibitions as sibling branches,
and ~1,500 artists and works joined by golden threads of cross-influence spanning
millennia. Explore by flying through transparent era bubbles; search any artist or
movement.

The art-historical network (eras, forms, movements, artists, works, influence links) was
compiled editorially by [Liako](https://liako.eu) from public art-historical reference
material.

## Running locally

No build step — plain JavaScript, [Three.js](https://threejs.org) and
[3d-force-graph](https://github.com/vasturiano/3d-force-graph) from CDN.

```bash
python3 -m http.server 8000   # → http://localhost:8000/
```

## Licence

Code is [MIT](LICENSE). **Not covered**: the compiled art-history dataset
(`includes/js/data.js`), and the LIAKO name and branding.

Sister projects: [visual-data-cosmos](https://github.com/liakomedia/visual-data-cosmos) ·
[visual-data-solar](https://github.com/liakomedia/visual-data-solar) ·
[visual-data-planet](https://github.com/liakomedia/visual-data-planet) — compiled by
[Liako](https://liako.eu).
